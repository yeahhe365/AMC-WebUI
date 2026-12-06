import { expect, test, type Locator, type Page } from '@playwright/test';
import { jsPDF } from 'jspdf';
import { seedAppState } from './helpers/appHarness';

const SESSION = 'media-interface';
const MODEL = 'gemini-4-hydrogen';
const filePrefix = '周末出行计划与集合路线及公共交通换乘说明';
const northFile = filePrefix + '（北线）.md';
const southFile = filePrefix + '（南线）.md';
const markdown = [
  '# 周末出行路线',
  '',
  '## 行程安排',
  '',
  '| 时间 | 地点 | 事项 |',
  '| --- | --- | --- |',
  '| 09:10 | 车站东口 | 集合 |',
  '| 10:30 | 公园北门 | 到达 |',
].join('\n');

const bounds = async (locator: Locator) => {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
};

async function seedMediaChat(page: Page) {
  const notes = [northFile, southFile].map((name, index) => ({
    id: 'layout-note-' + index,
    name,
    size: 314,
    type: 'text/markdown',
    dataUrl: 'data:text/markdown;base64,' + Buffer.from(markdown).toString('base64'),
    textContent: markdown,
  }));
  const mapImage = {
    id: 'layout-image',
    name: '路线图.svg',
    type: 'image/svg+xml',
    size: 110,
    dataUrl:
      'data:image/svg+xml;base64,' +
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="280"><rect width="640" height="280" fill="teal"/></svg>',
      ).toString('base64'),
  };
  const fence = String.fromCharCode(96).repeat(3);
  const code = Array.from({ length: 24 }, (_, index) => `print("schedule item ${index + 1}")`).join('\n');
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId: MODEL },
    session: {
      id: SESSION,
      title: '周末出行资料核对',
      settings: { modelId: MODEL },
      messages: [
        { id: 'layout-user', role: 'user', content: '请核对出行资料。', files: [...notes, mapImage] },
        {
          id: 'layout-assistant',
          role: 'model',
          content: ['## 时间核对脚本', '', fence + 'python', code, fence].join('\n'),
        },
      ],
    },
  });
}

test('keeps the welcome greeting, shortcuts, and composer together on phones and desktop', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: MODEL } });
  await page.goto('/');
  const backdrop = page.locator('[data-welcome-ascii]');
  await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
  await expect(backdrop).toHaveCSS('pointer-events', 'none');
  await expect(backdrop).toBeHidden();

  for (const viewport of [
    { width: 320, height: 680 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    const greeting = await bounds(page.getByRole('heading', { name: '有什么可以帮忙的？' }));
    const shortcut = await bounds(page.getByTestId('organize-info-chip'));
    const composer = await bounds(page.locator('[data-composer-inputbar]'));
    expect(shortcut.y - (greeting.y + greeting.height)).toBeLessThanOrEqual(32);
    expect(composer.y - (shortcut.y + shortcut.height)).toBeLessThanOrEqual(18);
    expect(composer.y + composer.height).toBeLessThan(viewport.height);
    const welcomeScroller = page.locator('[data-chat-composer-scroll]');
    expect(await welcomeScroller.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
      await welcomeScroller.evaluate((node) => node.clientWidth),
    );
  }

  await page.setViewportSize({ width: 667, height: 320 });
  await expect(backdrop).toBeHidden();
});

test('reveals a stationary welcome mark and alternates dots and ASCII after each playback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seedAppState(page, { appSettings: { language: 'zh', modelId: MODEL } });
  await page.goto('/');
  const frame = page.locator('[data-chat-composer-scroll]');
  const backdrop = frame.locator('canvas[data-welcome-ascii]');
  const composer = page.getByRole('textbox', { name: '聊天消息输入框' });
  const greeting = page.getByRole('heading', { name: '有什么可以帮忙的？' });
  await expect(greeting).toBeInViewport();
  const { x, y } = (await frame.boundingBox())!;
  const clickBlank = () => page.mouse.click(x + 24, y + 80);
  const markBounds = () =>
    backdrop.evaluate((canvas: HTMLCanvasElement) => {
      const context = canvas.getContext('2d');
      if (!context || !canvas.width || !canvas.height) return null;
      const { width, height } = canvas;
      const { data } = context.getImageData(0, 0, width, height);
      let left = width;
      let right = 0;
      let top = height;
      let bottom = 0;
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] <= 8 || data[index + 2] - data[index] <= 48) continue;
        const x = (index / 4) % width;
        const y = Math.floor(index / 4 / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      return left < width ? { left, right, top, bottom } : null;
    });

  await expect(backdrop).toHaveAttribute('width', '0');
  await composer.click();
  await expect(backdrop).toHaveAttribute('width', '0');
  await page.clock.install();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 300);

  await clickBlank();
  await expect(backdrop).toHaveAttribute('data-ascii-fill', 'dots');
  await page.clock.runFor(400);
  const reveal = await markBounds();
  expect(reveal).not.toBeNull();
  await page.clock.runFor(900);
  const settled = await markBounds();
  expect(settled).not.toBeNull();
  expect(settled!.right - settled!.left).toBeGreaterThan(reveal!.right - reveal!.left);
  const greetingTop = await greeting.evaluate((element) => element.getBoundingClientRect().top);
  const canvasTop = y;
  const dpr = await page.evaluate(() => Math.min(devicePixelRatio, 2));
  expect(canvasTop + settled!.bottom / dpr).toBeLessThan(greetingTop);

  await page.clock.runFor(400);
  const held = await markBounds();
  expect(held).not.toBeNull();
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    expect(Math.abs(held![edge] - settled![edge])).toBeLessThanOrEqual(2);
  }
  await clickBlank();
  await expect(backdrop).toHaveAttribute('data-ascii-fill', 'dots');
  await page.clock.runFor(1200);
  await expect(backdrop).toHaveAttribute('width', '0');

  await clickBlank();
  await expect(backdrop).toHaveAttribute('data-ascii-fill', 'ascii');
  await page.clock.runFor(550);
  expect(await markBounds()).not.toBeNull();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.resume();
  await expect(backdrop).toBeHidden();
  await expect(backdrop).toHaveAttribute('width', '0');
  await clickBlank();
  await expect(backdrop).not.toHaveAttribute('data-ascii-fill', /.+/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await greeting.getByRole('button').click();
  await expect(backdrop).toHaveAttribute('width', '0');
});

test.describe('touch media layouts', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedMediaChat(page);
  });

  test('plays the welcome backdrop on touch and removes it when opening a conversation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/chat/' + SESSION);
    await expect(page.getByText('请核对出行资料。', { exact: true })).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: '开始新的聊天会话', exact: true }).tap();
    await expect(page.getByRole('heading', { name: '有什么可以帮忙的？' })).toBeInViewport();
    const frame = page.locator('[data-chat-composer-scroll]');
    const backdrop = frame.locator('[data-welcome-ascii]');
    await frame.tap({ position: { x: 24, y: 24 } });
    await expect(backdrop).toHaveAttribute('data-ascii-fill', 'dots');

    await page.getByRole('button', { name: '打开历史记录侧边栏', exact: true }).tap();
    await page.getByRole('link', { name: '周末出行资料核对', exact: true }).tap();
    await expect(page).toHaveURL('/chat/' + SESSION);
    await expect(backdrop).toHaveCount(0);
  });

  test('shows file metadata and actions on screen and gives selected files a single toolbar row', async ({ page }) => {
    await page.goto('/library');
    const table = page.getByRole('table');
    const firstRow = table.getByRole('row').nth(1);
    const rowAction = firstRow.getByRole('button', { name: northFile + ' 的操作' });
    const rowBounds = await bounds(rowAction);
    expect(rowBounds.width).toBeGreaterThanOrEqual(40);
    expect(rowBounds.x + rowBounds.width).toBeLessThanOrEqual(390);
    await expect(firstRow.getByText('今天 · 314 B')).toBeVisible();
    await rowAction.tap();
    const fileDownload = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: '下载', exact: true }).tap();
    expect((await fileDownload).suggestedFilename()).toBe(northFile);

    await firstRow.getByRole('checkbox', { name: 'Select ' + northFile }).tap();
    const selectionCount = page.getByText('已选择 1 项');
    const bulkActions = page.getByRole('button', { name: '所选文件的操作' });
    const controls = page
      .getByRole('button', { name: '取消选择' })
      .or(selectionCount)
      .or(page.getByRole('button', { name: '开始对话' }))
      .or(bulkActions);
    await expect
      .poll(() =>
        controls.evaluateAll((elements) => {
          const boxes = elements.map((element) => element.getBoundingClientRect());
          if (boxes.length !== 4 || boxes.some(({ width, height }) => width === 0 || height === 0)) return Infinity;
          const centers = boxes.map(({ y, height }) => y + height / 2);
          return Math.max(...centers) - Math.min(...centers);
        }),
      )
      .toBeLessThanOrEqual(2);
    await bulkActions.tap();
    await page.keyboard.press('Escape');
    await expect(bulkActions).toHaveAttribute('aria-expanded', 'false');
    await expect(selectionCount).toBeVisible();
    await bulkActions.tap();
    await page.getByRole('menuitem', { name: '反选', exact: true }).tap();
    await expect(page.getByText('已选择 2 项')).toBeVisible();
    await page.getByRole('button', { name: '取消选择' }).tap();

    await page.getByRole('button', { name: '网格视图' }).tap();
    const firstCard = page.locator('article').filter({ has: page.getByRole('heading', { name: northFile }) });
    const secondCard = page.locator('article').filter({ has: page.getByRole('heading', { name: southFile }) });
    const firstCardBounds = await bounds(firstCard);
    const secondCardBounds = await bounds(secondCard);
    expect(firstCardBounds.y).toBe(secondCardBounds.y);
    expect(firstCardBounds.height).toBeLessThan(210);
    expect((await bounds(firstCard.getByRole('button', { name: northFile + ' 的操作' }))).width).toBeGreaterThanOrEqual(
      40,
    );
  });

  test('keeps Markdown controls on one line and file navigation clear of the table', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto('/library');
    await page.getByRole('button', { name: northFile + ' 的操作' }).tap();
    await page.getByRole('menuitem', { name: '预览', exact: true }).tap();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: '周末出行路线' })).toBeVisible();
    const preview = dialog.getByRole('button', { name: '预览', exact: true });
    const source = dialog.getByRole('button', { name: '源码', exact: true });
    const outline = dialog.getByRole('button', { name: '大纲', exact: true });
    expect((await bounds(preview)).y).toBe((await bounds(source)).y);
    expect(Math.abs((await bounds(preview)).y - (await bounds(outline)).y)).toBeLessThanOrEqual(2);
    await expect(preview).toHaveCSS('white-space', 'nowrap');

    const next = dialog.getByRole('button', { name: '下一个' });
    const fullscreen = dialog.getByRole('button', { name: '全屏打开表格' });
    const nextBounds = await bounds(next);
    expect(nextBounds.y + nextBounds.height).toBeLessThanOrEqual((await bounds(fullscreen)).y);
    await fullscreen.tap();
    const tableDialog = page.getByRole('dialog', { name: '全屏打开表格' });
    await expect(tableDialog.getByRole('cell', { name: '集合', exact: true })).toBeVisible();
    await tableDialog.getByTitle('退出全屏').tap();
    await next.tap();
    await expect(dialog.getByTitle(southFile, { exact: true })).toBeVisible();
  });

  test('keeps every library category tappable at 320 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto('/library');
    for (const name of ['全部', '图片', '文档', '音频', '视频']) {
      const category = page.getByRole('button', { name, exact: true });
      await expect(category).toBeInViewport({ ratio: 0.99 });
      await category.tap({ trial: true });
    }
    const video = page.getByRole('button', { name: '视频', exact: true });
    await video.tap();
    await expect(video).toHaveAttribute('aria-pressed', 'true');
  });

  test('uses the available height for the attachment picker filters in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto('/chat/' + SESSION);
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '从资料库添加' }).tap();
    const picker = page.getByRole('dialog', { name: '从资料库添加' });
    const filter = picker.getByRole('button', { name: '排序方式', exact: true });
    await filter.tap();
    const lastSort = page.getByRole('button', { name: '名称：Z 到 A', exact: true });
    const menu = page.getByRole('dialog').filter({ has: lastSort });
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    expect((await bounds(menu)).height).toBeGreaterThan(105);
    for (const label of ['全部来源', '已上传']) {
      await expect(menu.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 0.99 });
    }
    await lastSort.tap();
    await expect(menu).toBeHidden();
    await filter.tap();
    await lastSort.scrollIntoViewIfNeeded();
    await expect(lastSort.locator('svg')).toBeVisible();
  });

  test('fits attachments and the code toolbar and keeps export reachable on a completed reply', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto('/chat/' + SESSION);
    const user = page.locator('[data-message-role="user"]');
    const image = user.locator('img[alt="路线图.svg"]');
    const imageBounds = await bounds(image);
    const parent = await bounds(image.locator('..'));
    expect(imageBounds.x + imageBounds.width).toBeLessThanOrEqual(parent.x + parent.width);
    expect(imageBounds.width / imageBounds.height).toBeCloseTo(640 / 280, 1);
    await expect(user.getByTitle(northFile).getByText('（北线）.md', { exact: true })).toBeVisible();
    await expect(user.getByTitle(southFile).getByText('（南线）.md', { exact: true })).toBeVisible();

    const reply = page.locator('[data-message-role="model"]');
    const codeTools = reply.locator('[data-code-header-toolbar]');
    await codeTools.scrollIntoViewIfNeeded();
    const header = await bounds(codeTools.locator('..'));
    const lines = reply.locator('[data-code-line-count]');
    const lineBounds = await bounds(lines);
    await expect(lines).toHaveCSS('white-space', 'nowrap');
    expect(lineBounds.y).toBeGreaterThanOrEqual(header.y);
    const wrap = codeTools.getByRole('button', { name: '自动换行' });
    const wrapBounds = await bounds(wrap);
    expect(wrapBounds.y + wrapBounds.height).toBeLessThanOrEqual(header.y + header.height + 1);
    await wrap.tap();
    await expect(codeTools.getByRole('button', { name: '取消换行' })).toHaveAttribute('aria-pressed', 'true');

    const actions = reply.locator('.message-actions');
    await expect(actions.getByRole('button')).toHaveCount(2);
    const more = actions.getByRole('button', { name: '更多消息操作' });
    expect((await bounds(more)).width).toBeGreaterThanOrEqual(40);
    await more.tap();
    await expect(page.getByRole('menuitem', { name: '重试', exact: true })).toBeVisible();
    await page.getByRole('menuitem', { name: '导出', exact: true }).tap();
    const exportDialog = page.getByRole('dialog', { name: '导出消息' });
    await expect(exportDialog).toBeVisible();
    const exportDownload = page.waitForEvent('download');
    await exportDialog.getByRole('button', { name: /TXT 文件.*纯文本/ }).tap();
    expect((await exportDownload).suggestedFilename()).toMatch(/\.txt$/);
    await expect(exportDialog).toBeHidden();
    await expect(more).toBeFocused();
  });

  test('previews library choices before selection and keeps filename endings in the draft', async ({ page }) => {
    await page.goto('/chat/' + SESSION);
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '从资料库添加' }).tap();
    const picker = page.getByRole('dialog', { name: '从资料库添加' });
    await picker.getByRole('button', { name: '列表视图' }).tap();

    const row = picker.getByRole('row').filter({
      has: page.getByRole('checkbox', { name: northFile, exact: true }),
    });
    const preview = row.getByRole('button', { name: '预览', exact: true });
    const previewBounds = await bounds(preview);
    expect(previewBounds.x + previewBounds.width).toBeLessThanOrEqual(390);
    await expect(preview).toHaveCSS('opacity', '1');
    await preview.tap();
    await expect(page.getByRole('heading', { name: '周末出行路线', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '关闭图片缩放视图' }).tap();
    await expect(row.getByRole('checkbox')).not.toBeChecked();

    await row.getByRole('checkbox').tap();
    await picker.getByRole('checkbox', { name: southFile, exact: true }).tap();
    await picker.getByRole('button', { name: /添加到对话/ }).tap();
    const composer = page.locator('[data-composer-inputbar]');
    await expect(composer.getByTitle(northFile).getByText('（北线）.md', { exact: true })).toBeVisible();
    await expect(composer.getByTitle(southFile).getByText('（南线）.md', { exact: true })).toBeVisible();
  });

  test('offers a touch menu and a body match for a saved chat without opening it', async ({ page }) => {
    await page.evaluate(() => sessionStorage.removeItem('activeChatSessionId'));
    await page.goto('/');
    await page.getByRole('button', { name: '打开历史记录侧边栏' }).tap();
    const sidebar = page.getByRole('complementary', { name: '历史记录' });
    const row = sidebar.locator(`[data-row-key="session:${SESSION}"]`);
    const actions = row.getByRole('button', { name: '会话操作' });
    await expect(actions.locator('..')).toHaveCSS('opacity', '1');
    await actions.tap();
    await expect(page.getByRole('menuitem', { name: /编辑/ })).toBeVisible();
    await page.keyboard.press('Escape');

    await sidebar.getByRole('button', { name: '搜索聊天记录', exact: true }).tap();
    await sidebar.getByRole('textbox', { name: '搜索聊天记录' }).fill('核对出行');
    await expect(row.locator('mark')).toHaveText('核对出行');
    await expect(row.getByRole('link')).toContainText('请核对出行资料。');
  });
});

test.describe('narrow PDF controls', () => {
  test.use({ viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });

  test('can zoom in and rotate the page at 320 pixels', async ({ page }) => {
    const pdf = new jsPDF();
    pdf.text('Weekend route briefing', 24, 40);
    const buffer = Buffer.from(pdf.output('arraybuffer'));
    await seedAppState(page, {
      appSettings: { language: 'zh', modelId: MODEL },
      session: {
        id: SESSION,
        title: '出行简报',
        settings: { modelId: MODEL },
        messages: [
          {
            id: 'pdf-message',
            role: 'user',
            content: '请查看简报。',
            files: [
              {
                id: 'layout-pdf',
                name: '简报.pdf',
                type: 'application/pdf',
                size: buffer.length,
                dataUrl: 'data:application/pdf;base64,' + buffer.toString('base64'),
              },
            ],
          },
        ],
      },
    });
    await page.goto('/library');
    await page.getByRole('button', { name: '简报.pdf 的操作' }).tap();
    await page.getByRole('menuitem', { name: '预览', exact: true }).tap();

    const dialog = page.getByRole('dialog');
    const canvas = dialog.locator('.react-pdf__Page__canvas').first();
    await expect(canvas).toBeVisible();
    const scale = dialog.locator('[data-pdf-toolbar]').getByText(/^\d+%$/);
    const originalScale = (await scale.textContent())!;
    await dialog.getByTitle('放大', { exact: true }).tap();
    await expect(scale).not.toHaveText(originalScale);
    await dialog.getByTitle('旋转', { exact: true }).tap();
    await expect.poll(() => canvas.evaluate((element) => element.clientWidth > element.clientHeight)).toBe(true);
  });
});
