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

  test('lists the available reasoning levels inside portrait and landscape viewports', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /^思考强度/ });
    const menu = page.getByRole('menu', { name: '思考强度' });
    await trigger.tap();
    await expect(menu.getByRole('menuitemradio')).toHaveText(['低', '中', '高默认', '极高']);
    await expect(menu.getByRole('menuitemradio', { name: /高 默认/ })).toBeChecked();
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const lowest = menu.getByRole('menuitemradio', { name: '低', exact: true });
    expect((await lowest.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    const highest = menu.getByRole('menuitemradio', { name: '极高', exact: true });
    await highest.tap();
    await expect(trigger).toHaveAccessibleName('思考强度 · 极高');
    await expect(menu).toBeHidden();
    await expect
      .poll(async () => {
        const [left, right] = await Promise.all([
          page.getByTestId('chat-input-actions-left').boundingBox(),
          page.getByTestId('chat-input-actions-right').boundingBox(),
        ]);
        return left && right ? Math.abs(left.y - right.y) : null;
      })
      .toBe(0);

    await page.setViewportSize({ width: 667, height: 320 });
    await trigger.tap();
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    await expect(highest).toBeChecked();
    await menu.getByRole('menuitemradio', { name: /高 默认/ }).tap();
    await expect(trigger).toHaveAccessibleName('思考强度 · 高');
  });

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
    await expect(page.getByRole('button', { name: '向右滚动' })).toBeHidden();
    await expect(page.locator('[data-testid$="-nav-chip"]')).toHaveCount(0);
    await expect(shortcuts).toHaveClass(/fade-mask-x-r/);
    await expect(page.getByTestId('suggestion-chip-ocr')).toBeInViewport({ ratio: 0.99 });
    const summarize = page.getByTestId('suggestion-chip-summarize');
    await summarize.scrollIntoViewIfNeeded();
    // At the far right edge only the left fade remains; short strips may keep both fades.
    await expect(shortcuts).not.toHaveClass(/fade-mask-x-r$/);
    await summarize.tap();
    await expect(summarize).toHaveAttribute('aria-pressed', 'true');

    await page.setViewportSize({ width: 320, height: 795 });
    await expect.poll(actionRowOffset).toBe(0);
    await page.getByRole('button', { name: '更多输入操作' }).tap();
    await expect(page.getByTestId('clear-input-button')).toBeVisible();
    await expect(page.getByTestId('paste-button')).toBeVisible();
  });

  test('keeps five enabled tools compact and configurable on a narrow touch viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
    await page.goto('/');

    const trigger = page.getByRole('button', { name: '工具', exact: true });
    const menu = page.getByRole('menu', { name: '工具', exact: true });
    const toolNames = ['联网', '地图搜索', '代码执行', 'URL 上下文', '保留思维链'];
    for (const name of toolNames) {
      await trigger.tap();
      await menu.getByRole('menuitemcheckbox', { name, exact: true }).tap();
      await expect(menu).toBeHidden();
    }

    await expect(trigger).toHaveText('5');
    await expect(trigger).toHaveAccessibleDescription('已启用 5 项');
    await expect(page.getByRole('button', { name: '关闭地图搜索', exact: true })).toBeHidden();
    await expect
      .poll(async () => {
        const [left, right] = await Promise.all([
          page.getByTestId('chat-input-actions-left').boundingBox(),
          page.getByTestId('chat-input-actions-right').boundingBox(),
        ]);
        return left && right ? Math.abs(left.y - right.y) : null;
      })
      .toBe(0);

    await trigger.tap();
    for (const name of toolNames) {
      await expect(menu.getByRole('menuitemcheckbox', { name, exact: true })).toBeChecked();
    }
    await menu.getByRole('menuitem', { name: '配置地图位置', exact: true }).tap();
    const mapsDialog = page.getByRole('dialog', { name: '地图位置感知' });
    await expect(mapsDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mapsDialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.tap();
    await menu.getByRole('menuitem', { name: '配置 URL 上下文', exact: true }).tap();
    const urlDialog = page.getByRole('dialog', { name: 'URL 上下文助手' });
    await expect(urlDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(urlDialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.tap();
    await menu.getByRole('menuitemcheckbox', { name: 'URL 上下文', exact: true }).tap();
    await expect(trigger).toHaveAccessibleDescription('已启用 4 项');
  });

  test('keeps common attachment actions in view when a touch device rotates', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      if (navigator.mediaDevices)
        Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: undefined });
    });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
    await page.goto('/');
    const trigger = page.getByRole('button', { name: '附加文件菜单' });
    const menu = page.getByRole('menu', { name: '附加文件菜单' });
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 667, height: 320 },
    ]) {
      await page.setViewportSize(viewport);
      await trigger.tap();
      await expect(menu).toBeInViewport({ ratio: 0.99 });
      await expect(menu.getByRole('menuitem').first()).toHaveText('从设备上传');
      for (const name of ['从设备上传', '从资料库添加', '拍照', '图库']) {
        await expect(menu.getByRole('menuitem', { name, exact: true })).toBeInViewport({ ratio: 0.99 });
      }
      await expect(menu.getByRole('menuitem', { name: '屏幕截图', exact: true })).toHaveCount(0);
      await page.keyboard.press('End');
      const last = menu.getByRole('menuitem', { name: '创建文本文件', exact: true });
      await expect(last).toBeFocused();
      await expect(last).toBeInViewport({ ratio: 0.99 });
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });
});

test('selects reasoning effort with the keyboard and wheel while keeping the chat draft', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, { appSettings: { language: 'en', modelId: 'gemini-4-hydrogen' } });
  await page.goto('/');

  const composer = page.getByRole('textbox', { name: 'Chat message input' });
  const trigger = page.getByRole('button', { name: /^Reasoning effort/ });
  const menu = page.getByRole('menu', { name: 'Reasoning effort' });
  await composer.fill('Draft text');
  await trigger.press('Enter');
  await expect(menu).toBeVisible();
  await page.keyboard.press('m');
  const medium = menu.getByRole('menuitemradio', { name: 'Medium', exact: true });
  await expect(medium).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAccessibleName('Reasoning effort · Medium');
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(medium).toBeChecked();
  await medium.hover();
  await page.mouse.wheel(0, -55);
  await expect(menu.getByRole('menuitemradio', { name: /High Default/ })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAccessibleName('Reasoning effort · High');
  await expect(trigger).toBeFocused();
  await expect(composer).toHaveValue('Draft text');
});

test('shows the desktop shortcut arrow on hover and keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
  await page.goto('/');

  const strip = page.getByTestId('organize-info-chip').locator('..');
  const next = page.getByRole('button', { name: '向右滚动' });
  // Font metrics differ across machines, so force the strip to overflow
  // instead of depending on the label widths at this window size.
  await strip.evaluate((row) => {
    row.style.maxWidth = '320px';
  });
  await expect.poll(() => strip.evaluate((row) => row.scrollWidth > row.clientWidth)).toBe(true);
  await expect(next).toBeAttached();
  await page.mouse.move(10, 10);
  await expect(next).toHaveCSS('opacity', '0');
  await page.getByTestId('organize-info-chip').hover();
  await expect(next).toHaveCSS('opacity', '1');

  await page.getByRole('textbox', { name: '聊天消息输入框' }).click();
  await page.mouse.move(10, 10);
  await expect(next).toHaveCSS('opacity', '0');
  await page.keyboard.press('Shift+Tab');
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS('opacity', '1');
  await expect(next).toHaveCSS('pointer-events', 'auto');
});
