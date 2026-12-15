import { devices, expect, test, type Page } from '@playwright/test';
import type { ChatGroup, SavedChatSession } from '@/types';

import { seedAppState } from './helpers/appHarness';

const HISTORY_SIDEBAR_STORAGE_KEY = 'all_model_chat_history_sidebar_v1';
const DB_NAME = 'AllModelChatDB';
const DB_VERSION = 7;

const BASE_SETTINGS = {
  modelId: 'gemini-2.5-flash',
  temperature: 1,
  topP: 0.95,
  topK: 64,
  showThoughts: true,
  systemInstruction: '',
  ttsVoice: 'Aoede',
  thinkingBudget: 0,
  thinkingLevel: 'HIGH',
  lockedApiKey: null,
  isGoogleSearchEnabled: false,
  isCodeExecutionEnabled: false,
  isUrlContextEnabled: false,
  isDeepSearchEnabled: false,
  isRawModeEnabled: false,
  hideThinkingInContext: false,
  safetySettings: [],
  mediaResolution: 'MEDIA_RESOLUTION_UNSPECIFIED',
};

const createSession = (id: string, title: string, timestamp: number) => ({
  id,
  title,
  timestamp,
  messages: [
    {
      id: `${id}-message`,
      role: 'user' as const,
      content: `${title} content`,
      timestamp: new Date(timestamp).toISOString(),
    },
  ],
  settings: BASE_SETTINGS,
});

async function addSessions(
  page: Page,
  sessions: Array<ReturnType<typeof createSession> & Pick<SavedChatSession, 'groupId' | 'isPinned'>>,
  groups: ChatGroup[] = [],
) {
  await page.evaluate(
    async ({ nextSessions, groups, dbName, dbVersion }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(dbName, dbVersion);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      await new Promise<void>((resolve, reject) => {
        const hasMetadata = db.objectStoreNames.contains('session_metadata');
        const stores = hasMetadata ? ['sessions', 'session_metadata', 'groups'] : ['sessions', 'groups'];
        const tx = db.transaction(stores, 'readwrite');
        const store = tx.objectStore('sessions');
        const metaStore = hasMetadata ? tx.objectStore('session_metadata') : null;

        for (const group of groups) tx.objectStore('groups').put(group);

        nextSessions.forEach((session) => {
          store.put({
            ...session,
            messages: session.messages.map((message) => ({
              ...message,
              timestamp: new Date(message.timestamp),
            })),
          });
          if (metaStore) {
            metaStore.put({ ...session, messages: [] });
          }
        });

        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    },
    { nextSessions: sessions, groups, dbName: DB_NAME, dbVersion: DB_VERSION },
  );
}

async function seedSidebarFixture(page: Page, options?: { collapsed?: boolean; mobileOpen?: boolean }) {
  const now = Date.now();
  const activeSession = createSession('sidebar-active', 'Active session', now);
  const targetSession = createSession('sidebar-target', 'Target session', now - 1_000);
  const extraSession = createSession('sidebar-extra', 'Extra session', now - 2_000);

  await seedAppState(page, {
    session: activeSession,
    appSettings: {
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isStreamingEnabled: false,
      language: 'en',
    },
  });

  await page.evaluate(
    ({ collapsed, mobileOpen, storageKey }) => {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          desktopOpen: !collapsed,
          mobileOpen,
        }),
      );
    },
    {
      collapsed: options?.collapsed ?? false,
      mobileOpen: options?.mobileOpen ?? false,
      storageKey: HISTORY_SIDEBAR_STORAGE_KEY,
    },
  );

  await addSessions(page, [targetSession, extraSession]);

  return {
    activeSession,
    targetSession,
    extraSession,
  };
}

async function seedGroupedSidebar(page: Page, mobileOpen = false) {
  const fixture = await seedSidebarFixture(page, { mobileOpen });
  const group: ChatGroup = {
    id: 'archives',
    title: 'Archived project documentation',
    timestamp: Date.now(),
    isExpanded: false,
  };
  const groupedSession = createSession('sidebar-archive', 'Quarterly shipment and payment reconciliation', Date.now());
  groupedSession.messages[0].content = 'Contract routing reference is now verified.';
  await addSessions(page, [{ ...groupedSession, groupId: group.id }], [group]);
  return { ...fixture, group, groupedSession };
}

test('sidebar session link still activates after a slight pointer move', async ({ page }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);

  await page.goto(`/chat/${activeSession.id}`);

  const link = page.getByRole('link', { name: targetSession.title, exact: true });
  await expect(link).toBeVisible();

  const box = await link.boundingBox();
  expect(box).not.toBeNull();

  if (!box) {
    throw new Error('Expected target session link to have a bounding box');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 6, box.y + box.height / 2 + 2);
  await page.mouse.up();

  await expect(page).toHaveURL(new RegExp(`/chat/${targetSession.id}$`));
});

test('switching history rows removes the previous transcript', async ({ page }) => {
  const { activeSession, targetSession, extraSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const messages = page.locator('[data-chat-pane] [data-message-id]');
  await expect(messages).toHaveText([new RegExp(activeSession.messages[0].content)]);

  for (const session of [targetSession, extraSession, activeSession]) {
    const row = history.getByRole('link', { name: session.title, exact: true });
    await row.click();
    await expect(page).toHaveURL(`/chat/${session.id}`);
    await expect(row).toHaveAttribute('aria-current', 'page');
    await expect(messages).toHaveText([new RegExp(session.messages[0].content)]);
  }
});

test('sidebar session menu still opens after a slight pointer move', async ({ page }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);

  await page.goto(`/chat/${activeSession.id}`);

  const sessionRow = page.locator('li', { hasText: targetSession.title });
  await sessionRow.hover();

  const menuButton = sessionRow.getByRole('button', { name: /(session options|会话操作)/i });
  await expect(menuButton).toBeVisible();

  const box = await menuButton.boundingBox();
  expect(box).not.toBeNull();

  if (!box) {
    throw new Error('Expected session menu button to have a bounding box');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 6, box.y + box.height / 2 + 2);
  await page.mouse.up();

  await expect(page.getByRole('menuitem', { name: /^Edit/ })).toBeVisible();
});

test('blank sessions do not expose pin actions until they have content', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page);
  await addSessions(page, [
    {
      ...createSession('sidebar-blank', 'New Chat', Date.now() + 1_000),
      messages: [],
    },
  ]);

  await page.goto(`/chat/${activeSession.id}`);

  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const blankRow = history.locator('[data-row-key="session:sidebar-blank"]');
  await expect(blankRow.getByRole('link', { name: 'Empty chat', exact: true })).toBeVisible();
  await expect(blankRow.getByRole('button', { name: /^(Pin|Unpin)$/ })).toHaveCount(0);
  await expect(blankRow.getByRole('button', { name: 'Session options', exact: true })).toHaveCount(0);
});

test('sidebar chrome uses spacing without horizontal dividers', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);

  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const dividerStyleChecks = await history.evaluate((sidebar) => {
    const elements = Array.from(sidebar.querySelectorAll<HTMLElement>('*'));
    return elements
      .filter((element) => {
        const style = getComputedStyle(element);
        const borderWidth = Number.parseFloat(style.borderTopWidth);
        return (
          element.closest('[data-testid="session-relative-time"]') === null &&
          borderWidth > 0 &&
          style.borderTopStyle !== 'none' &&
          style.borderTopColor !== 'transparent'
        );
      })
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        borderTopWidth: getComputedStyle(element).borderTopWidth,
      }));
  });

  expect(dividerStyleChecks).toEqual([]);
});

test('collapsed recent chats popover stays open while traversing from button to panel', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page, { collapsed: true });

  await page.goto(`/chat/${activeSession.id}`);

  const button = page.getByRole('button', { name: 'Recent Chats', exact: true });
  await expect(button).toBeVisible();
  await button.hover();

  const panel = page.getByRole('dialog', { name: 'Recent Chats', exact: true });
  await expect(panel).toBeVisible();

  const buttonBox = await button.boundingBox();
  const panelBox = await panel.boundingBox();

  expect(buttonBox).not.toBeNull();
  expect(panelBox).not.toBeNull();

  if (!buttonBox || !panelBox) {
    throw new Error('Expected recent chats button and panel to have bounding boxes');
  }

  const buttonRight = buttonBox.x + buttonBox.width;
  const transitX = buttonRight + Math.max(1, Math.round((panelBox.x - buttonRight) / 2));
  const transitY = buttonBox.y + buttonBox.height / 2;

  await page.mouse.move(transitX, transitY);
  await page.waitForTimeout(180);
  await expect(panel).toBeVisible();

  await page.mouse.move(panelBox.x + 24, panelBox.y + 24);
  await expect(panel).toBeVisible();
});

test('collapsed recent chats popover opened by click stays open until explicit dismissal', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page, { collapsed: true });

  await page.goto(`/chat/${activeSession.id}`);

  const button = page.getByRole('button', { name: 'Recent Chats', exact: true });
  await expect(button).toBeVisible();
  await button.click();

  const panel = page.getByRole('dialog', { name: 'Recent Chats', exact: true });
  await expect(panel).toBeVisible();

  const buttonBox = await button.boundingBox();
  expect(buttonBox).not.toBeNull();

  if (!buttonBox) {
    throw new Error('Expected recent chats button to have a bounding box');
  }

  await page.mouse.move(buttonBox.x + buttonBox.width / 2, buttonBox.y + buttonBox.height / 2);
  await page.mouse.move(buttonBox.x - 30, buttonBox.y - 20);
  await page.waitForTimeout(180);
  await expect(panel).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  const expand = page.getByRole('button', { name: 'Open history sidebar', exact: true });
  const railY = (await expand.boundingBox())!.y;
  await expand.click();
  const collapse = page.getByRole('button', { name: 'Close history sidebar', exact: true });
  await expect(collapse).toBeVisible();
  expect((await collapse.boundingBox())!.y).toBeCloseTo(railY, 0);
});

test('moves focus between sidebar toggles and lets Tab reach recent chats', async ({ page }) => {
  const { activeSession, targetSession, extraSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);

  const close = page.getByRole('button', { name: 'Close history sidebar', exact: true });
  const open = page.getByRole('button', { name: 'Open history sidebar', exact: true });
  await close.press('Enter');
  await expect(open).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(close).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(open).toBeFocused();

  const recent = page.getByRole('button', { name: 'Recent Chats', exact: true });
  await recent.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Recent Chats', exact: true });
  await expect(panel).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('link', { name: targetSession.title })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('link', { name: extraSession.title })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(recent).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
});

test('opens the group menu once per click and edits the group without expanding it', async ({ page }) => {
  const { activeSession, group } = await seedGroupedSidebar(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const summary = history.locator('summary', { hasText: group.title });
  await summary.hover();
  await summary.getByRole('button', { name: 'Group options', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  const input = history.locator('summary input');
  await expect(input).toBeFocused();
  await input.pressSequentially('Shipping archives');
  await expect(input).toHaveValue('Shipping archives');
  await input.press('Enter');
  await expect(history.locator('details[open]')).toHaveCount(0);
  await expect(history.locator('summary')).toContainText('Shipping archives');
});

test('shows content matches from closed groups and gives feedback for an empty search in either view', async ({
  page,
}) => {
  const { activeSession, group, groupedSession } = await seedGroupedSidebar(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const search = history.getByRole('button', { name: 'Search chat history' });
  const options = history.getByRole('button', { name: 'History options' });
  const heading = history.getByRole('heading', { name: 'History', exact: true });
  const header = heading.locator('..');
  const headerBounds = (await header.boundingBox())!;
  await search.click();
  const query = history.getByRole('textbox', { name: 'Search chat history' });
  await expect(query).toBeFocused();
  await expect(options).toHaveCount(0);
  const searchBounds = (await history.getByRole('search').boundingBox())!;
  expect(searchBounds.y).toBe(headerBounds.y);
  expect(searchBounds.height).toBe(headerBounds.height);
  await query.fill('routing reference');
  const result = history.getByRole('link', { name: new RegExp(groupedSession.title) });
  await expect(result.locator('mark')).toHaveText('routing reference');
  await expect(result).toContainText(group.title);
  await expect(history.locator('summary')).toHaveCount(0);
  await query.fill('Unrelated term with no matches');
  await expect(history.getByText('No matching chats', { exact: true })).toBeVisible();
  await history.getByRole('button', { name: 'Close search' }).focus();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(history.locator('details')).not.toHaveAttribute('open', '');

  await options.click();
  await history.getByRole('menuitemradio', { name: 'By time' }).click();
  await history.getByRole('button', { name: 'Close history sidebar' }).click();
  await history.getByRole('button', { name: /^Search \(/ }).click();
  await expect(query).toBeFocused();
  await query.fill('another unmatched term');
  await expect(history.getByText('No matching chats', { exact: true })).toBeVisible();
  await history.getByRole('button', { name: 'Close search' }).focus();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(query).toBeFocused();
  await expect(query).toHaveValue('another unmatched term');
});

test('navigates sidebar search hits within a reply and inside a collapsed user message', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const active = createSession('search-start', 'Reading list', Date.now());
  const trip = createSession('search-trip', 'Travel checklist', Date.now() - 1_000);
  const messages = Array.from({ length: 32 }, (_, index) => {
    const turn = index + 1;
    return [
      {
        id: `question-${turn}`,
        role: 'user' as const,
        content:
          turn === 20
            ? 'Check the departure time and baggage allowance.\n\n'.repeat(24) + 'Bring your boarding pass.'
            : `Is item ${turn} ready?`,
      },
      {
        id: `reply-${turn}`,
        role: 'model' as const,
        content:
          turn === 3
            ? 'Your **boarding pass** is in your email.\n\nBoarding pass copies are available at the gate.'
            : `Item ${turn} is ready.`,
      },
    ];
  }).flat();
  await seedAppState(page, {
    session: active,
    additionalSessions: [{ ...trip, messages }],
    appSettings: { language: 'en', isAutoTitleEnabled: false },
  });
  await page.goto(`/chat/${active.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  await history.getByRole('button', { name: 'Search chat history' }).click();
  await history.getByRole('textbox', { name: 'Search chat history' }).fill('boarding pass');
  const result = history.locator(`a[href="/chat/${trip.id}"]`);
  await expect(result.locator('mark').first()).toHaveText('boarding pass');
  await result.click();
  await expect(page).toHaveURL(`/chat/${trip.id}`);

  const navigation = page.getByRole('navigation', { name: 'Chat search results' });
  const next = navigation.getByRole('button', { name: 'Next match' });
  const expectMatch = async (position: number, messageId: string, text: string) => {
    await expect(navigation.getByRole('status')).toHaveText(`${position} / 3`);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const range = CSS.highlights.get('amc-search-match')?.values().next().value;
          const scroller = document.querySelector('.chat-message-list-scroller');
          const composer = document.querySelector('[data-composer-inputbar]');
          if (!(range instanceof Range) || !scroller || !composer) return null;
          const box = range.getBoundingClientRect();
          const viewport = scroller.getBoundingClientRect();
          const bottom = Math.min(viewport.bottom, composer.getBoundingClientRect().top);
          const row = range.startContainer.parentElement?.closest<HTMLElement>('[data-message-id]');
          return {
            messageId: row?.dataset.messageId,
            text: range.toString(),
            visible: box.height > 0 && box.top >= viewport.top && box.bottom <= bottom,
          };
        }),
      )
      .toEqual({ messageId, text, visible: true });
  };

  await expectMatch(1, 'reply-3', 'boarding pass');
  await next.click();
  await expectMatch(2, 'reply-3', 'Boarding pass');
  await next.click();
  await expectMatch(3, 'question-20', 'boarding pass');
  await next.click();
  await expectMatch(1, 'reply-3', 'boarding pass');
  await navigation.getByRole('button', { name: 'Previous match' }).click();
  await expectMatch(3, 'question-20', 'boarding pass');
  await navigation.getByRole('button', { name: 'Close search' }).click();
  await expect(navigation).toBeHidden();
  await expect.poll(() => page.evaluate(() => CSS.highlights.has('amc-search-match'))).toBe(false);
});

test('opens the matching group and reveals the selected conversation when leaving search', async ({ page }) => {
  const { activeSession, group, groupedSession } = await seedGroupedSidebar(page);
  const now = Date.now();
  const otherGroups = Array.from({ length: 19 }, (_, index) => ({
    id: `other-group-${index}`,
    title: `Group ${index + 1}`,
    timestamp: now + (index + 1) * 1_000,
    isExpanded: false,
  }));
  const newerSessions = Array.from({ length: 7 }, (_, index) => ({
    ...createSession(`newer-${index}`, `Newer session ${index + 1}`, now + (index + 1) * 1_000),
    groupId: group.id,
  }));
  await addSessions(page, newerSessions, otherGroups);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  await history.getByRole('button', { name: 'Search chat history' }).click();
  const query = history.getByRole('textbox', { name: 'Search chat history' });
  await query.fill('routing reference');
  const result = history.locator(`a[href="/chat/${groupedSession.id}"]`);
  await expect(result.locator('mark')).toHaveText('routing reference');
  await result.click();
  await expect(page).toHaveURL(`/chat/${groupedSession.id}`);
  await expect(query).toBeHidden();
  await expect(history.locator('details[open]').filter({ hasText: group.title })).toBeVisible();
  await expect(result).toHaveAttribute('aria-current', 'page');
  await expect(result).toBeInViewport({ ratio: 0.75 });
});

test('updates title matches immediately after renaming while retaining body matches', async ({ page }) => {
  const { activeSession, groupedSession } = await seedGroupedSidebar(page);
  const bodyOnly = createSession('search-body-only', 'Shipping notes', Date.now());
  bodyOnly.messages[0].content = `See the ${groupedSession.title} for details.`;
  await addSessions(page, [bodyOnly]);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  await history.getByRole('button', { name: 'Search chat history' }).click();
  const query = history.getByRole('textbox', { name: 'Search chat history' });
  await query.fill(groupedSession.title);
  const bodyMatch = history.locator(`a[href="/chat/${bodyOnly.id}"]`);
  await expect(bodyMatch.locator('mark')).toHaveText(groupedSession.title);
  const row = history.locator(`[data-row-key="session:${groupedSession.id}"]`);
  await row.hover();
  await row.getByRole('button', { name: 'Session options' }).click();
  await page.getByRole('menuitem', { name: /^Edit/ }).click();
  const rename = row.locator('input');
  await expect(rename).toBeFocused();
  await rename.pressSequentially('Annual freight charges');
  await expect(rename).toHaveValue('Annual freight charges');
  await rename.press('Enter');
  await expect(row).toBeHidden();
  await expect(bodyMatch).toBeVisible();
  await query.fill('Annual freight charges');
  await expect(row.getByRole('link')).toContainText('Annual freight charges');
});

test('starts long search results at the first match when the selected conversation is last', async ({ page }) => {
  await seedSidebarFixture(page);
  const now = Date.now();
  const matches = Array.from({ length: 151 }, (_, index) =>
    createSession(`delivery-${index}`, `Delivery checklist ${index + 1}`, now - (index + 1) * 60_000),
  );
  const lastMatch = matches.at(-1)!;
  await addSessions(page, matches);
  await page.goto(`/chat/${lastMatch.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const scroller = history.locator('.quiet-scrollbar').first();
  await expect(history.locator(`a[href="/chat/${lastMatch.id}"][aria-current="page"]`)).toBeInViewport();
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(1_000);
  await history.getByRole('button', { name: 'Search chat history' }).click();
  await history.getByRole('textbox', { name: 'Search chat history' }).fill('Delivery checklist');
  await expect(history.getByRole('link', { name: matches[0].title, exact: true })).toBeInViewport({ ratio: 0.75 });
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(0);
});

test('privacy mode masks unselected chats and search excerpts across history views', async ({ page }) => {
  const { activeSession, targetSession, groupedSession } = await seedGroupedSidebar(page);
  await addSessions(page, [{ ...targetSession, isPinned: true }]);
  await page.goto(`/chat/${activeSession.id}`);

  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const options = history.getByRole('button', { name: 'History options' });
  const privacyMode = history.getByRole('menuitemcheckbox', { name: 'Privacy mode' });
  const active = history.locator(`a[href="/chat/${activeSession.id}"]`);
  const targetRow = history.locator(`[data-row-key="session:${targetSession.id}"]`);
  const target = targetRow.getByRole('link');

  await expect(target).toHaveAccessibleName(targetSession.title);
  await options.click();
  await expect(privacyMode).toHaveAttribute('aria-checked', 'false');
  await privacyMode.click();
  await expect(active).toHaveAccessibleName(activeSession.title);
  await expect(target).toHaveAccessibleName('Hidden chat');
  await expect(target.locator('span[aria-hidden="true"]')).toHaveCSS('filter', 'blur(3px)');
  await expect(targetRow).not.toContainText(targetSession.title);
  await target.focus();
  await expect(target).toHaveAccessibleName('Hidden chat');

  await targetRow.hover();
  await targetRow.getByRole('button', { name: 'Session options' }).click();
  await expect(page.getByRole('menuitem', { name: /^Edit/ })).toBeDisabled();
  await page.keyboard.press('Escape');

  await history.getByRole('button', { name: 'Search chat history' }).click();
  await history.getByRole('textbox', { name: 'Search chat history' }).fill('routing reference');
  const searchResult = history.locator(`a[href="/chat/${groupedSession.id}"]`);
  await expect(searchResult).toHaveAccessibleName('Hidden chat');
  await expect(searchResult).not.toContainText('Contract routing reference');
  await expect(searchResult.locator('mark')).toHaveCount(0);
  await searchResult.click();
  await expect(searchResult).toHaveAttribute('aria-current', 'page');
  await expect(searchResult).toHaveAccessibleName(groupedSession.title);
  await expect(active).toHaveAccessibleName('Hidden chat');

  await options.click();
  await history.getByRole('menuitemradio', { name: 'By time' }).click();
  await page.reload();
  await expect(target).toHaveAccessibleName('Hidden chat');
  await expect(searchResult).toHaveAccessibleName(groupedSession.title);
  await history.getByRole('button', { name: 'Close history sidebar' }).click();
  await history.getByRole('button', { name: 'Recent Chats', exact: true }).click();
  const recent = page.getByRole('dialog', { name: 'Recent Chats' });
  const recentTarget = recent.locator(`a[href="/chat/${targetSession.id}"]`);
  await expect(recentTarget).toHaveAccessibleName(/^Hidden chat/);
  await expect(recentTarget).not.toContainText(targetSession.title);
  await recentTarget.click();
  await expect(page).toHaveURL(`/chat/${targetSession.id}`);

  await history.getByRole('button', { name: 'Open history sidebar' }).click();
  await expect(target).toHaveAccessibleName(targetSession.title);
  await expect(searchResult).toHaveAccessibleName('Hidden chat');
  await options.click();
  await expect(privacyMode).toHaveAttribute('aria-checked', 'true');
  await privacyMode.click();
  await expect(searchResult).toHaveAccessibleName(groupedSession.title);
});

test('privacy mode applies to other open tabs without changing their selected chat', async ({ page, context }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const otherTab = await context.newPage();
  await otherTab.goto(`/chat/${targetSession.id}`);
  const history = otherTab.getByRole('complementary', { name: 'History', exact: true });
  const otherActive = history.locator(`a[href="/chat/${targetSession.id}"]`);
  const otherInactive = history.locator(`a[href="/chat/${activeSession.id}"]`);
  await expect(otherInactive).toHaveAccessibleName(activeSession.title);
  await expect(otherActive).toHaveAttribute('aria-current', 'page');

  const options = page.getByRole('button', { name: 'History options' });
  const privacy = page.getByRole('menuitemcheckbox', { name: 'Privacy mode' });
  await options.click();
  await privacy.click();

  await expect(otherInactive).toHaveAccessibleName('Hidden chat');
  await expect(otherActive).toHaveAccessibleName(targetSession.title);
  await expect(otherActive).toHaveAttribute('aria-current', 'page');

  await expect(options).toHaveAttribute('aria-expanded', 'false');
  await options.press('Enter');
  await expect(privacy).toHaveAttribute('aria-checked', 'true');
  await privacy.click();
  await expect(otherInactive).toHaveAccessibleName(activeSession.title);
  await expect(otherActive).toHaveAttribute('aria-current', 'page');
});

test('labels and restores text and attachment drafts separately from empty chats', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const newChat = history.getByRole('navigation').getByRole('link', { name: 'Start a new chat session' });
  const composer = page.locator('[data-chat-input-textarea]');
  await newChat.click();
  await expect(page).not.toHaveURL(`/chat/${activeSession.id}`);
  const draftPath = new URL(page.url()).pathname;
  await composer.fill('Unsent logistics notes');
  await newChat.click();
  await expect(page).not.toHaveURL(draftPath);
  await expect(composer).toHaveValue('');

  const attachmentPath = new URL(page.url()).pathname;
  const fileName = 'delivery-note.txt';
  await page
    .locator('input[type=file][accept*="text/plain"]')
    .first()
    .setInputFiles({
      name: fileName,
      mimeType: 'text/plain',
      buffer: Buffer.from('Test draft document'),
    });
  const textDraft = history.locator(`a[href="${draftPath}"]`);
  const attachmentDraft = history.locator(`a[href="${attachmentPath}"]`);
  await expect(attachmentDraft).toContainText(fileName);
  await newChat.click();
  await expect(page).not.toHaveURL(attachmentPath);
  const blankUrl = page.url();
  await page.reload();
  await expect(textDraft).toContainText('Unsent logistics notes');
  await expect(attachmentDraft).toContainText(fileName);
  await expect(textDraft).toContainText('Draft');
  await expect(attachmentDraft).toContainText('Draft');
  await expect(history.getByRole('link', { name: 'Empty chat', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(blankUrl);

  await attachmentDraft.click();
  const removeAttachment = page.getByRole('button', { name: 'Remove File', exact: true });
  await expect(removeAttachment).toBeVisible();
  await expect(composer).toHaveValue('');
  await removeAttachment.click();
  await expect(attachmentDraft).toHaveText('Empty chat');
  await history.locator(`a[href="${draftPath}"]`).click();
  await expect(composer).toHaveValue('Unsent logistics notes');
  await page.reload();
  await expect(composer).toHaveValue('Unsent logistics notes');
});

test('aligns the navigation rows and reveals the new chat shortcut without shifting the label', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const navigation = history.getByRole('navigation', { name: 'Primary navigation', exact: true });
  const newChat = navigation.getByRole('link', { name: 'Start a new chat session', exact: true });
  const logo = history.getByRole('link', { name: 'Start a new chat in a new tab', exact: true });
  const library = navigation.getByRole('link', { name: 'Library', exact: true });
  const newChatLabel = newChat.getByText('New Chat', { exact: true });
  const shortcut = newChat.getByTestId('sidebar-action-shortcut');

  await expect(history.getByRole('link', { name: 'Start a new chat session', exact: true })).toHaveCount(1);
  await expect(logo).toHaveAttribute('target', '_blank');
  const [newTab] = await Promise.all([page.waitForEvent('popup'), logo.click()]);
  await expect(newTab).toHaveURL((url) => url.pathname === '/');
  await expect(page).toHaveURL(`/chat/${activeSession.id}`);
  await newTab.close();

  await expect(newChat).toHaveCSS('min-height', '36px');
  await expect(library).toHaveCSS('min-height', '36px');
  await expect(newChat).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(newChat).toHaveCSS('border-top-width', '0px');
  const labelX = (await newChatLabel.boundingBox())!.x;
  expect((await library.getByText('Library', { exact: true }).boundingBox())!.x).toBeCloseTo(labelX, 0);

  await expect(shortcut).toHaveCSS('opacity', '0');
  await newChat.hover();
  await expect(shortcut).toHaveCSS('opacity', '1');
  expect((await newChatLabel.boundingBox())!.x).toBeCloseTo(labelX, 0);

  await history.getByRole('heading', { name: 'History', exact: true }).hover();
  await expect(shortcut).toHaveCSS('opacity', '0');
  await history.getByRole('button', { name: 'Close history sidebar', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(newChat).toBeFocused();
  await expect(shortcut).toHaveCSS('opacity', '1');
  await expect(newChat).toHaveCSS('box-shadow', /inset/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/chat\/chat-/);
});

test('only the library is marked current while it is open', async ({ page }) => {
  const { activeSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const currentLink = history.getByRole('link').and(page.locator('[aria-current="page"]'));
  await expect(currentLink).toHaveText(activeSession.title);
  await history.getByRole('link', { name: 'Library' }).click();
  await expect(page).toHaveURL('/library');
  await expect(currentLink).toHaveText('Library');
  await page.goBack();
  await expect(currentLink).toHaveText(activeSession.title);
});

test('one Back returns to the library after selecting a different chat from the sidebar', async ({ page }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  await history.getByRole('link', { name: 'Library' }).click();
  await expect(page).toHaveURL('/library');

  const target = history.getByRole('link', { name: targetSession.title, exact: true });
  await target.click();
  await expect(page).toHaveURL(`/chat/${targetSession.id}`);
  await expect(target).toHaveAttribute('aria-current', 'page');
  const targetMessage = page.locator(`[data-message-id="${targetSession.messages[0].id}"]`);
  await expect(targetMessage).toContainText(targetSession.messages[0].content);

  await page.goBack();
  await expect(page).toHaveURL('/library');
  await expect(history.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page');
  await page.goForward();
  await expect(page).toHaveURL(`/chat/${targetSession.id}`);
  await expect(target).toHaveAttribute('aria-current', 'page');
  await expect(targetMessage).toContainText(targetSession.messages[0].content);
});

test('selecting a recent chat from the command palette loads its messages', async ({ page }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const activeMessage = page.locator(`[data-message-id="${activeSession.messages[0].id}"]`);
  await expect(activeMessage).toBeVisible();

  await page.keyboard.press('ControlOrMeta+Shift+p');
  await page.getByPlaceholder(/Search sessions/i).fill(targetSession.title);
  await page.getByRole('option').filter({ hasText: targetSession.title }).click();

  await expect(page).toHaveURL(`/chat/${targetSession.id}`);
  await expect(page.locator(`[data-message-id="${targetSession.messages[0].id}"]`)).toBeVisible();
  await expect(activeMessage).toHaveCount(0);
});

test('switching chats during a message edit keeps the outgoing draft', async ({ page }) => {
  const { activeSession, targetSession } = await seedSidebarFixture(page);
  await page.goto(`/chat/${activeSession.id}`);
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const composer = page.locator('[data-chat-input-textarea]');
  const message = page.locator(`[data-message-id="${activeSession.messages[0].id}"]`);
  await expect(message).toBeVisible();
  await composer.fill('Unsent draft');
  await page
    .locator('input[type=file][accept*="text/plain"]')
    .first()
    .setInputFiles({ name: 'draft-note.txt', mimeType: 'text/plain', buffer: Buffer.from('Unsent attachment') });
  const removeFile = page.getByRole('button', { name: 'Remove File', exact: true });
  await expect(removeFile).toBeVisible();

  await message.getByRole('button', { name: 'Edit (save only)', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel editing', exact: true })).toBeVisible();
  await expect(composer).toHaveValue(activeSession.messages[0].content);
  await expect(removeFile).toHaveCount(0);

  await history.getByRole('link', { name: targetSession.title, exact: true }).click();
  await expect(page).toHaveURL(`/chat/${targetSession.id}`);
  await expect(composer).toHaveValue('');
  await expect(removeFile).toHaveCount(0);
  await history.getByRole('link', { name: activeSession.title, exact: true }).click();
  await expect(page).toHaveURL(`/chat/${activeSession.id}`);
  await expect(composer).toHaveValue('Unsent draft');
  await expect(removeFile).toBeVisible();
});

test.describe('mobile sidebar tap targets', () => {
  const mobileDevice = { ...devices['iPhone 13'] };
  delete (mobileDevice as { defaultBrowserType?: string }).defaultBrowserType;

  test.use(mobileDevice);

  test('fits pinned chats and scrollable menus in a short landscape drawer', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    const { activeSession, targetSession, extraSession } = await seedSidebarFixture(page, { mobileOpen: true });
    await addSessions(page, [
      { ...targetSession, isPinned: true },
      { ...extraSession, isPinned: true },
    ]);
    await page.goto(`/chat/${activeSession.id}`);
    const history = page.getByRole('dialog', { name: 'History', exact: true });
    for (const session of [targetSession, extraSession, activeSession]) {
      await expect(history.getByRole('link', { name: session.title })).toBeInViewport({ ratio: 0.99 });
    }

    await history.getByRole('button', { name: 'History options' }).tap();
    await expect(history.getByRole('menu')).toBeInViewport({ ratio: 0.99 });
    await expect(history.getByRole('menuitemradio', { name: 'By group' })).toBeInViewport({ ratio: 0.99 });
    await history.getByRole('menuitem', { name: 'Create new group' }).scrollIntoViewIfNeeded();
    await expect(history.getByRole('menuitem', { name: 'Create new group' })).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Escape');

    const row = history.locator(`[data-row-key="session:${targetSession.id}"]`);
    await row.getByRole('button', { name: 'Session options' }).tap();
    await expect(page.getByRole('menu')).toBeInViewport({ ratio: 0.99 });
    await page.getByRole('menuitem', { name: 'Unpin' }).tap();
    await expect(row.getByTestId('session-pinned-indicator')).toHaveCount(0);
    await history.getByRole('button', { name: 'Settings', exact: true }).tap();
    await expect(page.getByRole('dialog', { name: 'Settings', exact: true })).toBeVisible();
  });

  test('privacy mode masks an inactive draft title in the mobile drawer', async ({ page }) => {
    const { activeSession, targetSession } = await seedSidebarFixture(page, { mobileOpen: true });
    await page.goto(`/chat/${activeSession.id}`);
    const history = page.getByRole('dialog', { name: 'History', exact: true });
    await history.getByRole('button', { name: 'History options' }).tap();
    await history.getByRole('menuitemcheckbox', { name: 'Privacy mode' }).tap();
    await history.getByRole('link', { name: 'Start a new chat session' }).tap();
    await expect(page).not.toHaveURL(`/chat/${activeSession.id}`);
    const draftPath = new URL(page.url()).pathname;
    const secretDraft = 'Unsent private notes';
    const composer = page.locator('[data-chat-input-textarea]');
    await composer.fill(secretDraft);

    const openHistory = page.getByRole('button', { name: 'Open history sidebar', exact: true });
    const draft = history.locator(`a[href="${draftPath}"]`);
    await openHistory.tap();
    await expect(draft).toContainText(secretDraft);
    await history.locator(`a[href="/chat/${targetSession.id}"]`).tap();
    await expect(page).toHaveURL(`/chat/${targetSession.id}`);
    await openHistory.tap();
    await expect(draft).toHaveAccessibleName('Hidden chat');
    await expect(draft).not.toContainText(secretDraft);
    await expect(draft.locator('[title]')).toHaveCount(0);
    await draft.tap();
    await expect(composer).toHaveValue(secretDraft);
  });

  test('dismisses recent chats when the collapsed rail disappears on a narrow tablet', async ({ page }) => {
    await page.setViewportSize({ width: 1_194, height: 834 });
    const { activeSession } = await seedSidebarFixture(page, { mobileOpen: true });
    await page.goto(`/chat/${activeSession.id}`);
    await page.getByRole('button', { name: 'Close history sidebar', exact: true }).tap();
    const recent = page.getByRole('button', { name: 'Recent Chats', exact: true });
    const panel = page.getByRole('dialog', { name: 'Recent Chats', exact: true });
    await recent.tap();
    await expect(panel).toBeVisible();
    await page.setViewportSize({ width: 834, height: 1_194 });
    await expect(recent).toBeHidden();
    await expect(panel).toBeHidden();
    await page.setViewportSize({ width: 1_194, height: 834 });
    await expect(recent).toBeVisible();
    await expect(panel).toBeHidden();
  });

  test('opens group actions on touch and gives grouped titles more room', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { activeSession, group, groupedSession } = await seedGroupedSidebar(page, true);
    await page.goto(`/chat/${activeSession.id}`);
    const history = page.getByRole('complementary', { name: 'History', exact: true });
    const summary = history.locator('summary', { hasText: group.title });
    const title = summary.getByText(group.title, { exact: true });
    await summary.getByRole('button', { name: 'Group options', exact: true }).tap();
    const edit = page.getByRole('menuitem', { name: 'Edit', exact: true });
    await expect(edit).toBeVisible();
    await expect(edit).toHaveCSS('min-height', '40px');
    await page.keyboard.press('Escape');
    await expect(edit).toBeHidden();
    await expect(title).toHaveCSS('-webkit-line-clamp', '2');
    await title.tap();
    const row = history.locator(`[data-row-key="session:${groupedSession.id}"]`);
    const sessionTitle = row.getByText(groupedSession.title, { exact: true });
    await expect(sessionTitle).toBeVisible();
    const titleBounds = (await sessionTitle.boundingBox())!;
    const menuBounds = (await row.getByRole('button', { name: 'Session options' }).boundingBox())!;
    expect(titleBounds.width).toBeGreaterThan(175);
    expect(titleBounds.x + titleBounds.width).toBeLessThan(menuBounds.x);
  });

  test('keeps history controls above the scrolling list and gives long titles room to wrap', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { activeSession } = await seedSidebarFixture(page, { mobileOpen: true });
    const longTitle = 'Quarterly shipment and payment reconciliation';
    const now = Date.now();
    await addSessions(page, [
      { ...createSession('layout-empty', 'New Chat', now + 1_000), messages: [] },
      createSession('layout-long-title', longTitle, now + 2_000),
      ...Array.from({ length: 22 }, (_, index) =>
        createSession(`layout-history-${index}`, `Planning notes ${index + 1}`, now - (index + 3) * 60_000),
      ),
    ]);
    await page.goto(`/chat/${activeSession.id}`);

    const history = page.getByRole('complementary', { name: 'History', exact: true });
    const viewOptions = history.getByRole('button', { name: 'History options', exact: true });
    const search = history.getByRole('button', { name: 'Search chat history', exact: true });
    const library = history.getByRole('link', { name: 'Library', exact: true });
    const newChat = history
      .getByRole('navigation')
      .getByRole('link', { name: 'Start a new chat session', exact: true });
    await expect(newChat).toHaveCSS('min-height', '44px');
    await expect(library).toHaveCSS('min-height', '44px');
    await expect(newChat.getByTestId('sidebar-action-shortcut')).toBeHidden();
    expect((await library.boundingBox())!.y).toBeLessThan((await viewOptions.boundingBox())!.y);
    expect((await search.boundingBox())!.y).toBe((await viewOptions.boundingBox())!.y);
    await expect(history.getByRole('button', { name: 'Create new group', exact: true })).toHaveCount(0);
    expect((await viewOptions.boundingBox())!.width).toBeGreaterThanOrEqual(40);
    await expect(history.getByRole('link', { name: 'Empty chat', exact: true })).toBeVisible();

    const row = history.locator('[data-row-key="session:layout-long-title"]');
    const title = row.getByText(longTitle, { exact: true });
    await expect(title).toHaveCSS('-webkit-line-clamp', '2');
    const titleBox = (await title.boundingBox())!;
    const actionsBox = (await row.getByRole('button', { name: 'Session options' }).boundingBox())!;
    expect(titleBox.height).toBeGreaterThan(24);
    expect(titleBox.x + titleBox.width).toBeLessThan(actionsBox.x);

    const scrollArea = row.locator('xpath=ancestor::*[contains(@class,"quiet-scrollbar")][1]');
    const before = (await viewOptions.boundingBox())!.y;
    await scrollArea.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect.poll(() => scrollArea.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect((await viewOptions.boundingBox())!.y).toBe(before);
    await viewOptions.tap();
    await expect(history.getByRole('menuitemradio', { name: 'By group', exact: true })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await history.getByRole('menuitemradio', { name: 'By time', exact: true }).tap();
    await expect(viewOptions).toHaveAttribute('aria-expanded', 'false');
    await viewOptions.tap();
    await expect(history.getByRole('menuitemradio', { name: 'By time', exact: true })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    const createGroup = history.getByRole('menuitem', { name: 'Create new group', exact: true });
    await expect(createGroup).toHaveCSS('min-height', '40px');
    await createGroup.tap();
    await expect(history.locator('summary')).toHaveText('Untitled');
    await expect(history.locator('summary')).toBeInViewport();
    await viewOptions.tap();
    await expect(history.getByRole('menuitemradio', { name: 'By group', exact: true })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Escape');
    await search.tap();
    const query = history.getByRole('textbox', { name: 'Search chat history' });
    await expect(query).toBeFocused();
    await expect(query).toHaveCSS('font-size', '16px');
    await expect(viewOptions).toHaveCount(0);
    await query.fill('Planning');
    await query.press('Escape');
    await expect(search).toBeFocused();
    await expect(history.getByRole('dialog', { name: 'History' })).toBeVisible();
  });

  test('the session link stays tappable next to the mobile actions button', async ({ page }) => {
    const { activeSession, targetSession } = await seedSidebarFixture(page, {
      mobileOpen: true,
    });

    await page.goto(`/chat/${activeSession.id}`);

    const history = page.getByRole('complementary', { name: 'History', exact: true });
    await expect(history).toBeVisible();

    const row = history.locator(`[data-row-key="session:${targetSession.id}"]`);
    const sessionLink = row.getByRole('link');
    const actionsButton = row.getByRole('button', { name: 'Session options' });
    await expect(actionsButton).toBeVisible();
    const linkBox = (await sessionLink.boundingBox())!;
    const menuBox = (await actionsButton.boundingBox())!;
    await page.touchscreen.tap(menuBox.x - 8, linkBox.y + linkBox.height / 2);

    await expect(page).toHaveURL(new RegExp(`/chat/${targetSession.id}$`));
  });
});
