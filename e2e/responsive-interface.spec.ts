import { expect, test, type Locator, type Page } from '@playwright/test';
import { DB_NAME, EMBEDDINGS_STORE, SCENARIOS_STORE } from '@/services/db/dbSchema';
import { seedAppState } from './helpers/appHarness';

const SESSION_ID = 'responsive-interface';
const BASE_MODEL = 'gemini-4-hydrogen';

async function openTableChat(page: Page) {
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId: BASE_MODEL },
    session: {
      id: SESSION_ID,
      title: '周末阅读计划',
      settings: { modelId: BASE_MODEL },
      messages: [
        {
          id: 'reading-plan-table',
          role: 'model',
          content: [
            '## 周末阅读计划',
            '',
            '| 时间安排 | 阅读任务 | 预期产出 | 自我检查 |',
            '| --- | --- | --- | --- |',
            '| 周六 09:00–10:00 | 浏览目录并阅读第一章 | 两条摘录、一条问题 | 能用自己的话概述章节吗？ |',
          ].join('\n'),
        },
      ],
    },
  });
  await page.goto(`/chat/${SESSION_ID}`);
}

const leftEdge = (locator: Locator) => locator.evaluate((element) => element.getBoundingClientRect().left);

async function openSettings(page: Page) {
  const openSidebar = page.getByRole('button', { name: '打开历史记录侧边栏' });
  const settingsButton = page.getByRole('button', { name: '设置', exact: true });
  await openSidebar.or(settingsButton).first().waitFor();
  if (await openSidebar.isVisible()) await openSidebar.tap();
  await settingsButton.tap();
  const settings = page.getByRole('dialog', { name: '设置' });
  await settings.waitFor();
  return settings;
}

async function openSettingsSearch(settings: Locator) {
  const button = settings.getByRole('button', { name: '搜索设置', exact: true });
  if (await button.isVisible()) await button.tap();
  return settings.getByRole('combobox', { name: '搜索设置' });
}

async function selectChatModel(page: Page, modelId: string, name?: RegExp) {
  await page.getByRole('button', { name: /当前 AI 模型/ }).tap();
  await page.getByRole('combobox', { name: '搜索模型…' }).fill(modelId);
  const option = page.getByRole('listbox').getByRole('option', { name });
  await option.scrollIntoViewIfNeeded();
  await option.tap();
  await expect(page.getByRole('listbox')).toBeHidden();
}

test('keeps the model picker width stable and starts each preview at its title', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 440 });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
  await page.goto('/');
  await page.getByRole('button', { name: /当前 AI 模型/ }).click();
  const search = page.getByRole('combobox', { name: '搜索模型…' });
  const details = page.getByTestId('model-picker-detail-hovercard');
  await expect(details.getByRole('heading', { name: 'Gemini 4 Hydrogen' })).toBeVisible();
  const panel = details.locator('..');
  const width = await panel.evaluate((el) => el.clientWidth);
  await details.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await details.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await search.press('ArrowDown');
  await expect(details.getByRole('heading', { name: 'Gemini 4 Carbon' })).toBeVisible();
  expect(await details.evaluate((el) => el.scrollTop)).toBe(0);

  await search.fill('no-such-model');
  await expect(details.getByRole('status')).toHaveText('没有匹配的模型');
  expect(await panel.evaluate((el) => el.clientWidth)).toBe(width);
  await expect(search).toBeFocused();
});

test('reveals a virtualized model before accepting a keyboard selection', async ({ page }) => {
  await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
  await page.evaluate(() => {
    const models = Array.from({ length: 100 }, (_, index) => ({
      id: `gemini-custom-${index}`,
      name: `Custom ${String(index).padStart(2, '0')}`,
    }));
    localStorage.setItem('custom_model_list_v1', JSON.stringify(models));
  });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: /当前 AI 模型/ });
  await trigger.click();
  const search = page.getByRole('combobox', { name: '搜索模型…' });
  await search.fill('Custom');
  const first = page.getByRole('option', { name: /Custom 00/ });
  await expect(first).toBeInViewport();
  await page
    .getByRole('listbox')
    .locator('[data-virtuoso-scroller]')
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await expect(page.getByRole('option', { name: /Custom 99/ })).toBeInViewport();
  await expect(first).toHaveCount(0);
  await expect(search).not.toHaveAttribute('aria-activedescendant');
  await search.press('Enter');
  await expect(first).toBeInViewport({ ratio: 0.99 });
  await expect(search).toHaveAttribute('aria-activedescendant', (await first.getAttribute('id'))!);
  await search.press('Enter');
  await expect(trigger).toContainText('Custom 00');
});

test.describe('phone layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('keeps table actions above the headers and gives wide columns their own scroll area', async ({ page }) => {
    await openTableChat(page);
    const table = page.getByRole('table');
    await expect(table).toBeVisible();

    const actions = page.locator('[data-table-actions="true"]');
    await expect(actions).toHaveCSS('opacity', '1');
    expect(await actions.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
      await table.evaluate((el) => el.getBoundingClientRect().top),
    );
    const scroller = table.locator('..');
    await expect.poll(() => scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
    await expect(scroller).toHaveClass(/fade-mask-x-r/);
    const firstColumn = table.getByRole('cell').first();
    const firstLeft = await leftEdge(firstColumn);
    await scroller.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(scroller).toHaveClass(/fade-mask-x-l/);
    expect(await leftEdge(firstColumn)).toBeCloseTo(firstLeft, 0);
    await expect(table.getByRole('cell').last()).toBeInViewport({ ratio: 0.99 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    const fullscreen = page.getByRole('button', { name: '全屏打开表格' });
    await fullscreen.tap();
    const dialog = page.getByRole('dialog', { name: '全屏打开表格' });
    await expect(dialog.getByRole('table')).toBeVisible();
    await dialog.getByTitle('退出全屏').tap();
    await expect(fullscreen).toBeFocused();
  });

  test('keeps the reply centered and the single formatting shortcut in the action row', async ({ page }) => {
    await openTableChat(page);
    const reply = page.locator('[data-message-role="model"] .message-content-container');
    const shell = page.locator('[data-composer-inputbar]');
    const editor = shell.getByRole('textbox');
    const format = shell.getByTestId('organize-info-chip');
    const send = shell.getByRole('button', { name: '发送消息', exact: true });
    await expect(reply.getByRole('table')).toBeVisible();
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(async () => {
          const box = (await reply.boundingBox())!;
          return Math.abs(box.x - (width - box.x - box.width));
        })
        .toBeLessThanOrEqual(1);
      await expect
        .poll(async () => {
          const [shortcut, button] = await Promise.all([format.boundingBox(), send.boundingBox()]);
          return Math.abs(shortcut!.y - button!.y);
        })
        .toBeLessThanOrEqual(2);
      const initialHeight = (await shell.boundingBox())!.height;
      await editor.fill('第一行\n第二行');
      await expect.poll(async () => (await shell.boundingBox())!.height).toBeGreaterThan(initialHeight);
      await editor.fill('');
      await expect.poll(async () => (await shell.boundingBox())!.height).toBe(initialHeight);
    }
  });

  test('keeps long reasoning levels and edit controls accessible with voice input enabled', async ({ page }) => {
    await seedAppState(page, {
      appSettings: { language: 'de', modelId: BASE_MODEL, showVoiceInputButton: true },
      session: {
        id: SESSION_ID,
        title: 'Leseliste',
        settings: { modelId: BASE_MODEL, thinkingLevel: 'XHIGH', thinkingLevelOverride: true },
        messages: [{ id: 'book', role: 'user', content: 'Welche Bücher empfiehlst du?' }],
      },
    });
    await page.goto(`/chat/${SESSION_ID}`);
    const actions = page.getByTestId('chat-input-actions-root');
    const level = actions.getByRole('button', { name: 'Denkaufwand · Extrem hoch' });
    await expect(actions.getByTestId('record-controls-group')).toBeVisible();
    for (const width of [320, 390, 430, 554]) {
      await page.setViewportSize({ width, height: 740 });
      await expect(level).toBeVisible();
      await expect.poll(() => actions.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(44);
      const label = level.locator('span');
      if (await label.isVisible()) {
        expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
    }

    await page.setViewportSize({ width: 320, height: 740 });
    await page.getByRole('button', { name: 'Weitere Nachrichtenaktionen' }).tap();
    await page.getByRole('menuitem', { name: 'Bearbeiten und neu generieren' }).tap();
    await expect(actions.getByRole('button', { name: 'Bearbeiten und neu generieren' })).toBeInViewport({ ratio: 1 });
    await expect.poll(() => actions.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(88);
    await actions.getByRole('button', { name: 'Bearbeitung abbrechen' }).tap();
    await expect(page.locator('[data-chat-input-textarea]')).toHaveValue('');
  });

  test('keeps a long landscape draft, layout shortcut and send button below the header', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await openTableChat(page);
    const editor = page.getByRole('textbox', { name: '聊天消息输入框' });
    const draft = Array.from({ length: 12 }, (_, i) => `阅读笔记 ${i + 1}`).join('\n');
    await editor.fill(draft);
    const header = page.locator('[data-chat-pane] > header');
    const bottom = await header.evaluate((el) => el.getBoundingClientRect().bottom);
    await expect.poll(async () => (await editor.boundingBox())!.y).toBeGreaterThan(bottom + 40);
    expect(await editor.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    const layout = page.getByTestId('chat-input-actions-root').getByTestId('organize-info-chip');
    await layout.tap();
    await expect(layout).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '发送消息', exact: true })).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(editor).toHaveValue(draft);
    await expect(page.getByTestId('organize-info-chip')).toHaveAttribute('aria-pressed', 'true');
  });

  test('shows image actions on attachment and keeps them reachable beside a long draft', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await openTableChat(page);
    const editor = page.getByRole('textbox', { name: '聊天消息输入框' });
    await editor.fill('整理图片内容。\n'.repeat(12));
    const nav = page.getByTestId('image-nav-chip');
    await expect(nav).toHaveCount(0);
    await page
      .locator('input[type=file][multiple]')
      .first()
      .setInputFiles({
        name: 'picture.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/uzcAAAAASUVORK5CYII=',
          'base64',
        ),
      });
    await expect(nav).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByTestId('suggestion-chip-ocr')).toBeVisible();
    const remove = page.getByRole('button', { name: '移除文件', exact: true });
    await expect(remove).toBeInViewport({ ratio: 0.99 });
    await remove.tap();
    await expect(nav).toHaveCount(0);
    await expect(page.getByTestId('suggestion-chip-ocr')).toHaveCount(0);
  });

  test('keeps upload and clear filters visible in a short empty library', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/library');
    const upload = page.getByRole('button', { name: '上传', exact: true });
    await expect(upload).toBeInViewport({ ratio: 0.99 });
    await page.getByRole('textbox').first().fill('笔记');
    const clear = page.getByRole('button', { name: '清除筛选', exact: true });
    await expect(clear).toBeInViewport({ ratio: 0.99 });
    await clear.tap();
    await expect(page.getByText('添加第一个文件')).toBeVisible();
  });

  test('presents Gemini key status and instructions outside the input on a 320px screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.addInitScript(() => {
      window.__AMC_RUNTIME_CONFIG__ = {
        serverManagedApi: true,
        useCustomApiConfig: true,
        useApiProxy: true,
        apiProxyUrl: '/api/gemini',
      };
    });
    await page.route(/\/api\/gemini\/v1beta\/models\/[^/]+:generateContent(?:\?|$)/, (route) =>
      route.fulfill({ json: { candidates: [{ content: { parts: [{ text: 'fixture' }], role: 'model' } }] } }),
    );
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '模型与连接' }).tap();
    const keySource = settings.locator('[data-settings-item="api-config"] > summary');
    await expect(keySource).toContainText('服务端全局密钥');
    const key = settings.getByRole('textbox', { name: 'Gemini API 密钥', exact: true });
    await expect(key).toBeHidden();
    await keySource.tap();
    const apiToggle = settings.getByRole('switch', { name: '使用自定义 API 设置' });
    const title = apiToggle.getByText('使用自定义 API 设置', { exact: true });
    await expect(apiToggle).toHaveAttribute('aria-checked', 'true');
    expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(
      (await keySource.boundingBox())!.y + (await keySource.boundingBox())!.height,
    );

    await expect(key).toHaveAccessibleDescription(/留空时使用服务端密钥/);
    await expect(settings.getByText('留空时使用服务端密钥。')).toBeVisible();
    await keySource.tap();
    await expect(key).toBeHidden();
    const testButton = settings.getByRole('button', { name: '测试连接' });
    await expect(testButton).toBeInViewport({ ratio: 0.99 });
    const bounds = (await testButton.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThan(320);
    expect(bounds.y + bounds.height).toBeLessThan(470);
    await testButton.tap();
    await expect(settings.getByRole('status')).toContainText('通过服务端全局密钥鉴权');

    const request = settings.getByText('代理与服务器访问', { exact: true });
    const password = settings.locator('#server-access-password-input');
    await expect(password).toBeHidden();
    await request.tap();
    await expect(password).toBeVisible();
  });

  test('keeps the provider list scrollable on a short landscape phone', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '模型与连接' }).tap();
    await settings.getByRole('button', { name: '添加服务商' }).tap();

    const list = settings.getByTestId('preset-item-deepseek').locator('../..');
    expect((await settings.boundingBox())!.height).toBe(320);
    expect((await list.boundingBox())!.height).toBeGreaterThan(160);
    await expect(settings.getByRole('button', { name: '添加自定义服务商' })).toBeInViewport({ ratio: 0.99 });
    const lastPreset = list.locator('[data-testid^="preset-item-"]').last();
    await lastPreset.scrollIntoViewIfNeeded();
    await expect(lastPreset).toBeInViewport({ ratio: 0.99 });
  });

  test('returns focus after cancelling a provider backup and opens usage directly on a narrow phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '数据与隐私' }).tap();

    const providers = settings.getByRole('button', { name: '导出API 服务商' });
    await providers.tap();
    await page.getByRole('menuitem', { name: /完整备份/ }).tap();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm.getByRole('button', { name: '取消' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(providers).toBeFocused();

    const actions = settings.locator('[data-settings-item="data-danger"] button');
    await expect(actions).toHaveCount(3);
    for (const button of await actions.all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await settings.getByRole('button', { name: '查看用量' }).tap();
    await expect(
      page.getByRole('dialog', { name: '系统日志' }).getByRole('heading', { name: 'API 用量' }),
    ).toBeVisible();
  });

  test('shows readable model names and their settings menu at 320 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '模型与连接' }).tap();
    const names = settings.locator('[data-model-row-name]');
    await expect(names).toHaveCount(0);
    const manage = settings.getByRole('button', { name: '管理模型' });
    await manage.tap();
    await expect(names.first()).toBeVisible();
    const layout = await names.evaluateAll((elements) =>
      elements.slice(0, 3).map((element) => ({
        name: element.textContent?.trim(),
        width: element.clientWidth,
        overflow: element.scrollWidth - element.clientWidth,
        ellipsis: window.getComputedStyle(element).textOverflow,
      })),
    );
    expect(new Set(layout.map((entry) => entry.name)).size).toBe(3);
    expect(layout.every((entry) => entry.width >= 155 && entry.overflow <= 1 && entry.ellipsis !== 'ellipsis')).toBe(
      true,
    );

    const actions = names.first().locator('../../..').getByRole('button', { name: '更多操作' });
    await actions.tap();
    await page.getByRole('menuitem', { name: '模型配置中心' }).tap();
    const configuration = page.getByRole('dialog', { name: '模型配置中心' });
    await expect(configuration.getByRole('tab', { name: '信息', exact: true })).toBeVisible();
    await expect(configuration.getByRole('tab', { name: '参数', exact: true })).toBeVisible();
    await configuration.getByRole('button', { name: '关闭' }).tap();
    await expect(configuration).toBeHidden();
    await expect(actions).toBeFocused();
    await expect(settings.getByRole('button', { name: '搜索设置', exact: true })).toBeVisible();
    const back = settings.getByRole('button', { name: '返回', exact: true });
    await back.tap();
    await expect(manage).toBeVisible();
    await back.tap();
    await expect(settings.getByRole('button', { name: '模型与连接' })).toBeVisible();
    await expect(settings.getByRole('combobox', { name: '搜索设置' })).toBeVisible();
  });

  test('jumps from modified settings to a folded input control on the chat page', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh', showInputTranslationButton: true } });
    await page.goto('/');
    const settings = await openSettings(page);
    const filter = settings.getByText('已修改', { exact: true });
    await expect(filter).toBeInViewport();
    await filter.tap();
    await expect(settings.getByRole('checkbox', { name: '仅显示已修改' })).toBeChecked();
    await settings.getByRole('combobox', { name: '搜索设置' }).fill('显示翻译按钮');
    const result = settings.locator('[data-modified-link="interface-show-translate"]');
    await expect(result).toContainText('对话与输入');
    await result.tap();

    const toggle = settings.getByRole('switch', { name: '显示翻译按钮' });
    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport({ ratio: 0.99 });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await settings.getByRole('button', { name: '返回', exact: true }).tap();
    await expect(settings.getByRole('combobox', { name: '搜索设置' })).toHaveValue('');
  });

  test('uses the on-screen order for compact settings search and restores focus after closing it', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '模型与连接' }).tap();
    const search = await openSettingsSearch(settings);
    await expect(search).toBeFocused();
    await search.fill('模型');
    const listbox = settings.locator('#settings-search-results');
    expect(await listbox.getByRole('option').count()).toBeGreaterThan(8);
    const second = listbox.getByRole('option').nth(1);
    await search.press('ArrowDown');
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect(search).toHaveAttribute('aria-activedescendant', (await second.getAttribute('id'))!);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(settings.getByRole('tablist')).toBeVisible();
    await expect(search).toBeFocused();
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await page.setViewportSize({ width: 320, height: 680 });
    await expect(settings.getByRole('tablist')).toBeHidden();
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(settings.getByRole('button', { name: '搜索设置', exact: true })).toBeFocused();
    await expect(settings.getByRole('button', { name: '管理模型' })).toBeVisible();
  });

  test('keeps desktop settings search editable when narrowing the window and clearing a query', async ({ page }) => {
    const wide = { width: 768, height: 800 };
    const narrow = { width: 767, height: 800 };
    await page.setViewportSize(wide);
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('tab', { name: '模型与连接' }).tap();
    const search = settings.getByRole('combobox', { name: '搜索设置' });
    await page.keyboard.press('/');
    await expect(search).toBeFocused();
    await page.setViewportSize(narrow);
    await expect(settings.getByRole('tablist')).toBeHidden();
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(settings.getByRole('button', { name: '搜索设置', exact: true })).toBeFocused();

    await page.setViewportSize(wide);
    await expect(search).toBeFocused();
    await search.fill('模型');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.setViewportSize(narrow);
    await expect(settings.getByRole('tablist')).toBeHidden();
    await expect(search).toBeFocused();
    await page.keyboard.press('Backspace');
    await expect(search).toHaveValue('模');
    await page.keyboard.press('Backspace');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await page.keyboard.insertText('模型');
    await page.keyboard.press('Tab');
    const clear = settings.getByRole('button', { name: '清除搜索', exact: true });
    await expect(clear).toBeFocused();
    await page.setViewportSize(wide);
    await expect(settings.getByRole('tablist')).toBeVisible();
    await expect(clear).toBeFocused();
    await page.setViewportSize(narrow);
    await expect(settings.getByRole('tablist')).toBeHidden();
    await expect(clear).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
  });

  test('keeps focus on the matching settings control across the tablet breakpoint', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '对话与输入' }).tap();
    const back = settings.getByRole('button', { name: '返回', exact: true });
    const tabs = settings.getByRole('tablist');
    await expect(back).toBeFocused();
    await back.focus();
    await page.setViewportSize({ width: 768, height: 800 });
    await expect(tabs.getByRole('tab', { name: '对话与输入', selected: true })).toBeFocused();
    await page.setViewportSize({ width: 767, height: 800 });
    await expect(back).toBeFocused();

    const close = settings.getByRole('button', { name: '关闭', exact: true });
    await close.focus();
    await page.setViewportSize({ width: 768, height: 800 });
    await expect(tabs).toBeVisible();
    await expect(close).toBeFocused();
    await page.setViewportSize({ width: 767, height: 800 });
    await expect(tabs).toBeHidden();
    await expect(close).toBeFocused();

    await page.keyboard.press('/');
    const search = settings.getByRole('combobox', { name: '搜索设置' });
    await expect(search).toBeFocused();
    await search.fill('系统提示');
    await page.keyboard.press('Enter');
    const prompt = settings.getByRole('textbox', { name: '默认系统提示编辑器' });
    await expect(prompt).toBeFocused();
    await page.setViewportSize({ width: 768, height: 800 });
    await expect(tabs).toBeVisible();
    await expect(prompt).toBeFocused();
  });

  test('keeps shortcut names and switches readable on a phone and a tablet', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '工具与快捷键' }).tap();
    await settings.getByRole('button', { name: '快捷键', exact: true }).tap();
    const row = settings.locator('[data-settings-item^="shortcut-"]').filter({
      has: page.getByText('开始新对话', { exact: true }),
    });
    const name = row.getByText('开始新对话', { exact: true });
    const switchButton = row.locator('button[role=switch]');

    for (const viewport of [
      { width: 320, height: 680 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(name).toBeVisible();
      expect(await name.evaluate((element) => element.clientWidth)).toBeGreaterThan(60);
      const switchBounds = (await switchButton.boundingBox())!;
      expect(switchBounds.x + switchBounds.width).toBeLessThan(viewport.width);
    }
    await switchButton.tap();
    await expect(row.getByRole('switch', { name: '开始新对话' })).toHaveAttribute('aria-checked', 'false');
  });

  test('keeps slash commands and the global command list inside a short landscape viewport', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');

    const input = page.getByRole('textbox', { name: '聊天消息输入框' });
    await input.fill('/');
    const menu = page.locator('[data-slash-command-frame]');
    await expect(menu).toBeVisible();
    const header = (await page.locator('[data-chat-pane] > header').boundingBox())!;
    expect((await menu.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    await menu.getByRole('option', { name: /\/model/ }).tap();
    await expect(menu.getByRole('option', { name: /Hydrogen/ }).first()).toBeVisible();

    await input.fill('');
    await input.blur();
    await page.keyboard.press('ControlOrMeta+Shift+p');
    const dialog = page.getByRole('dialog').filter({ has: page.locator('[cmdk-input]') });
    await expect(dialog).toBeVisible();
    const bounds = (await dialog.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(12);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(378);
  });

  test('keeps command help searchable and dismissible on 320px phones and in landscape', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');
    const composer = page.getByRole('textbox', { name: '聊天消息输入框' });
    const help = page.getByRole('dialog', { name: '命令帮助' });

    for (const viewport of [
      { width: 320, height: 680 },
      { width: 667, height: 320 },
    ]) {
      await page.setViewportSize(viewport);
      await composer.fill('/help');
      await page
        .locator('[data-slash-command-frame]')
        .getByRole('option', { name: /\/help/ })
        .tap();
      await expect(help).toBeInViewport({ ratio: 0.99 });
      const search = help.getByRole('searchbox');
      const close = help.getByRole('button', { name: '关闭帮助模态框' });
      await expect(search).toBeFocused();
      await expect(search).toBeInViewport({ ratio: 0.99 });
      await expect(close).toBeInViewport({ ratio: 0.99 });
      await search.fill(' /edit ');
      await expect(help.getByRole('button', { name: /\/edit/ })).toBeInViewport({ ratio: 0.99 });
      await expect(help.getByRole('button', { name: /\/help/ })).toHaveCount(0);
      if (viewport.width === 320) {
        await close.tap();
      } else {
        await search.press('Escape');
      }
      await expect(help).toBeHidden();
      await expect(composer).toBeFocused();
    }
  });

  test('keeps cloud file details and actions reachable, with a distinct empty search state', async ({ page }) => {
    await page.addInitScript(() => {
      window.__AMC_RUNTIME_CONFIG__ = {
        serverManagedApi: true,
        useCustomApiConfig: true,
        useApiProxy: true,
        apiProxyUrl: '/api/gemini',
      };
    });
    const fileNames = ['北线', '南线'].map((route) => '周末出行资料与公共交通换乘说明（' + route + '）.pdf');
    const mockFiles = fileNames.map((displayName, index) => ({
      displayName,
      name: 'files/cloud-layout-' + index,
      mimeType: 'application/pdf',
      sizeBytes: '24000',
      state: 'ACTIVE',
      expirationTime: new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString(),
      uri: 'https://generativelanguage.googleapis.com/v1beta/files/cloud-layout-' + index,
    }));
    let hasFiles = true;
    await page.route('**://generativelanguage.googleapis.com/**', (route) => route.abort());
    await page.route(
      (url) => /\/v1beta\/files\/?$/.test(url.pathname),
      (route) => route.fulfill({ json: { files: hasFiles ? mockFiles : [] } }),
    );
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '通过文件 ID 添加' }).tap();

    const cloud = page.getByRole('dialog', { name: 'Gemini 云端文件' });
    const table = cloud.getByRole('table');
    const row = table.getByRole('row').nth(1);
    const checkbox = row.getByRole('checkbox', { name: fileNames[0] });
    const search = cloud.getByRole('textbox', { name: '搜索' });
    for (const viewport of [
      { width: 320, height: 680 },
      { width: 667, height: 320 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(cloud.getByRole('heading')).toBeInViewport({ ratio: 0.99 });
      await expect(cloud.getByRole('button', { name: '添加到对话（0）' })).toBeInViewport({ ratio: 0.99 });
      await row.scrollIntoViewIfNeeded();
      await expect(row.locator('bdi').first()).toHaveText('（北线）.pdf');
      await expect(row.locator('bdi').first()).toBeInViewport({ ratio: 0.99 });
      await expect(
        row
          .locator('td')
          .nth(1)
          .getByText(/剩余 .* 小时/),
      ).toBeInViewport();
      await expect(
        row
          .locator('td')
          .nth(1)
          .getByText(/23.* KB/),
      ).toBeInViewport();
      await checkbox.tap();
      await expect(checkbox).toBeChecked();
      await expect(cloud.getByRole('button', { name: '添加到对话（1）' })).toBeInViewport({ ratio: 0.99 });

      await row.getByRole('button', { name: '删除', exact: true }).tap();
      const confirmation = page.getByRole('alertdialog');
      await confirmation.getByRole('button', { name: '取消', exact: true }).tap();
      await expect(confirmation).toBeHidden();
      await checkbox.tap();
      await expect(checkbox).not.toBeChecked();
    }

    await search.fill('没有匹配的文件名');
    await expect(cloud.getByRole('status')).toHaveText('没有符合搜索或筛选条件的云端文件。');
    await search.fill('  北线  ');
    await expect(table.getByRole('row')).toHaveCount(2);
    await search.clear();
    await expect(table.getByRole('row')).toHaveCount(3);
    await cloud.getByRole('button', { name: '视频', exact: true }).tap();
    await expect(cloud.getByRole('status')).toHaveText('没有符合搜索或筛选条件的云端文件。');
    await cloud.getByRole('button', { name: '全部', exact: true }).tap();
    await expect(table.getByRole('row')).toHaveCount(3);

    hasFiles = false;
    await cloud.getByRole('button', { name: '刷新' }).tap();
    await expect(cloud.getByRole('status')).toHaveText('当前 API Key 下未找到任何已上传的云端文件。');

    hasFiles = true;
    await cloud.getByRole('button', { name: '刷新' }).tap();
    await checkbox.tap();
    await cloud.getByRole('button', { name: '添加到对话（1）' }).tap();
    await expect(cloud).toBeHidden();
    const composer = page.locator('[data-composer-inputbar]');
    await expect(composer.getByTitle(fileNames[0], { exact: true })).toBeVisible();
  });

  test('scrolls wide Markdown formulas inside the formula without shifting chat messages', async ({ page }) => {
    const equation = String.raw`\widehat{\beta} = (X^{\mathsf T}X+\lambda I)^{-1} X^{\mathsf T}y, \qquad \mathrm{Var}(\widehat{\beta}) = \sigma^2(X^{\mathsf T}X + \lambda I)^{-1}X^{\mathsf T}X(X^{\mathsf T}X + \lambda I)^{-1}`;
    await seedAppState(page, {
      appSettings: { language: 'zh', modelId: BASE_MODEL, themeId: 'onyx' },
      session: {
        id: SESSION_ID,
        title: '矩阵公式',
        settings: { modelId: BASE_MODEL },
        messages: [
          {
            id: 'wide-formula',
            role: 'model',
            content: ['## 回归系数与方差', '', '$$', equation, '$$', '', '这里用 λ 表示正则化强度。'].join('\n'),
          },
        ],
      },
    });
    await page.goto(`/chat/${SESSION_ID}`);
    const display = page.locator('.markdown-body .katex-display');
    const heading = page.getByRole('heading', { name: '回归系数与方差' });
    const messages = page.locator('.chat-message-list-scroller');
    await expect(display).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(display).toHaveCSS('overflow-x', 'auto');
    await expect
      .poll(() => display.evaluate((element) => element.scrollWidth - element.clientWidth))
      .toBeGreaterThan(0);
    const headingLeft = await leftEdge(heading);
    await display.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    await expect.poll(() => display.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    expect(await messages.evaluate((element) => element.scrollWidth)).toBe(390);
    expect(await leftEdge(heading)).toBe(headingLeft);
  });

  test('keeps the Live Translate search and TTS voice list usable in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');

    await selectChatModel(page, 'gemini-4-live-translate');
    const editor = page.getByRole('textbox', { name: '聊天消息输入框' });
    await editor.fill('周末出行参考文案。\n'.repeat(12));
    const languageTrigger = page.getByRole('button', { name: '英语', exact: true });
    await languageTrigger.tap();
    const languageMenu = page.getByRole('dialog', { name: '目标语言' });
    const search = languageMenu.getByRole('searchbox', { name: '搜索' });
    await expect(languageMenu).toBeInViewport({ ratio: 0.99 });
    await expect(search).toBeFocused();
    await search.fill('法语');
    await expect(languageMenu.getByRole('button', { name: /法语.*fr/ })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(languageMenu).toBeHidden();
    await languageTrigger.tap();
    await expect(search).toHaveValue('');
    await search.fill('fr');
    await languageMenu.getByRole('button', { name: /法语.*fr/ }).tap();
    await expect(page.getByRole('button', { name: '法语', exact: true })).toBeVisible();

    await editor.fill('');
    await selectChatModel(page, 'gemini-3.8-flash-tts');
    const voice = page.getByRole('combobox', { name: '语音音色' });
    await voice.tap();
    const voices = page.getByRole('listbox');
    // Radix 首帧按内容上限定位、次帧按可用高度修正；以几何轮询确认整体可见，
    // 避免 toBeInViewport 对单行 listbox 的旧定位缓存误判（历史上元素已完全在视口内仍报 0.68）。
    await expect
      .poll(async () =>
        voices.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const vw = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
          const vh = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
          return (vw * vh) / (r.width * r.height);
        }),
      )
      .toBeGreaterThan(0.99);
    await voices.locator('[data-radix-select-viewport]').evaluate((viewport) => {
      viewport.scrollTop = viewport.scrollHeight;
    });
    const lastVoice = voices.getByRole('option', { name: /Sulafat/ });
    await expect(lastVoice).toBeInViewport({ ratio: 0.99 });
    await lastVoice.tap();
    await expect(voice).toContainText('Sulafat');
  });

  test('keeps Decision templates and Send reachable after inserting a draft in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openTableChat(page);
    await selectChatModel(page, 'gemini-decision-1');

    const templates = page.getByRole('combobox', { name: '决策模板' });
    await templates.selectOption({ label: '选项分类' });
    const editor = page.getByRole('textbox', { name: '聊天消息输入框' });
    await expect(editor).toHaveValue(/```json[\s\S]*Blue[\s\S]*Red/);
    await expect(templates).toBeInViewport({ ratio: 0.99 });
    await templates.tap({ trial: true });
    await editor.evaluate((textarea) => {
      textarea.scrollTop = textarea.scrollHeight;
    });
    expect(await editor.evaluate((textarea) => textarea.scrollTop)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: '发送消息', exact: true })).toBeInViewport({ ratio: 0.99 });
  });

  test('opens the only provider page result and gives tablet provider details the full pane', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await (await openSettingsSearch(settings)).fill('模型');
    const providerResult = settings.getByRole('option').filter({ hasText: /配置 OpenAI、Anthropic、DeepSeek/ });
    await expect(providerResult).toHaveCount(1);
    await providerResult.tap();
    const providers = settings.locator('[data-settings-item="providers-root"]');
    const addProvider = providers.getByRole('button', { name: '添加自定义服务商' });
    await expect(addProvider).toBeVisible();
    await providers.getByTestId('preset-item-deepseek').tap();

    const back = providers.getByRole('button', { name: '返回连接列表' });
    const heading = providers.getByRole('heading', { name: 'DeepSeek' });
    const apiAddress = providers.getByRole('textbox', { name: 'API 地址' });
    await expect(heading).toBeInViewport({ ratio: 0.99 });
    await expect(providers.getByText('未配置的预设')).toBeVisible();
    await expect(apiAddress).toBeHidden();
    await providers.getByRole('button', { name: '使用此预设' }).tap();
    await expect(heading).toBeFocused();
    await expect(apiAddress).toHaveValue(/https:\/\/api\.deepseek\.com/);
    await expect(providers.getByRole('button', { name: '测试连通性' })).toBeInViewport({ ratio: 0.99 });
    await providers.getByRole('button', { name: '显示密钥' }).tap();
    await expect(providers.getByRole('textbox', { name: 'API 密钥' })).toBeInViewport({ ratio: 0.99 });

    await page.setViewportSize({ width: 320, height: 680 });
    const syncModels = providers.getByRole('button', { name: '拉取模型' });
    await syncModels.scrollIntoViewIfNeeded();
    await expect(syncModels).toBeInViewport({ ratio: 0.99 });
    await expect(syncModels).toHaveCSS('white-space', 'nowrap');
    await back.tap();
    await expect(addProvider).toBeVisible();
    await expect(heading).toBeHidden();

    await (await openSettingsSearch(settings)).fill('模型目录');
    await settings.getByRole('option', { name: /Google 原生模型/ }).tap();
    await expect(settings.locator('[data-settings-item="gemini-models"]')).toBeVisible();

    await (await openSettingsSearch(settings)).fill('模型目录');
    await settings.getByRole('option', { name: /第三方模型/ }).tap();
    await expect(syncModels).toBeVisible();
    await expect(back).toBeVisible();

    await (await openSettingsSearch(settings)).fill('添加服务商');
    await settings.getByRole('option', { name: /添加服务商/ }).tap();
    await expect(addProvider).toBeInViewport({ ratio: 0.99 });

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(addProvider).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(back).toBeHidden();
  });

  test('shows theme and language before the preview at 320 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '外观与通知' }).tap();

    const theme = settings.locator('[data-settings-item="interface-theme"]');
    const language = settings.locator('[data-settings-item="interface-language"]');
    const preview = settings.locator('[data-settings-item="interface-live-preview"]');
    await expect(theme).toBeInViewport({ ratio: 0.99 });
    const lightTheme = theme.getByRole('radio', { name: '浅色' });
    await lightTheme.tap();
    await lightTheme.press('ArrowRight');
    await expect(theme.getByRole('radio', { name: '羊皮纸' })).toBeChecked();
    await lightTheme.tap();
    await expect(lightTheme).toBeChecked();
    await expect(language).toBeInViewport({ ratio: 0.99 });
    expect((await language.boundingBox())!.y).toBeLessThan((await preview.boundingBox())!.y);
    const font = settings.locator('[data-settings-item="interface-reading-font"]');
    await expect(font).toBeInViewport({ ratio: 0.99 });
    expect((await font.boundingBox())!.y).toBeLessThan((await preview.boundingBox())!.y);
    const help = font.getByRole('button', { name: '阅读字体说明' });
    await help.tap();
    await expect(page.getByRole('tooltip')).toContainText('聊天消息正文');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toBeHidden();
    await expect(settings).toBeVisible();
    await font.getByRole('radio', { name: '无衬线' }).press('ArrowRight');
    await expect(font.getByRole('radio', { name: '衬线', exact: true })).toBeChecked();
    const fullPreview = settings.getByRole('button', { name: '完整预览' });
    await expect(fullPreview).toHaveAttribute('aria-expanded', 'false');
    await fullPreview.tap();
    await expect(fullPreview).toHaveAttribute('aria-expanded', 'true');
    await expect(settings.getByRole('button', { name: '代码与对话' })).toBeVisible();
  });

  test('retries a failed settings write and keeps the changed value after reload', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await seedAppState(page, { appSettings: { language: 'zh', baseFontSize: 16 } });
    await page.goto('/');
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: '外观与通知' }).tap();
    const size = settings.getByRole('slider', { name: '阅读字号' });
    await expect(size).toHaveAttribute('aria-valuenow', '16');
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (value, key) {
        if (key === 'appSettings') {
          IDBObjectStore.prototype.put = put;
          throw new DOMException('Storage full', 'QuotaExceededError');
        }
        return put.apply(this, key === undefined ? [value] : [value, key]);
      };
    });
    await size.press('ArrowRight');
    await expect(settings.getByRole('alert')).toHaveText('保存失败');
    await expect(size).toHaveAttribute('aria-valuenow', '17');
    const retry = settings.getByRole('button', { name: '重试保存' });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await retry.tap();
    await expect(settings.locator('[data-settings-autosave-status]')).toHaveText('已保存');
    await page.reload();
    await openSettings(page);
    await expect(size).toHaveAttribute('aria-valuenow', '17');
    await expect(settings.locator('[data-settings-autosave-status]')).toHaveAttribute(
      'data-settings-autosave-status',
      'idle',
    );
  });

  test('keeps the multimodal search index action visible without scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '多模态语义搜索' }).tap();

    const search = page.getByRole('dialog', { name: '以文搜图' });
    const heading = search.getByRole('heading', { name: '以文搜图' });
    const updateIndex = search.getByRole('button', { name: '更新向量索引' });
    for (const viewport of [
      { width: 844, height: 390 },
      { width: 320, height: 680 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(heading).toBeInViewport({ ratio: 0.99 });
      await expect(search.getByText('自动索引', { exact: true })).toBeInViewport({ ratio: 0.99 });
      await expect(updateIndex).toBeInViewport({ ratio: 0.99 });
      expect(await leftEdge(heading)).toBeLessThan(await leftEdge(updateIndex));
      await updateIndex.tap({ trial: true });
    }
    await search.getByRole('button', { name: '关闭' }).tap();
    await expect(search).toBeHidden();
  });

  test('keeps media results selectable on touch screens and starts a fresh search after reopening', async ({
    page,
  }) => {
    const filenames = ['北线', '南线'].map((route) => '周末出行计划与集合路线及公共交通换乘说明（' + route + '）.md');
    const embedding = Array<number>(768).fill(1);
    await page.setViewportSize({ width: 768, height: 1024 });
    await seedAppState(page, { appSettings: { language: 'zh', embeddingApiKey: 'browser-fixture' } });
    await page.evaluate(
      ({ database, storeName, filenames, embedding }) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open(database);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const transaction = db.transaction(storeName, 'readwrite');
            for (const name of filenames) {
              transaction.objectStore(storeName).put({
                id: name,
                name,
                type: 'text/markdown',
                isStandalone: true,
                category: 'text',
                embedding,
                updatedAt: Date.now(),
              });
            }
            transaction.oncomplete = () => {
              db.close();
              resolve();
            };
            transaction.onerror = () => {
              db.close();
              reject(transaction.error);
            };
          };
        }),
      { database: DB_NAME, storeName: EMBEDDINGS_STORE, filenames, embedding },
    );
    await page.route('**://generativelanguage.googleapis.com/**', (route) => route.abort());
    let failSearch = false;
    await page.route(
      (url) => decodeURIComponent(url.pathname).toLowerCase().includes('embedcontent'),
      (route) =>
        route.fulfill(
          failSearch
            ? { status: 400, json: { error: { code: 400, message: 'API key not valid.', status: 'INVALID_ARGUMENT' } } }
            : { json: { embeddings: [{ values: embedding }] } },
        ),
    );
    await page.goto('/');
    const openSearch = async () => {
      await page.getByRole('button', { name: '附加文件菜单' }).tap();
      await page.getByRole('menuitem', { name: '多模态语义搜索' }).tap();
    };
    await openSearch();

    const dialog = page.getByRole('dialog', { name: '以文搜图' });
    const query = dialog.getByPlaceholder(/输入自然语言描述/);
    await query.fill('周末出行');
    await query.press('Enter');
    const heading = dialog.getByRole('heading', { name: filenames[0] });
    await expect(heading.locator('bdi')).toHaveText('（北线）.md');
    await expect(heading.locator('bdi')).toBeInViewport();
    const checkbox = dialog.getByRole('button', { name: '选择 ' + filenames[0] });
    await expect(dialog.getByRole('button', { name: '插入到对话', exact: true })).toHaveCount(filenames.length);
    await expect(checkbox).toHaveCSS('opacity', '1');
    await checkbox.tap();
    await expect(checkbox).toHaveAttribute('aria-pressed', 'true');

    await page.setViewportSize({ width: 320, height: 680 });
    const selectAll = dialog.getByRole('button', { name: '全选', exact: true });
    await expect(selectAll).toHaveCSS('white-space', 'nowrap');
    await expect(dialog.getByRole('button', { name: '取消', exact: true })).toHaveCSS('white-space', 'nowrap');
    await selectAll.tap();
    await expect(dialog.getByRole('button', { name: '插入到对话（2）' })).toBeInViewport({ ratio: 0.99 });

    await dialog.getByRole('button', { name: '关闭' }).tap();
    await openSearch();
    await expect(query).toHaveValue('');
    await expect(dialog.locator('h4')).toHaveCount(0);
    failSearch = true;
    await query.fill('周末出行');
    await query.press('Enter');
    await expect(dialog.getByRole('alert')).toContainText('请在设置中检查 Gemini API 密钥');
    await expect(dialog.getByText(/未找到相关素材|INVALID_ARGUMENT/)).toHaveCount(0);
  });

  test('groups the chat picker models and finds an exact model ID from the keyboard', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /当前 AI 模型/ });
    await trigger.tap();
    const list = page.getByRole('listbox');
    await expect(list.getByRole('option').nth(6)).toBeInViewport({ ratio: 0.99 });
    for (const group of ['对话与研究', '图像生成', '语音', '音乐生成', '视频生成', '机器人']) {
      await expect(list.getByRole('group', { name: group, exact: true })).toHaveCount(1);
    }
    const lyria = list.getByRole('option', { name: /Lyria 3 Clip/ });
    await expect(lyria.locator('[data-model-brand-icon="lyria"]')).toHaveCount(1);
    await expect(lyria).not.toContainText('lyria-3-clip-preview');

    const search = page.getByRole('combobox', { name: '搜索模型…' });
    await expect(search).not.toBeFocused();
    await trigger.press('Escape');
    await trigger.press('Enter');
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(search).toBeFocused();
    await page.keyboard.type('Lyria');
    await page.keyboard.press('Escape');
    await trigger.press('Enter');
    expect(await search.inputValue()).toBe('');
    await page.keyboard.type('lyria-3-clip-preview');
    await expect(page.getByRole('textbox', { name: '聊天消息输入框' })).toHaveValue('');
    await expect(list.getByRole('option')).toHaveCount(1);
    await search.press('ArrowDown');
    await expect(search).toHaveAttribute('aria-activedescendant', (await lyria.getAttribute('id'))!);
    await search.press('Enter');
    await expect(trigger).toContainText('Lyria 3 Clip');
    await expect(list).toBeHidden();

    await trigger.tap();
    await expect(lyria).toBeInViewport({ ratio: 0.99 });
    await search.fill('no-such-model');
    await expect(list.getByRole('option')).toHaveCount(0);
    await page.getByRole('button', { name: '清除搜索', exact: true }).tap();
    await expect(search).toBeFocused();
    await expect(lyria).toBeInViewport({ ratio: 0.99 });
    await expect(search).toHaveAttribute('aria-activedescendant', (await lyria.getAttribute('id'))!);
  });

  test('loads preset scenarios on demand and retries a failed IndexedDB read', async ({ page }) => {
    type ScenarioWindow = typeof window & { scenarioReadCount: number };
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.addInitScript((storeName) => {
      Object.defineProperty(window, 'documentPictureInPicture', { value: {} });
      const state = window as ScenarioWindow;
      state.scenarioReadCount = 0;
      const getAll = IDBObjectStore.prototype.getAll;
      IDBObjectStore.prototype.getAll = function (...args) {
        if (this.name === storeName) {
          state.scenarioReadCount += 1;
          if (state.scenarioReadCount === 1) throw new DOMException('Scenario read failed', 'UnknownError');
        }
        return getAll.apply(this, args);
      };
    }, SCENARIOS_STORE);
    const readCount = () => page.evaluate(() => (window as ScenarioWindow).scenarioReadCount);
    await page.goto('/');
    await page.getByRole('button', { name: '更多聊天操作' }).tap();
    const open = page.getByRole('menuitem', { name: '预设场景' });
    await expect(open).toBeVisible();
    expect(await readCount()).toBe(0);

    await open.tap();
    const error = page.getByRole('dialog', { name: '场景加载失败' });
    await expect(error.getByRole('heading', { name: '场景加载失败' })).toBeVisible();
    expect(await readCount()).toBe(1);
    await error.getByRole('button', { name: '重试', exact: true }).tap();

    const dialog = page.getByRole('dialog', { name: '预设场景' });
    await expect(dialog.getByRole('button', { name: /分步推理.*将此场景加载到聊天/ })).toBeVisible();
    await expect(error).toBeHidden();
    expect(await readCount()).toBe(2);
  });

  test('shows built-in scenario descriptions without repeated metadata', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'documentPictureInPicture');
    });
    await page.goto('/');
    const scenarios = page.getByRole('button', { name: '预设场景' });
    await expect(scenarios).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: '更多聊天操作' })).toBeHidden();
    await scenarios.tap();

    const dialog = page.getByRole('dialog', { name: '预设场景' });
    const scenario = dialog.getByRole('button', { name: /分步推理.*将此场景加载到聊天/ });
    await expect(scenario).toHaveAccessibleDescription('梳理条件和限制，逐步制定解决方案。');
    await expect(dialog.getByText('0 条消息', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('系统提示', { exact: true })).toHaveCount(0);
    const search = dialog.getByRole('searchbox');
    for (const query of ['分步推理', ' Reasoner ', '制定解决方案']) {
      await search.fill(query);
      await expect(scenario).toBeVisible();
    }
    await dialog.getByRole('button', { name: '场景操作' }).tap();
    await page.getByRole('menuitem', { name: '查看场景' }).tap();
    const prompt = page.getByRole('dialog', { name: '分步推理' }).getByRole('textbox', { name: '系统提示' });
    await expect(prompt).toBeInViewport();
    await expect(prompt).toHaveAttribute('readonly', '');
  });

  test('adds a scenario message and saves it without scrolling the editor in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    await page.getByRole('button', { name: '预设场景' }).tap();
    await page.getByRole('dialog', { name: '预设场景' }).getByRole('button', { name: '新建', exact: true }).tap();

    const editor = page.getByRole('dialog', { name: '创建新场景' });
    const message = editor.getByPlaceholder('输入消息内容…');
    const add = editor.getByRole('button', { name: '添加', exact: true });
    const save = editor.getByRole('button', { name: '保存场景', exact: true });
    await page.setViewportSize({ width: 667, height: 320 });
    await expect(message).toBeInViewport({ ratio: 0.99 });
    await expect(add).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(message).toBeInViewport({ ratio: 0.99 });
    await expect(add).toBeInViewport({ ratio: 0.99 });
    await editor.getByRole('textbox', { name: '场景标题' }).fill('出行核对');
    await message.fill('确认集合地点和时间。');
    await add.tap();
    await expect(editor.getByText('确认集合地点和时间。', { exact: true })).toBeInViewport();
    await expect(save).toBeInViewport({ ratio: 0.99 });
    await save.tap();
    const scenarios = page.getByRole('dialog', { name: '预设场景' });
    await scenarios.getByRole('button', { name: '我的场景' }).tap();
    await expect(scenarios.getByText('出行核对', { exact: true })).toBeVisible();
  });

  test('keeps transcription settings and their save action reachable at a 320px viewport height', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    await selectChatModel(page, 'gemini-transcribe-1', /Transcribe 1$/i);
    const settingsButton = page.getByTestId('transcribe-settings-button');
    await settingsButton.tap();

    const modal = page.getByRole('dialog', { name: '转录设置' });
    const vocabulary = modal.getByRole('textbox', { name: '自定义专有名词词汇表' });
    const save = modal.getByRole('button', { name: '保存', exact: true });
    await expect(modal).toBeInViewport({ ratio: 0.99 });
    await expect(modal.getByRole('heading', { name: '转录设置' })).toBeInViewport({ ratio: 0.99 });
    await expect(save).toBeInViewport({ ratio: 0.99 });

    const language = modal.getByRole('combobox', { name: '主语言' });
    await language.tap();
    await page.getByRole('option', { name: '中文（普通话）' }).tap();
    await vocabulary.fill('车站东口');
    await save.tap();
    await expect(modal).toBeHidden();
    await settingsButton.tap();
    await expect(vocabulary).toHaveValue('车站东口');
    await expect(language).toContainText('中文（普通话）');
  });

  test('searches calculator models in landscape and explains what to enter before calculating', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');
    await page.getByRole('button', { name: '工具', exact: true }).tap();
    await page.getByRole('menuitem', { name: /Token/ }).tap();

    const calculator = page.getByRole('dialog', { name: 'Token 计算器' });
    const calculate = calculator.getByRole('button', { name: '计算', exact: true });
    await expect(calculate).toBeDisabled();
    await expect(calculator.getByText('输入文本或添加文件后即可计算。')).toBeVisible();
    const model = calculator.getByRole('button', { name: /选择模型.*Hydrogen/ });
    await model.tap();

    const list = calculator.getByRole('listbox');
    const search = calculator.getByRole('combobox', { name: '搜索模型…' });
    await expect(search).toBeInViewport({ ratio: 0.99 });
    await expect(search).not.toBeFocused();
    await expect(list.getByRole('option').nth(1)).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Escape');
    await model.click();
    await expect(search).toBeFocused();
    await page.keyboard.type('gemini-4-carbon');
    await expect(list.getByRole('option')).toHaveCount(1);
    await search.press('ArrowDown');
    await search.press('Enter');
    await expect(calculator.getByRole('button', { name: /选择模型.*Carbon/ })).toBeVisible();
    await expect(list).toBeHidden();
    await calculator.getByPlaceholder(/在此粘贴文本/).fill('计算这段文本。');
    await expect(calculate).toBeEnabled();
  });

  test('clears the temporary highlight after jumping to a settings search result', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    const settings = await openSettings(page);
    await (await openSettingsSearch(settings)).fill('最大输出 Token');
    await settings
      .getByRole('option', { name: /最大输出 Token/ })
      .first()
      .tap();

    const target = settings.locator('[data-settings-item="models-max-output-tokens"]');
    await expect(target).toBeInViewport({ ratio: 0.99 });
    await expect(target).toHaveClass(/\bring-2\b/);
    await expect(target).not.toHaveClass(/\bring-2\b/, { timeout: 4_000 });
  });
});

test('keeps a tablet chat at full width when opening and closing the history drawer', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, { appSettings: { language: 'zh' } });
  await page.goto('/');

  const header = page.locator('header');
  const open = header.getByRole('button', { name: '打开历史记录侧边栏' });
  const sidebar = page.getByRole('complementary', { name: '历史记录', exact: true });
  const settings = sidebar.getByRole('button', { name: '设置', exact: true });
  await expect(open).toBeVisible();
  await expect(settings).toBeHidden();
  expect((await header.boundingBox())!.width).toBe(768);

  await open.click();
  await expect(settings).toBeVisible();
  expect((await header.boundingBox())!.width).toBe(768);
  await sidebar.getByRole('button', { name: '关闭历史记录侧边栏' }).click();
  await expect(open).toBeVisible();
  await expect(settings).toBeHidden();

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(open).toBeHidden();
  await expect(sidebar.getByRole('button', { name: '关闭历史记录侧边栏' })).toBeVisible();
  await expect.poll(async () => (await header.boundingBox())!.width).toBeLessThan(1024);
});

test('keeps keyboard focus in the history drawer and restores it on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, { appSettings: { language: 'zh' } });
  await page.goto('/');

  const opener = page.locator('header').getByRole('button', { name: '打开历史记录侧边栏' });
  await opener.press('Enter');
  const drawer = page.getByRole('dialog', { name: '历史记录' });
  const close = drawer.getByRole('button', { name: '关闭历史记录侧边栏' });
  const settings = drawer.getByRole('button', { name: '设置', exact: true });
  await expect(close).toBeFocused();
  await expect(page.getByRole('textbox', { name: '聊天消息输入框' })).toHaveCount(0);

  await settings.focus();
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(settings).toBeFocused();

  const viewOptions = drawer.getByRole('button', { name: '历史记录选项', exact: true });
  await viewOptions.press('Enter');
  await expect(drawer.getByRole('menuitemradio', { name: '按分组' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(viewOptions).toBeFocused();
  await expect(drawer).toBeVisible();

  await settings.press('Enter');
  const settingsModal = page.getByRole('dialog', { name: '设置' });
  await expect(settingsModal).toBeVisible();
  await page.keyboard.press('Tab');
  await expect.poll(() => settingsModal.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(settingsModal).toBeHidden();
  await expect(settings).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused();
});

test('moves focus into draft discard confirmation without changing the draft when tabbing', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
  await page.goto('/');
  await page.getByRole('button', { name: '附加文件菜单' }).click();
  await page.getByRole('menuitem', { name: '创建文本文件' }).click();
  const editor = page.getByRole('dialog', { name: '创建新文件' });
  const content = editor.getByRole('textbox', { name: '文件内容' });
  await content.fill('会议材料和路线说明');
  await content.press('Escape');

  const confirmation = page.getByRole('alertdialog', { name: '放弃更改？' });
  const cancel = confirmation.getByRole('button', { name: '取消', exact: true });
  const discard = confirmation.getByRole('button', { name: '放弃', exact: true });
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(discard).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(confirmation).toBeHidden();
  await expect(content).toBeFocused();
  await expect(content).toHaveValue('会议材料和路线说明');
});

test('aligns desktop replies by default and caps the composer when the reading width increases', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openTableChat(page);

  const reply = page.locator('[data-message-role="model"] .markdown-body');
  const editor = page.locator('[data-composer-inputbar]');
  const widthHandle = page.locator('[data-width-handle="left"]');
  await expect(reply).toBeVisible();
  await expect(editor).toBeVisible();
  await expect.poll(async () => Math.abs((await leftEdge(reply)) - (await leftEdge(editor)))).toBeLessThanOrEqual(8);
  const defaultWidth = (await reply.boundingBox())!.width;
  const defaultEditor = (await editor.boundingBox())!;
  const handleBounds = (await widthHandle.boundingBox())!;
  const dragX = handleBounds.x + handleBounds.width / 2;
  const dragY = handleBounds.y + 100;

  await page.mouse.move(dragX, dragY);
  await page.mouse.down();
  await page.mouse.move(dragX - 75, dragY, { steps: 8 });
  await expect.poll(async () => (await reply.boundingBox())!.width).toBeGreaterThan(defaultWidth + 120);
  await expect.poll(() => leftEdge(editor)).toBeCloseTo(defaultEditor.x);
  await expect.poll(async () => (await editor.boundingBox())!.width).toBeCloseTo(defaultEditor.width);
  await page.mouse.up();
  await page.reload();
  await expect(reply).toBeVisible();
  await expect.poll(async () => (await reply.boundingBox())!.width).toBeGreaterThan(defaultWidth + 120);
  await expect.poll(() => leftEdge(editor)).toBeCloseTo(defaultEditor.x);
  await expect.poll(async () => (await editor.boundingBox())!.width).toBeCloseTo(defaultEditor.width);

  await widthHandle.dblclick();
  await expect.poll(async () => (await reply.boundingBox())!.width).toBeCloseTo(defaultWidth);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(widthHandle).toBeHidden();
  const narrowEditor = (await editor.boundingBox())!;
  expect(narrowEditor.x).toBeGreaterThanOrEqual(8);
  expect(narrowEditor.x + narrowEditor.width).toBeLessThanOrEqual(382);
  expect(narrowEditor.width).toBeLessThan(defaultEditor.width);
});
