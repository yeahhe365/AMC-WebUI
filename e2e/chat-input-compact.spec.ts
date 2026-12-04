import { expect, test } from '@playwright/test';
import { installMockPyodideWorker, seedAppState } from './helpers/appHarness';

const SESSION_ID = 'e2e-compact-flow-session';

test.beforeEach(async ({ page }) => {
  await installMockPyodideWorker(page);
});

test('compact: empty collapse, growth, expand corner and clear flow', async ({ page }) => {
  await seedAppState(page, {
    session: {
      id: SESSION_ID,
      title: 'Compact Flow',
      messages: [],
      settings: {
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
      },
    },
  });

  await page.goto(`/chat/${SESSION_ID}`);
  const textarea = page.getByLabel('Chat message input');
  await expect(textarea).toBeVisible();

  const frame = page.locator('[data-composer-editor-frame]');
  const corner = page.locator('[data-composer-expand-corner]');

  // 1. Empty state: compact single line, no corner/handle decorations.
  await page.waitForTimeout(700);
  expect(await frame.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(40);
  await expect(corner).toHaveCount(0);

  // 2. One line stays compact.
  await textarea.click();
  await textarea.pressSequentially('hello single line');
  await page.waitForTimeout(600);
  expect(await frame.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(40);
  await expect(corner).toHaveCount(0);

  // 3. Second line grows to regular and corner reappears.
  await textarea.press('Shift+Enter');
  await textarea.pressSequentially('second line');
  await page.waitForTimeout(700);
  expect(await frame.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(40);
  await expect(corner).toHaveCount(1);

  // 4. Expand via corner, then collapse.
  await corner.hover();
  await corner.getByRole('button').click();
  await page.waitForTimeout(700);
  const expandedHeight = await frame.evaluate((el) => el.getBoundingClientRect().height);
  expect(expandedHeight).toBeGreaterThanOrEqual(220);
  await corner.hover();
  await corner.getByRole('button').click();
  await page.waitForTimeout(700);
  expect(await frame.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(expandedHeight);

  // 5. Clear via eraser collapses back to compact and input stays usable.
  await page.locator('[data-testid="clear-input-button"]').click();
  await page.waitForTimeout(700);
  await expect(textarea).toHaveValue('');
  expect(await frame.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(40);
  await textarea.pressSequentially('works after clear');
  await expect(textarea).toHaveValue('works after clear');
});

test.describe('touch composer', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 540, height: 795 } });

  test('keeps chat actions on one row and makes overflowing shortcuts tappable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
    await page.goto('/');

    const composerNewChat = page.getByTestId('chat-input-new-chat-button');
    const headerNewChat = page.locator('header').getByRole('link', { name: '开始新的聊天会话' });
    await expect(headerNewChat).toBeVisible();
    await expect(composerNewChat).toBeHidden();

    const leftActions = page.getByTestId('chat-input-actions-left');
    const rightActions = page.getByTestId('chat-input-actions-right');
    const actionRowOffset = async () => {
      const [left, right] = await Promise.all([leftActions.boundingBox(), rightActions.boundingBox()]);
      return left && right ? Math.abs(left.y - right.y) : null;
    };
    await expect.poll(actionRowOffset).toBe(0);

    const shortcuts = page.getByTestId('organize-info-chip').locator('..');
    const next = page.getByRole('button', { name: '向右滚动' });
    const previous = page.getByRole('button', { name: '向左滚动' });
    const scrollPosition = () => shortcuts.evaluate((row) => row.scrollLeft);

    await expect(next).toHaveCSS('opacity', '1');
    await next.tap();
    await expect.poll(scrollPosition).toBeGreaterThan(0);
    await expect(previous).toHaveCSS('opacity', '1');
    await previous.tap();
    await expect.poll(scrollPosition).toBe(0);

    await page.setViewportSize({ width: 320, height: 795 });
    await expect.poll(actionRowOffset).toBe(0);
    await page.getByRole('button', { name: '更多输入操作' }).tap();
    await expect(page.getByTestId('clear-input-button')).toBeVisible();
    await expect(page.getByTestId('paste-button')).toBeVisible();
  });
});

test('shows the desktop shortcut arrow on hover and keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
  await page.goto('/');

  const next = page.getByRole('button', { name: '向右滚动' });
  await expect(next).toHaveCSS('opacity', '0');
  await page.getByTestId('organize-info-chip').hover();
  await expect(next).toHaveCSS('opacity', '1');

  await page.getByRole('textbox', { name: '聊天消息输入框' }).click();
  await expect(next).toHaveCSS('opacity', '0');
  await page.keyboard.press('Shift+Tab');
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS('opacity', '1');
  await expect(next).toHaveCSS('pointer-events', 'auto');
});
