import { expect, test, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import { seedAppState } from './helpers/appHarness';

const MODEL_ID = 'gemini-nano-banana-3';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><text y="20">AMC</text></svg>';
const PNG_PART = { inlineData: { mimeType: 'image/png', data: PNG } };

const chooseImageTask = async (page: Page, name: string) => {
  const imageTask = page.getByRole('combobox', { name: 'Image task', exact: true });
  await expect(imageTask).toBeVisible();
  await imageTask.click();
  await page.getByRole('option', { name, exact: true }).click();
};

const fulfillImages = (
  route: Route,
  options: { stream: boolean; parts?: Array<typeof PNG_PART> } = { stream: false },
) => {
  const response = JSON.stringify({
    candidates: [{ content: { role: 'model', parts: options.parts ?? [PNG_PART] }, finishReason: 'STOP' }],
  });
  return route.fulfill({
    contentType: options.stream ? 'text/event-stream' : 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: options.stream ? `data: ${response}\n\n` : response,
  });
};

const submitImagePrompt = async (page: Page, prompt: string, method: 'generateContent' | 'streamGenerateContent') => {
  await page.getByLabel('Chat message input').fill(prompt);
  const request = page.waitForRequest((req) => req.url().includes(`${MODEL_ID}:${method}`), { timeout: 10_000 });
  await page.getByLabel('Send message').click();
  return await request;
};

test.beforeEach(async ({ page }) => {
  await seedAppState(page, {
    appSettings: {
      language: 'en',
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isStreamingEnabled: true,
      isAutoTitleEnabled: false,
      isSuggestionsEnabled: false,
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Current AI Model/ }).click();
  await page.getByRole('option', { name: /Nano Banana 3$/ }).click();
});

test('requests an 8K transparent PNG and displays the returned image', async ({ page }) => {
  await page.route(`**/models/${MODEL_ID}:streamGenerateContent*`, (route) => fulfillImages(route, { stream: true }));
  await page.getByRole('radio', { name: 'Set size to 8K' }).click();
  await chooseImageTask(page, 'Transparent PNG');
  const request = await submitImagePrompt(page, 'Create a blue logo.', 'streamGenerateContent');
  expect(request.url()).toContain('/v1beta/');
  expect(request.postDataJSON().generationConfig).toMatchObject({
    imageConfig: { imageSize: '8K', background: 'TRANSPARENT' },
    responseModalities: ['TEXT', 'IMAGE'],
    thinkingConfig: { thinkingLevel: 'MEDIUM' },
  });

  const preview = page.getByRole('img', { name: /Uploaded image: generated-/ });
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);
});

test('displays the SVG and PNG preview and downloads the original SVG', async ({ page }) => {
  await page.route(`**/models/${MODEL_ID}:generateContent*`, (route) =>
    fulfillImages(route, {
      stream: false,
      parts: [{ inlineData: { mimeType: 'image/svg+xml', data: Buffer.from(SVG).toString('base64') } }, PNG_PART],
    }),
  );
  const toolsMenu = page.getByRole('button', { name: 'Tools', exact: true });
  const webSearch = page.getByRole('menuitemcheckbox', { name: 'Web Search', exact: true });
  await toolsMenu.click();
  await webSearch.click();

  await chooseImageTask(page, 'Editable SVG');
  await toolsMenu.click();
  await expect(page.getByRole('menuitem', { name: 'Token Calculator', exact: true })).toBeVisible();
  await expect(webSearch).toHaveCount(0);
  await page.keyboard.press('Escape');

  await chooseImageTask(page, 'Standard');
  await toolsMenu.click();
  await expect(webSearch).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await chooseImageTask(page, 'Editable SVG');

  const request = await submitImagePrompt(page, 'Create a logo with editable text.', 'generateContent');
  expect(request.postDataJSON().generationConfig).toMatchObject({
    imageConfig: { task: 'SVG_LAYERING' },
    responseModalities: ['TEXT', 'IMAGE'],
  });
  expect(request.postDataJSON().tools).toBeUndefined();

  const svgPreview = page.getByRole('img', { name: /Uploaded image: generated-.*\.svg/ });
  await expect(svgPreview).toBeVisible();
  await expect(page.getByRole('img', { name: /Uploaded image: generated-.*\.png/ })).toBeVisible();
  await svgPreview.click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download SVG', exact: true }).click();
  const downloadedSvg = await download;
  expect(downloadedSvg.suggestedFilename()).toMatch(/\.svg$/);
  expect(await readFile(await downloadedSvg.path(), 'utf8')).toBe(SVG);
});

test('sends the original image and PNG mask with distinct roles', async ({ page }) => {
  await page.route(`**/models/${MODEL_ID}:generateContent*`, (route) => fulfillImages(route));
  await chooseImageTask(page, 'Mask edit');
  await page
    .locator('input[type=file][multiple][accept*="image/png"]')
    .first()
    .setInputFiles(
      ['original.png', 'mask.png'].map((name) => ({ name, mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') })),
    );
  const request = await submitImagePrompt(page, 'Replace the area marked in white.', 'generateContent');
  expect(request.postDataJSON().contents).toMatchObject([
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'image/png' }, imageMetadata: { referenceType: 'BASE_IMAGE' } },
        { inlineData: { mimeType: 'image/png' }, imageMetadata: { referenceType: 'MASK' } },
        { text: 'Replace the area marked in white.' },
      ],
    },
  ]);
});

test('allows local videos and sends a public YouTube reference from the attachment menu', async ({ page }) => {
  await page.route(`**/models/${MODEL_ID}:streamGenerateContent*`, (route) => fulfillImages(route, { stream: true }));
  await page.getByRole('button', { name: 'Attach file menu' }).click();
  await expect(page.getByRole('menuitem', { name: 'Upload Video', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Add YouTube Video' }).click();
  await page.getByRole('textbox', { name: 'YouTube URL input' }).fill('https://youtu.be/UTdfxFyOQTI');
  await page.getByRole('textbox', { name: 'YouTube URL input' }).press('Enter');
  const request = await submitImagePrompt(page, 'Make a poster inspired by this video.', 'streamGenerateContent');
  expect(request.postDataJSON().contents).toMatchObject([
    {
      role: 'user',
      parts: [{ fileData: { fileUri: 'https://www.youtube.com/watch?v=UTdfxFyOQTI' } }, { text: expect.any(String) }],
    },
  ]);
});

test.describe('landscape image controls', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('keeps the image toolbar and its menus reachable above a long draft with an attachment', async ({ page }) => {
    await page.route(`**/models/${MODEL_ID}:streamGenerateContent*`, (route) => fulfillImages(route, { stream: true }));
    await submitImagePrompt(page, 'Create a logo.', 'streamGenerateContent');
    await expect(page.getByRole('img', { name: /Uploaded image: generated-/ })).toBeVisible();
    await page.setViewportSize({ width: 568, height: 260 });
    const draft = 'Make another variant.\n'.repeat(16);
    await page.getByLabel('Chat message input').fill(draft);
    await page
      .locator('input[type=file][multiple]')
      .first()
      .setInputFiles({
        name: 'reference.png',
        mimeType: 'image/png',
        buffer: Buffer.from(PNG, 'base64'),
      });
    const cluster = page.getByTestId('image-settings-cluster');
    const headerBottom = await page
      .locator('[data-chat-pane] > header')
      .evaluate((el) => el.getBoundingClientRect().bottom);
    await expect
      .poll(() => cluster.evaluate((el) => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(headerBottom);
    await expect(cluster).toHaveClass(/fade-mask-x-r/);
    const ratio = cluster.getByRole('combobox', { name: 'Aspect Ratio' });
    await ratio.tap();
    await page.getByRole('option', { name: '16:9', exact: true }).tap();
    await expect(ratio).toHaveText('16:9');
    await cluster.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    const quad = cluster.getByRole('button', { name: '4 Images' });
    await expect(quad).toBeInViewport({ ratio: 0.99 });
    await quad.tap();
    await expect(quad).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Remove File' })).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByLabel('Send message', { exact: true })).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByLabel('Chat message input')).toHaveValue(draft);
  });
});
