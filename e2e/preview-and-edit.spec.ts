import { expect, test, type Page } from '@playwright/test';
import { mockGeminiTextResponses, seedAppState } from './helpers/appHarness';

const SESSION = 'preview-and-edit';
const MODEL = 'gemini-4-hydrogen';
const videoName = '周末行程与公共交通换乘路线及集合说明（北线）.mp4';
const audioName = '会议录音与采访原声资料（第二段）.wav';
const htmlTitle = '公共交通换乘与周末出行资料复核';
const originalNote = '原文：车站东口集合。';
const updatedNote = '新内容：改到车站西口集合。';
type ChatSeed = NonNullable<NonNullable<Parameters<typeof seedAppState>[1]>['session']>;

function attachment(id: string, name: string, type: string, bytes: Buffer) {
  return {
    id,
    name,
    type,
    size: bytes.length,
    uploadState: 'active',
    dataUrl: `data:${type};base64,${bytes.toString('base64')}`,
  };
}

function makeAudioWav() {
  const sampleRate = 8_000;
  const sampleCount = sampleRate * 12;
  const wav = Buffer.alloc(44 + sampleCount * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(sampleCount * 2, 40);
  for (let sample = 0; sample < sampleCount; sample++) {
    wav.writeInt16LE(Math.round(4_000 * Math.sin((2 * Math.PI * 440 * sample) / sampleRate)), 44 + sample * 2);
  }
  return wav;
}

async function openChat(page: Page, messages: ChatSeed['messages'], appSettings: Record<string, unknown> = {}) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, {
    appSettings: { language: 'zh', modelId: MODEL, ...appSettings },
    session: { id: SESSION, title: '周末出行资料核对', settings: { modelId: MODEL }, messages },
  });
  await page.goto('/chat/' + SESSION);
}

function openHtmlChat(page: Page) {
  const html = [
    '<!doctype html><html lang="zh">',
    `<head><title>${htmlTitle}</title></head>`,
    '<body><main><button type="button">查看行程</button></main></body></html>',
  ].join('\n');
  const fence = String.fromCharCode(96).repeat(3);
  return openChat(page, [
    { id: 'html-request', role: 'user', content: '请把行程做成网页。' },
    { id: 'html-response', role: 'model', content: ['## 周末行程', '', fence + 'html', html, fence].join('\n') },
  ]);
}

test.describe('touch previews', () => {
  test.use({ isMobile: true, hasTouch: true });

  for (const viewport of [
    { width: 667, height: 320 },
    { width: 844, height: 390 },
  ]) {
    test(`keeps video clip settings and attachment actions reachable at ${viewport.width} × ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const video = attachment('test-video', videoName, 'video/mp4', Buffer.from('video attachment for clip settings'));
      await openChat(page, [{ id: 'video-request', role: 'user', content: '请核对片段。', files: [video] }]);

      const configure = page.getByRole('button', { name: '配置文件', exact: true });
      const download = page.getByRole('button', { name: '下载文件', exact: true });
      await expect(configure.locator('..')).toHaveCSS('opacity', '1');
      const fileDownload = page.waitForEvent('download');
      await download.tap();
      expect((await fileDownload).suggestedFilename()).toBe(videoName);
      await configure.tap();
      const dialog = page.getByRole('dialog', { name: '文件配置' });
      const save = dialog.getByRole('button', { name: '保存设置' });
      await expect(dialog.getByRole('heading')).toBeInViewport({ ratio: 0.99 });
      await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeInViewport({ ratio: 0.99 });
      await expect(save).toBeInViewport({ ratio: 0.99 });
      const start = dialog.getByRole('textbox', { name: '开始时间' });
      const end = dialog.getByRole('textbox', { name: '结束时间' });
      await start.fill('00:02');
      await end.fill('9');
      await expect(save).toBeInViewport({ ratio: 0.99 });
      await save.tap();
      await expect(dialog).toBeHidden();
      await configure.tap();
      await expect(start).toHaveValue('2s');
      await expect(end).toHaveValue('9s');
    });
  }

  for (const viewport of [
    { width: 320, height: 680 },
    { width: 667, height: 320 },
  ]) {
    test(`keeps audio playback, seek, volume, and download reachable at ${viewport.width} × ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const audioFile = attachment('test-audio', audioName, 'audio/wav', makeAudioWav());
      await openChat(page, [{ id: 'audio-request', role: 'user', content: '请核对录音。', files: [audioFile] }]);
      await page.getByTitle(audioName, { exact: true }).first().tap();
      const player = page.getByTestId('audio-preview-shell');
      const audio = player.locator('audio');
      await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBe(12);
      const play = player.getByRole('button', { name: '播放', exact: true });
      const volume = player.getByRole('slider', { name: '音量调节' });
      const download = player.getByRole('button', { name: '下载音频', exact: true });
      for (const control of [play, volume, download]) await expect(control).toBeInViewport({ ratio: 0.99 });
      expect(await player.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

      const seek = player.getByRole('slider', { name: '播放进度' });
      const waveform = (await seek.boundingBox())!;
      await seek.tap({ position: { x: waveform.width * 0.6, y: waveform.height / 2 } });
      await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(6);
      await seek.press('Home');
      await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBe(0);
      await play.tap();
      await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0);
      await player.getByRole('button', { name: '暂停', exact: true }).tap();
      await volume.fill('0.4');
      await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.volume)).toBeCloseTo(0.4);
      const audioDownload = page.waitForEvent('download');
      await download.tap();
      expect((await audioDownload).suggestedFilename()).toBe(audioName);
    });
  }

  test('leaves HTML preview titles and mode buttons readable at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await openHtmlChat(page);
    await page
      .getByRole('button', { name: /^(打开预览|放大预览)$/ })
      .first()
      .tap();
    const dialog = page.getByRole('dialog', { name: htmlTitle });
    const title = dialog.getByRole('heading', { name: htmlTitle, exact: true });
    await expect(title).toBeVisible();
    // CI runners may lack CJK fonts, which narrows every glyph without
    // changing the layout. Assert the layout invariant instead of an
    // absolute pixel width: the full title fits on its own row untruncated.
    await expect
      .poll(() =>
        title.evaluate((element) => ({
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          truncated: element.scrollWidth > element.clientWidth + 1,
        })),
      )
      .toMatchObject({ truncated: false });
    const titleMetrics = await title.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(titleMetrics.clientWidth).toBeGreaterThan(100);
    expect(titleMetrics.scrollWidth).toBeLessThanOrEqual(titleMetrics.clientWidth + 1);
    await dialog.getByRole('button', { name: '源码', exact: true }).tap();
    await expect(dialog.getByRole('button', { name: '源码', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await dialog.getByRole('button', { name: '预览', exact: true }).tap();
    await expect(dialog.locator('iframe')).toBeInViewport();
    await dialog.getByRole('button', { name: '关闭', exact: true }).tap();
    await expect(dialog).toBeHidden();
  });

  test('confirms unsaved attachment changes and keeps edits after saving', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openChat(page, [{ id: 'note-request', role: 'user', content: '请核对备忘。' }]);
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '创建文本文件', exact: true }).tap();
    const creation = page.getByRole('dialog', { name: '创建新文件' });
    await creation.getByRole('textbox', { name: '文件名' }).fill('出行备忘');
    await creation.getByRole('textbox', { name: '文件内容' }).fill(originalNote);
    await creation.getByRole('button', { name: '创建文件', exact: true }).tap();
    const openEditor = page.getByRole('button', { name: '编辑文件', exact: true });
    await openEditor.tap();
    const preview = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /出行备忘/ }) });
    const filename = preview.getByPlaceholder('文件名');
    const editor = preview.getByRole('textbox', { name: '', exact: true });
    const confirmation = page.getByRole('alertdialog', { name: '放弃未保存的更改？' });

    await filename.fill('周末出行备忘.md');
    await page.keyboard.press('Escape');
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: '取消', exact: true }).tap();
    await expect(filename).toHaveValue('周末出行备忘.md');
    await editor.fill(updatedNote);
    await page.keyboard.press('Escape');
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: '取消', exact: true }).tap();
    await expect(editor).toHaveValue(updatedNote);
    await preview.getByRole('button', { name: '保存更改', exact: true }).tap();
    await expect(preview.getByRole('heading', { name: /周末出行备忘/ })).toBeVisible();
    await expect(preview.getByText(updatedNote, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();

    await openEditor.tap();
    await expect(filename).toHaveValue('周末出行备忘.md');
    await expect(editor).toHaveValue(updatedNote);
    await editor.fill('临时更改');
    await preview.getByRole('button', { name: '取消编辑', exact: true }).tap();
    await confirmation.getByRole('button', { name: '放弃更改', exact: true }).tap();
    await expect(preview.getByText(updatedNote, { exact: true })).toBeVisible();
  });

  test('treats late-loaded attachment text as the saved baseline', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const file = attachment('legacy-note', '路线备忘.md', 'text/markdown', Buffer.from(originalNote));
    await openChat(page, [{ id: 'legacy-request', role: 'user', content: '原始资料已发送。', files: [file] }]);
    await page.getByRole('button', { name: '附加文件菜单' }).tap();
    await page.getByRole('menuitem', { name: '从资料库添加' }).tap();
    const picker = page.getByRole('dialog', { name: '从资料库添加' });
    await picker.getByRole('button', { name: file.name, exact: true }).tap();
    await picker.getByRole('button', { name: /添加到对话/ }).tap();
    await page.getByRole('button', { name: '编辑文件', exact: true }).tap();
    const preview = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /路线备忘/ }) });
    const editor = preview.getByRole('textbox', { name: '', exact: true });
    await expect(editor).toHaveValue(originalNote);
    await editor.fill(updatedNote);
    await editor.fill(originalNote);
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test('keeps keyboard input in the HTML preview and restores focus when the iframe closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHtmlChat(page);
  const composer = page.locator('textarea[data-chat-input-textarea]');
  await composer.fill('尚未发送的草稿');
  const trigger = page.getByRole('button', { name: /^(打开预览|放大预览)$/ }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: htmlTitle });
  const previewTab = dialog.getByRole('button', { name: '预览', exact: true });
  await expect(previewTab).toBeFocused();
  expect(await composer.evaluate((element) => Boolean(element.closest('[inert]')))).toBe(true);
  const title = dialog.getByRole('heading', { name: htmlTitle });
  expect(await title.evaluate((element) => element.scrollWidth)).toBe(
    await title.evaluate((element) => element.clientWidth),
  );
  await page.keyboard.press('x');
  await previewTab.evaluate((element) => {
    const clipboard = new DataTransfer();
    clipboard.setData('text/plain', '从预览粘贴');
    element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }));
  });
  await expect(composer).toHaveValue('尚未发送的草稿');
  await dialog.getByRole('button', { name: '关闭', exact: true }).focus();
  await page.keyboard.press('Tab');
  const frameButton = dialog.frameLocator('iframe').getByRole('button', { name: '查看行程' });
  await expect(frameButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(previewTab).toBeFocused();
  await dialog.getByRole('button', { name: '关闭', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(frameButton).toBeFocused();
  await dialog.getByRole('button', { name: '关闭', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(composer).toHaveValue('尚未发送的草稿');
});

test('labels save-only and regenerate edits separately and applies each behavior', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  const originalReply = '好的，先核对集合时间和地图。';
  const regenerated = '这是按时间整理后的路线。';
  let generationRequests = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && /generateContent/i.test(request.url())) generationRequests++;
  });
  await mockGeminiTextResponses(page, { nonStreamText: regenerated });
  await openChat(
    page,
    [
      { id: 'edit-request', role: 'user', content: '请整理这次活动的资料。' },
      { id: 'edit-response', role: 'model', content: originalReply },
    ],
    {
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isStreamingEnabled: false,
      isAutoTitleEnabled: false,
      isSuggestionsEnabled: false,
    },
  );
  const userMessage = page.locator('[data-message-id="edit-request"]');
  const input = page.getByRole('textbox', { name: '聊天消息输入框' });
  await userMessage.getByRole('button', { name: '编辑（仅保存）' }).click();
  await input.fill('请整理活动的路线资料。');
  const save = page.getByRole('button', { name: '仅保存', exact: true });
  await expect(save).toHaveText('仅保存');
  await save.click();
  await expect(userMessage.getByText('请整理活动的路线资料。', { exact: true })).toBeVisible();
  await expect(page.getByText(originalReply, { exact: true })).toBeVisible();
  expect(generationRequests).toBe(0);

  await userMessage.getByRole('button', { name: '更多消息操作' }).click();
  await page.getByRole('menuitem', { name: '编辑并重新生成', exact: true }).click();
  await input.fill('请按时间列出路线资料。');
  const regenerate = page.getByRole('button', { name: '编辑并重新生成', exact: true });
  await expect(regenerate).toHaveText('编辑并重新生成');
  await regenerate.click();
  await expect(page.getByText(regenerated, { exact: true })).toBeVisible();
  await expect(page.getByText(originalReply, { exact: true })).toHaveCount(0);
  expect(generationRequests).toBe(1);
});
