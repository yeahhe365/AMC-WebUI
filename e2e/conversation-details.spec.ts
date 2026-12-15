import { expect, test, type Locator, type Page } from '@playwright/test';
import { seedAppState } from './helpers/appHarness';
import { SELECTION_ASK_PANEL_SIZE_KEY } from '@/constants/storageKeys';

const sessionId = 'e2e-conversation-details';
const modelId = 'gemini-4-neon';
const scrollKey = `chat_scroll_pos_${sessionId}`;

function conversation(turns: number, long = false) {
  const plan = '请核对出行日期、集合地点和同行人员，确认住宿预订及领取出行凭证的时间。';
  return Array.from({ length: turns }, (_, index) => {
    const turn = index + 1;
    return [
      { id: `user-${turn}`, role: 'user' as const, content: `请确认第 ${turn} 项。` },
      {
        id: `reply-${turn}`,
        role: 'model' as const,
        content: long
          ? [
              `## 第 ${turn} 项行程`,
              ...Array.from({ length: 9 }, (_, step) => `**第 ${turn} 项 · 步骤 ${step + 1}** ${plan.repeat(3)}`),
            ].join('\n\n')
          : `第 ${turn} 项已确认。`,
      },
    ];
  }).flat();
}

async function seedConversation(page: Page, turns: number, long = false) {
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId, isAutoTitleEnabled: false },
    session: { id: sessionId, title: '行程清单', settings: { modelId }, messages: conversation(turns, long) },
  });
}

const transcript = (page: Page) => page.locator('.chat-message-list-scroller');
const messageRow = (page: Page, id: string) => page.locator(`[data-message-id="${id}"]`);
const moreActions = (row: Locator) => row.getByRole('button', { name: '更多消息操作', exact: true });

async function selectReply(page: Page) {
  const paragraph = messageRow(page, 'reply-1').locator('.markdown-body p').first();
  await expect(paragraph).toBeInViewport();
  await paragraph.evaluate((node) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  const ask = page.getByRole('button', { name: '询问', exact: true });
  await expect(ask).toBeInViewport();
  return ask;
}

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 760 } });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('opens the message menu without jumping when it is level with the landscape turn rail', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await seedConversation(page, 32);
  await page.goto(`/chat/${sessionId}`);
  const rail = page.getByRole('navigation', { name: '轮次导航' });
  const turn = rail.getByRole('button', { name: '跳转到第 28 轮', exact: true });
  // The rail is virtualized: on a cold landscape open the 28th mark enters
  // the rendered range once initial placement lands, and the node can be
  // recycled if Enter lands mid-placement. Wait for the mark to be visible
  // first (same stability gate the other rail reads in this file use).
  await expect(turn).toBeVisible();
  await turn.press('Enter');

  const row = messageRow(page, 'user-28');
  // The jump scrolls the transcript; the target row can briefly exist
  // outside the viewport while the virtual list settles. Poll until the
  // navigation has actually landed before reading geometry below.
  await expect
    .poll(() =>
      row.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight;
      }),
    )
    .toBe(true);
  const more = moreActions(row);
  await expect(row).toBeInViewport();
  // Replacing text placeholders with Markdown above this turn moves the tap target.
  await expect(transcript(page).locator('[data-export-pending="true"]')).toHaveCount(0);
  await expect
    .poll(async () => {
      const track = (await rail.boundingBox())!;
      const action = (await more.boundingBox())!;
      const difference = action.y + action.height / 2 - (track.y + track.height / 2);
      if (Math.abs(difference) > 1) {
        await transcript(page).evaluate((element, delta) => {
          element.scrollTop += delta;
        }, difference);
      }
      return Math.abs(difference);
    })
    .toBeLessThanOrEqual(1);
  const railBox = (await rail.boundingBox())!;
  const composerBox = (await page.locator('[data-composer-inputbar]').boundingBox())!;
  expect(railBox.y + railBox.height).toBeLessThanOrEqual(composerBox.y);
  const jump = page.getByRole('button', { name: '回到最新消息', exact: true });
  await expect(jump).toBeInViewport({ ratio: 0.99 });
  const jumpBox = (await jump.boundingBox())!;
  const replyCopy = messageRow(page, 'reply-28').getByRole('button', { name: '复制内容', exact: true });
  expect(jumpBox.x + jumpBox.width).toBeLessThanOrEqual((await replyCopy.boundingBox())!.x);
  const track = rail.locator('div').first();
  expect(await track.evaluate((node) => node.scrollHeight)).toBeGreaterThan(
    await track.evaluate((node) => node.clientHeight),
  );
  const copy = row.getByRole('button', { name: '复制内容', exact: true });
  await copy.tap({ trial: true });
  const { x, y, width, height } = (await more.boundingBox())!;
  await page.touchscreen.tap(x + width * 0.64, y + height / 2);
  await expect(page.getByRole('menu', { name: '更多消息操作' })).toBeVisible();
  await expect(row).toBeInViewport();
});

for (const width of [320, 390]) {
  test(`opens the latest reply and restores the reading position at ${width}px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 720 });
    await seedConversation(page, 18, true);
    await page.goto(`/chat/${sessionId}`);

    const messageId = 'reply-18';
    const reply = messageRow(page, messageId);
    const scroller = transcript(page);
    const latestParagraph = reply.getByText('第 18 项 · 步骤 9', { exact: true });
    const offset = () =>
      reply.evaluate((row) => {
        return (
          row.getBoundingClientRect().top - row.closest('.chat-message-list-scroller')!.getBoundingClientRect().top
        );
      });

    // The virtual list may not have rendered the last row yet on a slow
    // runner; wait for it before reading offsets the wheel delta depends on.
    await expect(latestParagraph).toBeAttached();
    await expect(latestParagraph).toBeInViewport();
    // Overscanned rows above the reply can still be plain-text placeholders.
    // Their Markdown layout changes the offset used to calculate the wheel delta.
    await expect(scroller.locator('[data-export-pending="true"]')).toHaveCount(0);
    await expect
      .poll(() => scroller.evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop))
      .toBeLessThanOrEqual(1);

    const scrollerBox = (await scroller.boundingBox())!;
    const readingOffset = -700;
    await page.mouse.move(scrollerBox.x + scrollerBox.width / 2, scrollerBox.y + 60);
    await page.mouse.wheel(0, Math.round((await offset()) - readingOffset));
    // Placeholder rows above the reply keep upgrading to Markdown on slow
    // runners, shifting the offset after the wheel lands. Wait until the live
    // offset both reaches the wheel target and stops moving.
    let previousOffset = Number.NaN;
    await expect
      .poll(
        async () => {
          const current = await offset();
          const stable = Math.abs(current - readingOffset) <= 24 && Math.abs(current - previousOffset) <= 2;
          previousOffset = current;
          return stable;
        },
        { timeout: 60_000 },
      )
      .toBe(true);
    await expect(scroller.locator('[data-export-pending="true"]')).toHaveCount(0);
    // Nudge the scroller so a fresh anchor is captured at the settled layout.
    await scroller.evaluate((node) => {
      node.scrollTop += 1;
      node.scrollTop -= 1;
    });
    // Wait until the saved anchor converges on the wheel target row before
    // reloading; slow runners settle the virtual list metrics later.
    try {
      await expect
        .poll(
          () =>
            page.evaluate(
              ({ key, target }) => {
                const parsed = JSON.parse(localStorage.getItem(key) ?? '{}') as {
                  messageId?: unknown;
                  topOffset?: unknown;
                };
                return (
                  parsed.messageId === 'reply-18' &&
                  typeof parsed.topOffset === 'number' &&
                  Math.abs(parsed.topOffset - target) <= 24
                );
              },
              { key: scrollKey, target: readingOffset },
            ),
          { timeout: 15_000 },
        )
        .toBe(true);
    } catch {
      const diag = await page.evaluate((key) => {
        const scroller = document.querySelector('.chat-message-list-scroller');
        const rel = (id: string) => {
          const row = document.querySelector(`[data-message-id="${id}"]`);
          if (!row || !scroller) return null;
          const rect = row.getBoundingClientRect();
          return {
            top: Math.round(rect.top - scroller.getBoundingClientRect().top),
            height: Math.round(rect.height),
            pending: row.querySelector('[data-export-pending="true"]') !== null,
          };
        };
        return {
          saved: localStorage.getItem(key),
          scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
          scrollHeight: scroller?.scrollHeight,
          reply17: rel('reply-17'),
          reply18: rel('reply-18'),
        };
      }, scrollKey);
      throw new Error(`anchor-diag ${JSON.stringify(diag)}`);
    }

    await page.reload();
    await expect(latestParagraph).toBeAttached();
    await expect(reply).toBeInViewport();
    await expect
      .poll(async () => Math.abs((await offset()) - readingOffset), { timeout: 30_000 })
      .toBeLessThanOrEqual(24);
  });
}

test('opens a 24-turn phone history at the latest reply and returns there on request', async ({ page }) => {
  const text = '春天的步行路线从南门出发。先沿河走到旧码头，再穿过书店街，在北门集合。';
  const messages = conversation(24).map((message) =>
    message.role === 'model' ? { ...message, content: message.content + text.repeat(4) } : message,
  );
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId },
    session: { id: sessionId, title: '行程清单', settings: { modelId }, messages },
  });
  await page.goto(`/chat/${sessionId}`);

  const scroller = transcript(page);
  const remaining = () => scroller.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight);
  const jump = page.getByRole('button', { name: '回到最新消息', exact: true });
  const composer = page.locator('[data-composer-inputbar]');
  const latestIsAboveComposer = () =>
    scroller.evaluate(async (node) => {
      const isAligned = () => {
        const reply = node.querySelector('[data-message-id="reply-24"] .markdown-body p');
        const composer = document.querySelector('[data-composer-inputbar]');
        if (!reply || !composer) return false;
        const replyBounds = reply.getBoundingClientRect();
        return (
          node.scrollHeight - node.scrollTop - node.clientHeight <= 1 &&
          replyBounds.top >= node.getBoundingClientRect().top &&
          replyBounds.bottom < composer.getBoundingClientRect().top
        );
      };
      if (!isAligned()) return false;
      const deadline = performance.now() + 300;
      while (performance.now() < deadline) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        if (!isAligned()) return false;
      }
      return true;
    });
  await expect.poll(latestIsAboveComposer).toBe(true);
  await expect(jump).toBeHidden();

  const scrollerBox = (await scroller.boundingBox())!;
  await page.mouse.move(scrollerBox.x + scrollerBox.width / 2, scrollerBox.y + 100);
  await page.mouse.wheel(0, -1300);
  await expect(jump).toBeInViewport({ ratio: 0.99 });
  await expect
    .poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), scrollKey))
    .toHaveProperty('messageId');
  expect(await remaining()).toBeGreaterThan(400);
  const jumpBox = (await jump.boundingBox())!;
  expect(jumpBox.y + jumpBox.height).toBeLessThan((await composer.boundingBox())!.y);

  await jump.tap();
  await expect.poll(latestIsAboveComposer).toBe(true);
  await expect(jump).toBeHidden();
});

for (const viewport of [
  { width: 320, height: 720 },
  { width: 667, height: 320 },
]) {
  test(`keeps the selection Ask panel and its actions in view at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await seedConversation(page, 1);
    await page.evaluate(({ key }) => localStorage.setItem(key, JSON.stringify({ width: 560, height: 420 })), {
      key: SELECTION_ASK_PANEL_SIZE_KEY,
    });
    await page.goto(`/chat/${sessionId}`);
    const dialog = page.getByRole('dialog', { name: '询问', exact: true });
    const close = dialog.getByRole('button', { name: '关闭', exact: true });
    const send = dialog.getByRole('button', { name: '发送', exact: true });

    for (let attempt = 0; attempt < 2; attempt++) {
      await (await selectReply(page)).tap();
      await expect(dialog.getByText('第 1 项已确认。')).toBeVisible();
      await dialog.locator('textarea').fill('这个行程需要多久？');
      await expect(dialog).toBeInViewport({ ratio: 0.999 });
      await expect(send).toBeInViewport({ ratio: 0.999 });
      await expect(send).toBeEnabled();
      await expect(close).toBeInViewport({ ratio: 0.999 });
      await close.tap();
      await expect(dialog).toBeHidden();
    }
  });
}

test('opens selection Ask with the keyboard and clears its draft when switching chats', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 850 });
  const secondId = `${sessionId}-second`;
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId },
    session: { id: sessionId, title: '行程清单', settings: { modelId }, messages: conversation(1) },
    additionalSessions: [
      {
        id: secondId,
        title: '另一条对话',
        settings: { modelId },
        messages: [{ id: 'other-message', role: 'user', content: '请整理我的购物清单。' }],
      },
    ],
  });
  await page.goto(`/chat/${sessionId}`);
  const dialog = page.getByRole('dialog', { name: '询问', exact: true });
  const input = dialog.locator('textarea');

  await (await selectReply(page)).press('Enter');
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await (await selectReply(page)).press('Space');
  await expect(input).toBeFocused();
  await input.fill('只属于原对话的草稿');
  const history = page.getByRole('complementary', { name: '历史记录', exact: true });
  await history.getByRole('link', { name: /另一条对话/ }).click();
  await expect(page).toHaveURL(`/chat/${secondId}`);
  await expect(messageRow(page, 'other-message')).toBeVisible();
  await expect(dialog).toBeHidden();
  await history.getByRole('link', { name: /行程清单/ }).click();
  await expect(page).toHaveURL(`/chat/${sessionId}`);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('textbox', { name: '聊天消息输入框', exact: true })).toBeFocused();
  await (await selectReply(page)).click();
  await expect(input).toHaveValue('');
});

test('keeps short message actions on one line and asks before deleting the message', async ({ page }) => {
  await seedConversation(page, 2);
  await page.goto(`/chat/${sessionId}`);
  const row = messageRow(page, 'user-2');
  const more = moreActions(row);
  const copy = row.getByRole('button', { name: '复制内容', exact: true });
  await expect(more).toBeVisible();
  await expect(copy).toBeVisible();
  const layout = await row.evaluate((node) => {
    const actions = Array.from(node.querySelectorAll('.message-actions button'));
    return {
      yOffsets: actions.map((action) => action.getBoundingClientRect().y - node.getBoundingClientRect().y),
      height: node.getBoundingClientRect().height,
    };
  });
  expect(layout.yOffsets[0]).toBe(layout.yOffsets[1]);
  expect(layout.height).toBeLessThan(104);

  const menu = page.getByRole('menu', { name: '更多消息操作' });
  const confirmation = page.getByRole('alertdialog', { name: '删除这条消息？' });
  const requestDeletion = async () => {
    await more.tap();
    await menu.getByRole('menuitem', { name: '删除', exact: true }).tap();
    await expect(confirmation.getByRole('button', { name: '取消', exact: true })).toBeFocused();
    await expect(row).toBeVisible();
  };
  await requestDeletion();
  await page.keyboard.press('Escape');
  await expect(confirmation).toBeHidden();
  await expect(more).toBeFocused();

  await requestDeletion();
  await confirmation.getByRole('button', { name: '删除', exact: true }).tap();
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(messageRow(page, 'reply-2')).toBeVisible();
  await expect(row).toHaveCount(0);
});

test('fits the Maps settings in landscape and explains invalid coordinates', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await seedConversation(page, 1);
  await page.goto(`/chat/${sessionId}`);
  const trigger = page.getByRole('button', { name: '工具', exact: true });
  const tools = page.getByRole('menu', { name: '工具' });
  await trigger.tap();
  await tools.getByRole('menuitemcheckbox', { name: '地图搜索', exact: true }).tap();
  const openLocation = async () => {
    await trigger.tap();
    await tools.getByRole('menuitem', { name: '配置地图位置', exact: true }).tap();
  };
  await openLocation();
  const dialog = page.getByRole('dialog', { name: '地图位置感知' });
  const save = dialog.getByRole('button', { name: '保存并应用', exact: true });
  await expect(dialog.getByRole('heading')).toBeInViewport({ ratio: 0.99 });
  await expect(save).toBeInViewport({ ratio: 0.99 });
  await dialog.getByRole('button', { name: '北京', exact: true }).tap();
  const latitude = dialog.getByRole('spinbutton', { name: /^纬度/ });
  await latitude.fill('91');
  await expect(latitude).toHaveAccessibleDescription('请输入 −90 到 90 之间的纬度。');
  await expect(save).toBeDisabled();
  await latitude.fill('39.9');
  await expect(latitude).not.toHaveAttribute('aria-invalid');
  await save.tap();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await openLocation();
  await expect(latitude).toHaveValue('39.9');
});
