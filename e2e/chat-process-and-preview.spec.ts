import { expect, test, type Page } from '@playwright/test';
import { mockGeminiTextResponses, seedAppState } from './helpers/appHarness';

const sessionId = 'chat-process-and-preview';
const modelId = 'gemini-4-hydrogen';
const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/uzcAAAAASUVORK5CYII=';
const fence = String.fromCharCode(96).repeat(3);

function makePdfUrl() {
  const pageContent = 'BT /F1 20 Tf 40 510 Td (Preview test document) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 560] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${pageContent.length} >>\nstream\n${pageContent}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let document = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = document.length;
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const crossReference = document.length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  document += `trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${crossReference}\n%%EOF\n`;
  return `data:application/pdf;base64,${Buffer.from(document).toString('base64')}`;
}

type SeededSession = NonNullable<NonNullable<Parameters<typeof seedAppState>[1]>['session']>;
type SeededMessage = SeededSession['messages'][number];

async function openChat(
  page: Page,
  messages: Array<SeededMessage & Record<string, unknown>>,
  additionalSessions: SeededSession[] = [],
  appSettings: Record<string, unknown> = {},
) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedAppState(page, {
    appSettings: {
      language: 'en',
      modelId,
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isAutoTitleEnabled: false,
      isStreamingEnabled: true,
      ...appSettings,
    },
    session: { id: sessionId, title: 'Preview examples', settings: { modelId }, messages },
    additionalSessions,
  });
  await page.goto('/chat/' + sessionId);
}

test('summarizes search and tools while keeping failures visible', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(page, [
    { id: 'query', role: 'user', content: 'Check the figures.' },
    {
      id: 'with-process',
      role: 'model',
      content: 'The figures agree.',
      thoughts: 'Check the published values.',
      generationStartTime: new Date('2026-01-01T00:00:00Z'),
      generationEndTime: new Date('2026-01-01T00:00:08Z'),
      groundingMetadata: {
        webSearchQueries: ['Annual figure', 'Latest official figure', 'Annual figure'],
        citations: [{ uri: 'https://example.com/source', title: 'Official report' }],
        groundingSupports: [{ segment: { endIndex: 18 }, groundingChunkIndices: [0] }],
      },
      urlContextMetadata: {
        urlMetadata: [
          { retrievedUrl: 'https://example.com/checked-page', urlRetrievalStatus: 'SUCCESS' },
          { retrievedUrl: 'https://example.com/unavailable', urlRetrievalStatus: 'ERROR' },
        ],
      },
    },
    {
      id: 'tool-call',
      role: 'model',
      content: '',
      isInternalToolMessage: true,
      toolParentMessageId: 'with-process',
      apiParts: [
        { functionCall: { id: 'success', name: 'successful_lookup', args: { input: 'report' } } },
        { functionCall: { id: 'failure', name: 'failed_lookup' } },
      ],
    },
    {
      id: 'tool-result',
      role: 'user',
      content: '',
      isInternalToolMessage: true,
      toolParentMessageId: 'with-process',
      apiParts: [
        { functionResponse: { id: 'success', name: 'successful_lookup', response: { result: 'Record found' } } },
        {
          functionResponse: { id: 'failure', name: 'failed_lookup', response: { error: 'Sample service unavailable' } },
        },
      ],
    },
    { id: 'plain-answer', role: 'model', content: 'An ordinary reply.' },
  ]);

  const answer = page.locator('[data-message-id="with-process"]');
  const process = answer.locator('[data-message-process]');
  const summary = process.getByRole('button', { name: /Search queries \(2\).*Tool calls \(2\).*8s/ });
  await expect(summary).toBeVisible();
  await expect(summary).toHaveAttribute('aria-expanded', 'false');
  await expect(answer.getByText('The figures agree.', { exact: false })).toBeVisible();
  await expect(answer.getByRole('link', { name: '[1]' })).toBeVisible();
  await expect(process.getByText('Official report', { exact: true })).toBeHidden();
  await expect(process.getByText('successful_lookup', { exact: true })).toBeHidden();
  await expect(process.getByText('failed_lookup', { exact: true })).toBeVisible();
  await expect(process.getByText('Sample service unavailable', { exact: true })).toBeVisible();
  await expect(process.getByText('Failed to Retrieve')).toBeVisible();

  await summary.click();
  await expect(summary).toHaveAttribute('aria-expanded', 'true');
  await expect(process.getByText('Annual figure', { exact: true })).toBeVisible();
  await expect(process.getByRole('link', { name: /Official report/ })).toBeVisible();
  await expect(process.getByText('example.com/checked-page')).toBeVisible();
  await process.getByRole('button', { name: /successful_lookup/ }).click();
  await expect(process.getByText(/Record found/)).toBeVisible();

  await summary.click();
  await expect(process.getByText('failed_lookup', { exact: true })).toBeVisible();
  await expect(process.getByText('Official report', { exact: true })).toBeHidden();
  await expect(page.locator('[data-message-id="plain-answer"] [data-message-process]')).toHaveCount(0);
});

test('shows the new reply when a reader submits an OpenUI card from earlier in the chat', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await mockGeminiTextResponses(page, { streamedChunks: ['Your plan is ready.'] });
  await openChat(page, [
    { id: 'query', role: 'user', content: 'Compare the options.' },
    {
      id: 'options',
      role: 'model',
      responseFormat: 'live-ui',
      content: [
        fence + 'openui-lang',
        'root = Answer([next], "Backup options")',
        'next = FollowUp("Plan backup", "Propose a plan.")',
        fence,
      ].join('\n'),
    },
    { id: 'detail', role: 'user', content: 'Explain the options.' },
    { id: 'explanation', role: 'model', content: 'Compare storage and recovery time.\n\n'.repeat(70) },
  ]);
  const transcript = page.locator('.chat-message-list-scroller');
  await expect(page.locator('[data-message-id="explanation"]')).toBeVisible();
  await transcript.focus();
  await transcript.press('Home');
  await expect(page.getByRole('button', { name: 'Back to latest messages' })).toBeVisible();
  await page.getByRole('button', { name: 'Plan backup' }).click();
  await expect(page.getByText('Your plan is ready.', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Back to latest messages' })).toBeHidden();
});

test('keeps OpenUI form and checklist drafts separate when chats and virtual rows change', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 });
  const card = {
    id: 'plan',
    role: 'model' as const,
    responseFormat: 'live-ui' as const,
    content: [
      fence + 'openui-lang',
      'root = Answer([form, checks])',
      'form = Form("Backup plan", "Plan backups.", [{key: "size", label: "Size", kind: "number"}])',
      'checks = Checklist(["Review files"])',
      fence,
    ].join('\n'),
  };
  const laterTurns = Array.from({ length: 18 }, (_, index) => [
    { id: 'question-' + index, role: 'user' as const, content: 'Details?' },
    { id: 'answer-' + index, role: 'model' as const, content: 'Later answer.\n\n'.repeat(6) },
  ]).flat();
  await openChat(
    page,
    [card, ...laterTurns],
    [{ id: 'second-plan', title: 'Another plan', settings: { modelId }, messages: [card] }],
  );
  const list = page.locator('.chat-message-list-scroller');
  const size = page.getByRole('spinbutton', { name: 'Size' });
  const check = page.getByRole('checkbox', { name: 'Review files' });
  await expect(page.locator('[data-message-id="answer-17"]')).toBeVisible();
  await list.press('Home');
  await size.fill('3.5');
  await check.check();
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await expect(page).toHaveURL('/library');
  await page.locator(`[data-row-key="session:${sessionId}"] a`).click();
  await expect(page).toHaveURL('/chat/' + sessionId);
  await list.press('Home');
  await expect(size).toHaveValue('3.5');
  await expect(check).toBeChecked();
  await list.press('End');
  await expect(size).toHaveCount(0);
  await list.press('Home');
  await expect(size).toHaveValue('3.5');
  await expect(check).toBeChecked();
  await page.locator('[data-row-key="session:second-plan"] a').click();
  await expect(size).toHaveValue('');
  await expect(check).not.toBeChecked();
  await size.fill('10');
  await page.locator(`[data-row-key="session:${sessionId}"] a`).click();
  await expect(page).toHaveURL('/chat/' + sessionId);
  await list.press('Home');
  await expect(size).toHaveValue('3.5');
  await expect(check).toBeChecked();
});

test.describe('touch suggestions', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 740 } });

  test('fills a draft and keeps the reading position when scroll on send is disabled', async ({ page }) => {
    const suggestion = 'Compare recovery times';
    await mockGeminiTextResponses(page, { streamedChunks: ['Recovery takes a few minutes.'] });
    await openChat(
      page,
      [
        { id: 'query', role: 'user', content: 'Compare the options.' },
        { id: 'options', role: 'model', content: 'Consider backups.', suggestions: [suggestion] },
        { id: 'detail', role: 'user', content: 'Explain the options.' },
        { id: 'explanation', role: 'model', content: 'Consider storage capacity.\n\n'.repeat(70) },
      ],
      [],
      { isAutoScrollOnSendEnabled: false },
    );
    const transcript = page.locator('.chat-message-list-scroller');
    await expect(page.locator('[data-message-id="explanation"]')).toBeVisible();
    await transcript.press('Home');
    const jump = page.getByRole('button', { name: 'Back to latest messages' });
    await expect(jump).toBeVisible();
    const fill = page.getByRole('button', { name: 'Fill suggestion into input' });
    const sendSuggestion = page.getByRole('button', { name: suggestion });
    await page.getByRole('button', { name: 'Edit (save only)' }).first().tap();
    await expect(sendSuggestion).toBeDisabled();
    await expect(fill).toBeDisabled();
    await page.getByRole('button', { name: /^Cancel edit(ing)?$/i }).tap();
    await expect(sendSuggestion).toBeEnabled();
    await expect(fill).toHaveCSS('opacity', '1');
    const composer = page.getByLabel('Chat message input');
    await composer.fill('Existing draft');
    await fill.tap();
    await expect(composer).toHaveValue('Existing draft\nCompare recovery times\n');
    await expect(fill).toBeInViewport();
    await composer.fill('');
    const response = page.waitForResponse((res) => res.url().toLowerCase().includes('generatecontent'));
    await sendSuggestion.tap();
    await response;
    await expect(page.getByLabel('Stop generating response')).toBeHidden();
    await expect(fill).toBeInViewport();
    await jump.tap();
    await expect(page.getByText('Recovery takes a few minutes.', { exact: true })).toBeInViewport();
  });
});

test('keeps chat usable next to visuals and files and switches to fullscreen on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockGeminiTextResponses(page, { streamedChunks: ['The follow-up arrived.'] });
  await openChat(page, [
    {
      id: 'files',
      role: 'user',
      content: 'Compare these.',
      files: [
        { id: 'image', name: 'sample.png', type: 'image/png', size: 69, dataUrl: png, uploadState: 'active' },
        {
          id: 'pdf',
          name: 'sample.pdf',
          type: 'application/pdf',
          size: 670,
          dataUrl: makePdfUrl(),
          uploadState: 'active',
        },
      ],
    },
    {
      id: 'visual',
      role: 'model',
      responseFormat: 'live-ui',
      content: [
        fence + 'openui-lang',
        'root = Answer([bars, table], "Backup comparison")',
        'bars = Bars("Capacity", "GB", [{label: "Local", value: 128}, {label: "Cloud", value: 256}])',
        'table = Comparison(["Option", "Size"], [["Local", "128 GB"], ["Cloud", "256 GB"]])',
        fence,
      ].join('\n'),
    },
  ]);

  const composer = page.getByLabel('Chat message input');
  const openVisual = page
    .locator('[data-message-id="visual"]')
    .getByRole('button', { name: 'Open visualization preview' });
  const chartTrigger = openVisual.first();
  await chartTrigger.focus();
  await chartTrigger.press('Enter');
  const dock = page.locator('aside[data-chat-preview]');
  await expect(dock).toBeVisible();
  await expect(dock.getByText('Capacity', { exact: true })).toBeVisible();
  const chatBounds = await page.locator('[data-chat-pane]').boundingBox();
  const dockBounds = await dock.boundingBox();
  expect(chatBounds!.width).toBeGreaterThan(370);
  expect(chatBounds!.x + chatBounds!.width).toBeLessThanOrEqual(dockBounds!.x + 1);

  await composer.fill('What about price?');
  await dock.getByRole('button', { name: 'Close Panel' }).click();
  await expect(dock).toHaveCount(0);
  await expect(chartTrigger).toBeFocused();
  await expect(composer).toHaveValue('What about price?');

  await openVisual.nth(1).click();
  await expect(dock.getByRole('cell', { name: '256 GB' })).toBeVisible();
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByText('The follow-up arrived.')).toBeVisible();
  await expect(dock.getByRole('table')).toBeVisible();

  const imageTrigger = page.getByRole('button', { name: 'Preview · sample.png' });
  await imageTrigger.click();
  await expect(dock.getByRole('img', { name: 'Zoomed view of sample.png' })).toBeVisible();
  await expect(dock).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
  await expect(imageTrigger).toBeFocused();

  const pdfTrigger = page.getByRole('button', { name: 'Preview · sample.pdf' });
  await pdfTrigger.click();
  await expect(dock.getByRole('textbox', { name: 'Page number' })).toHaveValue('1');
  await expect(dock.locator('canvas').first()).toBeVisible({ timeout: 12_000 });
  await dock.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dock).toHaveCount(0);
  await expect(pdfTrigger).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await chartTrigger.click();
  const fullChart = page.getByRole('dialog', { name: 'Visualization preview' });
  await expect(fullChart.getByText('Capacity', { exact: true })).toBeVisible();
  await expect(fullChart).toHaveAttribute('aria-modal', 'true');
  await expect(dock).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(fullChart).toHaveCount(0);
  await expect(chartTrigger).toBeFocused();

  await pdfTrigger.click();
  const fullPdf = page.getByRole('dialog', { name: /sample\.pdf/ });
  await expect(fullPdf.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fullPdf).toHaveCount(0);
  await expect(pdfTrigger).toBeFocused();
});

test('temporarily folds history for a narrow dock and respects manual sidebar changes', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openChat(page, [
    {
      id: 'chart',
      role: 'model',
      responseFormat: 'live-ui',
      content: [
        fence + 'openui-lang',
        'root = Answer([bars])',
        'bars = Bars("Capacity", "GB", [{label: "Disk", value: 128}, {label: "Cloud", value: 256}])',
        fence,
      ].join('\n'),
    },
  ]);
  const open = page.getByRole('button', { name: 'Open visualization preview' });
  const history = page.getByRole('complementary', { name: 'History', exact: true });
  const closeSidebar = history.getByRole('button', { name: 'Close history sidebar' });
  const expand = history.getByRole('button', { name: 'Open history sidebar' });
  const close = page.locator('[data-chat-preview]').getByRole('button', { name: 'Close Panel' });
  await expect(closeSidebar).toBeVisible();
  await open.click();
  await expect.poll(async () => (await page.locator('[data-chat-pane]').boundingBox())!.width).toBeGreaterThan(510);
  await close.click();
  await expect(closeSidebar).toBeVisible();
  await expect(open).toBeFocused();
  await open.click();
  await expect(expand).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(closeSidebar).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('dialog', { name: 'Visualization preview' })).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(close).toBeVisible();
  await expect(expand).toBeVisible();
  await expand.click();
  await page.setViewportSize({ width: 1024, height: 695 });
  await expect.poll(async () => (await history.boundingBox())!.width).toBeGreaterThan(270);
  await closeSidebar.click();
  await close.click();
  await expect(expand).toBeVisible();
  await open.click();
  await close.click();
  await expect(expand).toBeVisible();
});

test('keeps the same reply in view when closing the dock in a long chat', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const paragraph = 'Confirm the pickup location, delivery window and contact details for the order. ';
  const history = Array.from({ length: 20 }, (_, index) => [
    { id: `question-${index + 1}`, role: 'user' as const, content: `Check order ${index + 1}.` },
    {
      id: `answer-${index + 1}`,
      role: 'model' as const,
      content: Array.from({ length: 4 }, () => paragraph.repeat(5).trim()).join('\n\n'),
    },
  ]).flat();
  await openChat(page, [
    ...history,
    { id: 'latest-question', role: 'user', content: 'How much capacity is left?' },
    {
      id: 'visual',
      role: 'model',
      responseFormat: 'live-ui',
      content: [
        fence + 'openui-lang',
        'root = Answer([bars])',
        'bars = Bars("Capacity", "GB", [{label: "Local", value: 128}, {label: "Cloud", value: 256}])',
        fence,
      ].join('\n'),
    },
  ]);
  await page.getByRole('button', { name: 'Open visualization preview' }).click();
  const dock = page.locator('aside[data-chat-preview]');
  await expect(dock.getByText('Capacity', { exact: true })).toBeVisible();

  const scroller = page.locator('.chat-message-list-scroller');
  const reply = page.locator('[data-message-id="answer-18"]');
  const topOffset = () =>
    scroller.evaluate((node) => {
      const row = node.querySelector('[data-message-id="answer-18"]');
      return row ? row.getBoundingClientRect().top - node.getBoundingClientRect().top : null;
    });
  const readingOffset = -90;
  const bounds = (await scroller.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 60);
  await expect
    .poll(async () => {
      const offset = await topOffset();
      if (offset === null) {
        await page.mouse.wheel(0, -Math.round(bounds.height));
        return Infinity;
      }
      const difference = Math.round(offset - readingOffset);
      if (Math.abs(difference) > 2) await page.mouse.wheel(0, difference);
      return Math.abs(difference);
    })
    .toBeLessThanOrEqual(2);

  await dock.getByRole('button', { name: 'Close Panel' }).click();
  await expect(dock).toHaveCount(0);
  await expect(reply).toBeInViewport();
  await expect.poll(async () => Math.abs(((await topOffset()) ?? Infinity) - readingOffset)).toBeLessThanOrEqual(2);
});

test('keeps file navigation and dismissal working after a gallery change', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(page, [
    {
      id: 'gallery',
      role: 'user',
      content: 'Review the attachments.',
      files: [
        { id: 'image', name: 'sample.png', type: 'image/png', size: 69, dataUrl: png, uploadState: 'active' },
        {
          id: 'pdf',
          name: 'sample.pdf',
          type: 'application/pdf',
          size: 670,
          dataUrl: makePdfUrl(),
          uploadState: 'active',
        },
      ],
    },
  ]);

  await page.getByRole('button', { name: 'Preview · sample.png' }).click();
  const dock = page.locator('aside[data-chat-preview]');
  await expect(dock.getByRole('img', { name: 'Zoomed view of sample.png' })).toBeVisible();
  await expect(dock).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(dock.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await expect(dock).toHaveAccessibleName('Preview · sample.pdf');

  await dock.getByTestId('file-preview-prev-btn').click();
  await expect(dock.getByRole('img', { name: 'Zoomed view of sample.png' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
});

test('keeps the selected gallery file when the preview changes between dock and fullscreen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(page, [
    {
      id: 'gallery',
      role: 'user',
      content: 'Review the attachments.',
      files: [
        { id: 'image', name: 'sample.png', type: 'image/png', size: 69, dataUrl: png, uploadState: 'active' },
        {
          id: 'pdf',
          name: 'sample.pdf',
          type: 'application/pdf',
          size: 670,
          dataUrl: makePdfUrl(),
          uploadState: 'active',
        },
      ],
    },
  ]);

  await page.getByRole('button', { name: 'Preview · sample.png' }).click();
  const dock = page.locator('aside[data-chat-preview]');
  await dock.getByTestId('file-preview-next-btn').click();
  await expect(dock.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = page.getByRole('dialog', { name: /sample\.pdf/ });
  await expect(dialog.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await dialog.getByTestId('file-preview-prev-btn').click();
  const imageDialog = page.getByRole('dialog', { name: /sample\.png/ });
  await expect(imageDialog.getByRole('img', { name: 'Zoomed view of sample.png' })).toBeVisible();
  await imageDialog.getByTestId('file-preview-next-btn').click();
  await expect(dialog.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(dock.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await expect(dock).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
});

test('keeps image preview tools inside a narrow desktop panel', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await openChat(page, [
    {
      id: 'image',
      role: 'user',
      content: 'Inspect this image.',
      files: [{ id: 'image', name: 'sample.png', type: 'image/png', size: 69, dataUrl: png, uploadState: 'active' }],
    },
  ]);
  await page.getByRole('button', { name: 'Preview · sample.png' }).click();
  const dock = page.locator('aside[data-chat-preview]');
  await expect(dock.getByTestId('image-export-annotated-btn')).toBeVisible();
  const dockBounds = (await dock.boundingBox())!;
  const tools = await dock.locator('button').all();
  for (const tool of tools) {
    const bounds = (await tool.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(dockBounds.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(dockBounds.x + dockBounds.width);
  }
  await dock.getByRole('button', { name: 'Zoom In', exact: true }).dblclick();
  await expect(dock.getByRole('button', { name: 'Reset View', exact: true })).toHaveText('169%');
  await page.setViewportSize({ width: 320, height: 650 });
  const fullscreen = page.getByRole('dialog', { name: /sample\.png/ });
  await expect(fullscreen.getByRole('button', { name: 'Zoom Out', exact: true })).toBeInViewport({ ratio: 0.99 });
  await expect(fullscreen.getByTestId('image-export-annotated-btn')).toBeInViewport({ ratio: 0.99 });
});

test('closes only the fullscreen table inside a mobile visualization preview', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openChat(page, [
    {
      id: 'visual',
      role: 'model',
      responseFormat: 'live-ui',
      content: [
        fence + 'openui-lang',
        'root = Answer([table])',
        'table = Comparison(["Option", "Size", "Price", "Notes"], [["Local", "128 GB", "$90", "Local backup"], ["Cloud", "256 GB", "$25", "Remote access"]])',
        fence,
      ].join('\n'),
    },
  ]);
  const tableScroll = page.getByRole('table').locator('..');
  await expect(tableScroll).toHaveClass(/fade-mask-x-r/);
  const size = page.getByRole('cell', { name: '128 GB' });
  expect(
    await size.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    }),
  ).toBe(1);
  await page.getByRole('button', { name: 'Open visualization preview' }).click();
  const preview = page.getByRole('dialog', { name: 'Visualization preview' });
  await preview.getByRole('button', { name: 'Open table fullscreen' }).focus();
  await page.keyboard.press('Enter');
  const table = page.locator('[data-table-fullscreen-overlay]');
  await expect(table).toBeVisible();
  await table.getByRole('button', { name: 'Download table' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(table).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-table-fullscreen-overlay]')).toHaveCount(0);
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
});

test('isolates PDF attachments and navigates images with identical contents', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(page, [
    {
      id: 'images',
      role: 'user',
      content: 'Compare these copies.',
      files: ['first', 'second', 'third'].map((name) => ({
        id: name,
        name: `${name}.png`,
        type: 'image/png',
        size: 69,
        dataUrl: png,
        uploadState: 'active',
      })),
    },
    {
      id: 'pdf-message',
      role: 'user',
      content: 'Review this separate document.',
      files: [
        {
          id: 'pdf',
          name: 'separate.pdf',
          type: 'application/pdf',
          size: 670,
          dataUrl: makePdfUrl(),
          uploadState: 'active',
        },
      ],
    },
  ]);
  await page.getByRole('button', { name: 'Preview · separate.pdf' }).click();
  const dock = page.locator('aside[data-chat-preview]');
  await expect(dock.getByRole('textbox', { name: 'Page number' })).toBeVisible();
  await expect(dock.getByTestId('file-preview-prev-btn')).toHaveCount(0);
  await expect(dock.getByTestId('file-preview-next-btn')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Preview · second.png' }).click();
  await expect(dock.getByRole('img', { name: 'Zoomed view of second.png' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(dock.getByRole('img', { name: 'Zoomed view of third.png' })).toBeVisible();
  await expect(dock.getByTestId('file-preview-next-btn')).toBeDisabled();
  await page.keyboard.press('ArrowLeft');
  await expect(dock.getByRole('img', { name: 'Zoomed view of second.png' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
});

test('keeps missing and reordered tool responses on their own cards', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(page, [
    { id: 'answer', role: 'model', content: 'The available reports were checked.' },
    {
      id: 'calls',
      role: 'model',
      content: '',
      isInternalToolMessage: true,
      toolParentMessageId: 'answer',
      apiParts: [
        { functionCall: { id: 'missing', name: 'unfinished_lookup' } },
        { functionCall: { id: 'failed', name: 'failed_lookup' } },
        { functionCall: { id: 'success', name: 'successful_lookup' } },
      ],
    },
    {
      id: 'results',
      role: 'user',
      content: '',
      isInternalToolMessage: true,
      toolParentMessageId: 'answer',
      apiParts: [
        { functionResponse: { id: 'success', name: 'successful_lookup', response: { result: 'Correct report' } } },
        {
          functionResponse: {
            id: 'failed',
            name: 'failed_lookup',
            response: { result: { isError: true, content: [{ type: 'text', text: 'Report lookup failed' }] } },
          },
        },
      ],
    },
  ]);

  const process = page.locator('[data-message-id="answer"] [data-message-process]');
  await expect(process.getByRole('button', { name: /unfinished_lookup.*Cancelled/ })).toBeVisible();
  await expect(process.getByRole('button', { name: /failed_lookup.*Report lookup failed/ })).toBeVisible();
  await expect(process.getByRole('button', { name: /successful_lookup/ })).toBeHidden();
  await process.getByRole('button', { name: 'Tool calls (3)' }).click();
  const success = process.getByRole('button', { name: /successful_lookup.*Done/ });
  await expect(success).toBeVisible();
  await success.click();
  await expect(process.getByText(/Correct report/)).toBeVisible();
});

test('replaces consecutive previews and clears them when switching conversations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openChat(
    page,
    [
      {
        id: 'files',
        role: 'user',
        content: 'Review these pictures.',
        files: ['first', 'second'].map((id) => ({
          id,
          name: `${id}.png`,
          type: 'image/png',
          size: 69,
          dataUrl: png,
          uploadState: 'active',
        })),
      },
    ],
    [
      {
        id: 'other-chat',
        title: 'Another conversation',
        settings: { modelId },
        messages: [{ id: 'other-reply', role: 'model', content: 'A separate conversation.' }],
      },
    ],
  );

  const dock = page.locator('aside[data-chat-preview]');
  await page.getByRole('button', { name: 'Preview · first.png' }).click();
  await expect(dock.getByRole('img', { name: 'Zoomed view of first.png' })).toBeVisible();
  const secondTrigger = page.getByRole('button', { name: 'Preview · second.png' });
  await secondTrigger.click();
  await expect(dock).toHaveCount(1);
  await expect(dock.getByRole('img', { name: 'Zoomed view of second.png' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(secondTrigger).toBeFocused();
  await secondTrigger.click();

  await page.locator('[data-row-key="session:other-chat"] a').click();
  await expect(page.getByText('A separate conversation.', { exact: true })).toBeVisible();
  await expect(dock).toHaveCount(0);
  await page.locator(`[data-row-key="session:${sessionId}"] a`).click();
  await expect(page.getByText('Review these pictures.', { exact: true })).toBeVisible();
  await expect(dock).toHaveCount(0);
});
