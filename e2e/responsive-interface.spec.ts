import { expect, test, type Locator, type Page } from '@playwright/test';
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
    await scroller.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    const fullscreen = page.getByRole('button', { name: '全屏打开表格' });
    await fullscreen.tap();
    const dialog = page.getByRole('dialog', { name: '全屏打开表格' });
    await expect(dialog.getByRole('table')).toBeVisible();
    await dialog.getByTitle('退出全屏').tap();
    await expect(fullscreen).toBeFocused();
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
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    await page.getByRole('button', { name: '打开历史记录侧边栏' }).tap();
    await page.getByRole('button', { name: '设置', exact: true }).tap();

    const settings = page.getByRole('dialog', { name: '设置' });
    const apiToggle = settings.getByRole('switch', { name: '使用自定义 API 设置' });
    const title = apiToggle.getByText('使用自定义 API 设置', { exact: true });
    const status = apiToggle.getByText('服务端全局密钥生效中', { exact: true });
    await expect(apiToggle).toHaveAttribute('aria-checked', 'true');
    await expect(status).toBeVisible();
    expect((await status.boundingBox())!.y).toBeGreaterThanOrEqual(
      (await title.boundingBox())!.y + (await title.boundingBox())!.height,
    );

    const key = settings.getByRole('textbox', { name: 'Gemini API 密钥', exact: true });
    await expect(key).toHaveAccessibleDescription(/留空时使用服务端密钥/);
    await expect(settings.getByText('留空时使用服务端密钥。')).toBeVisible();
    const testButton = settings.getByRole('button', { name: '测试连通性' });
    await testButton.scrollIntoViewIfNeeded();
    const bounds = (await testButton.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThan(320);
  });

  test('groups the chat picker models and finds an exact model ID from the keyboard', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh', modelId: BASE_MODEL } });
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /当前 AI 模型/ });
    await trigger.tap();
    const list = page.getByRole('listbox');
    for (const group of ['对话与研究', '图像生成', '语音', '音乐生成', '视频生成', '机器人']) {
      await expect(list.getByRole('group', { name: group, exact: true })).toHaveCount(1);
    }
    const lyria = list.getByRole('option', { name: /Lyria 3 Clip/ });
    await expect(lyria.locator('[data-model-brand-icon="lyria"]')).toHaveCount(1);
    await expect(lyria).not.toContainText('lyria-3-clip-preview');

    const search = page.getByRole('combobox', { name: '搜索模型…' });
    await search.fill('lyria-3-clip-preview');
    await expect(list.getByRole('option')).toHaveCount(1);
    await search.press('ArrowDown');
    await expect(search).toHaveAttribute('aria-activedescendant', (await lyria.getAttribute('id'))!);
    await search.press('Enter');
    await expect(trigger).toContainText('Lyria 3 Clip');
    await expect(list).toBeHidden();
  });

  test('shows built-in scenario descriptions without repeated metadata', async ({ page }) => {
    await seedAppState(page, { appSettings: { language: 'zh' } });
    await page.goto('/');
    await page.getByRole('button', { name: '预设场景' }).tap();

    const dialog = page.getByRole('dialog', { name: '预设场景' });
    const scenario = dialog.getByRole('button', { name: /Reasoner.*将此场景加载到聊天/ });
    await expect(scenario).toHaveAccessibleDescription('Plans and reasons step-by-step before acting.');
    await expect(dialog.getByText('0 条消息', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('系统提示', { exact: true })).toHaveCount(0);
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

test('aligns desktop replies with the composer and applies a saved reading width to both', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTableChat(page);

  const reply = page.locator('[data-message-role="model"] .markdown-body');
  const editor = page.locator('[data-composer-inputbar]');
  await expect(reply).toBeVisible();
  await expect(editor).toBeVisible();
  await expect.poll(async () => Math.abs((await leftEdge(reply)) - (await leftEdge(editor)))).toBeLessThanOrEqual(8);
  const defaultWidth = (await reply.boundingBox())!.width;
  expect(defaultWidth).toBeLessThan(720);

  await page.evaluate(() => localStorage.setItem('amc.chat.contentWidth.v4', '850'));
  await page.reload();
  await expect(reply).toBeVisible();
  await expect.poll(async () => (await reply.boundingBox())!.width).toBeGreaterThan(defaultWidth + 80);
  await expect.poll(async () => Math.abs((await leftEdge(reply)) - (await leftEdge(editor)))).toBeLessThanOrEqual(8);
});
