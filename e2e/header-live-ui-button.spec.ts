import { expect, test } from '@playwright/test';
import { mockGeminiTextResponses, seedAppState } from './helpers/appHarness';

test.describe('narrow chat header', () => {
  test.use({ viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });

  test('keeps the model legible and secondary actions reachable on a touch screen', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'documentPictureInPicture', { value: {} });
    });
    await seedAppState(page, { appSettings: { language: 'zh', modelId: 'gemini-4-hydrogen' } });
    await page.goto('/');

    const header = page.locator('[data-chat-pane] > header');
    const label = header.getByText('4 Hydrogen', { exact: true });
    await expect(label).toBeVisible();
    expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const height = await header.evaluate((el) => el.clientHeight);
    await label.tap();
    await page.getByRole('combobox', { name: '搜索模型…' }).fill('gemma-4-26b-a4b-it');
    await page.getByRole('option', { name: /Gemma 4 26B A4B IT/ }).tap();
    const longLabel = header.getByText('Gemma 4 26B A4B IT', { exact: true });
    await expect(longLabel).toBeVisible();
    expect(
      await longLabel.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    expect(await header.evaluate((el) => el.clientHeight)).toBe(height);
    await expect(header.getByRole('button', { name: /开启当前对话的 OpenUI/ })).toBeInViewport({ ratio: 1 });
    await expect(header.getByRole('link', { name: '开始新的聊天会话' })).toBeInViewport({ ratio: 1 });

    const more = header.getByRole('button', { name: '更多聊天操作' });
    await more.tap();
    await expect(page.getByRole('menuitem', { name: '进入画中画' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
    await more.tap();
    await page.getByRole('menuitem', { name: '预设场景' }).tap();
    const dialog = page.getByRole('dialog', { name: '预设场景' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(more).toBeFocused();

    const scenarios = header.getByRole('button', { name: '预设场景' });
    const pip = header.getByRole('button', { name: '进入画中画' });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(more).toBeInViewport({ ratio: 1 });
    await expect(scenarios).toBeHidden();
    await expect(pip).toBeHidden();

    await page.setViewportSize({ width: 480, height: 844 });
    await expect(more).toBeHidden();
    await expect(scenarios).toBeVisible();
    await expect(pip).toBeVisible();

    await scenarios.tap();
    await expect(dialog).toBeVisible();
    await page.setViewportSize({ width: 479, height: 844 });
    await expect(header.locator('button[aria-label="更多聊天操作"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(more).toBeFocused();
  });
});

test('OpenUI toggles on from an edge tap after hover', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const liveArtifactsButton = page.getByRole('button', {
    name: /Enable OpenUI for this chat|开启当前对话的 OpenUI/,
  });

  await expect(liveArtifactsButton).toBeVisible();

  const box = await liveArtifactsButton.boundingBox();
  expect(box).not.toBeNull();

  if (!box) {
    return;
  }

  const centerY = box.y + box.height / 2;

  // Hover first so any hover-state transform is active, then tap near the edge.
  // Keep a small inset to avoid device-pixel rounding pushing the click outside.
  await page.mouse.move(box.x + box.width / 2, centerY);
  await page.waitForTimeout(50);
  await page.mouse.move(box.x + box.width - 2, centerY);
  await page.mouse.down();
  await page.waitForTimeout(20);
  await page.mouse.up();

  await expect(
    page.getByRole('button', {
      name: /Disable OpenUI for this chat|关闭当前对话的 OpenUI/,
    }),
  ).toBeVisible();
});

test('uses OpenUI for both modes and renders retired artifacts as source', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sourceText = 'Local: daily copy. Cloud: weekly copy.';
  const oldHtml = '<section><h2>Retired card</h2></section>';
  const layoutDirective = 'Organize the text supplied in the latest user turn';
  const requests: { userText: string; systemInstruction: string }[] = [];
  await mockGeminiTextResponses(page, {
    streamedChunks: (request) => {
      const payload = request.postDataJSON();
      const userText = payload.contents.at(-1).parts[0].text;
      const systemInstruction =
        payload.systemInstruction?.parts?.map(({ text }: { text: string }) => text).join('') ?? '';
      requests.push({ userText, systemInstruction });

      if (userText === 'Compare both options') {
        return [
          '```openui-lang\nroot = Answer([table, tasks, next], "Backup options", "Local storage gives you more control.")\n',
          'table = Comparison(["Option", "Strength"], [["Local", "Privacy"], ["Cloud", "Sharing"]])\n',
          'tasks = Checklist(["Check version history"])\n',
          'next = FollowUp("Explain the tradeoffs", "Explain the privacy tradeoffs.")\n```',
        ];
      }
      if (userText.includes('Explain the privacy tradeoffs.')) {
        return [
          '```openui-lang\nroot = Answer([intro, privacy, steps], "Choose a backup location")\n',
          'intro = Text("Local keeps files on your device.")\n',
          'privacy = KeyPoints("Privacy trade-offs", ["Local storage stays under your control.", "Cloud storage puts a copy off-site."])\n',
          'steps = Flow(["Choose a location", "Restore a sample file"])\n```',
        ];
      }
      if (userText === sourceText) {
        return [
          '```openui-lang\nroot = Answer([summary, form], "Backup card")\n',
          'summary = Text("Local: daily copy. Cloud: weekly copy.")\n',
          'form = Form("Backup plan", "Propose a plan for the submitted location.", [{key: "location", label: "Location", kind: "text", required: true}], "Plan backup")\n```',
        ];
      }
      if (userText.includes('Propose a plan for the submitted location.')) {
        return ['```openui-lang\nroot = Answer([Text("Your plan is ready.")])\n```'];
      }
      if (userText === 'Use plain Markdown again') return ['**Back to ordinary Markdown.**'];
      return ['**Ordinary Markdown reply.**'];
    },
  });
  await seedAppState(page, {
    additionalSessions: [
      {
        id: 'old-html-artifact',
        title: 'Archived HTML',
        settings: { modelId: 'gemini-4-hydrogen', isHtmlFormattingEnabled: true },
        messages: [{ id: 'old-model', role: 'model', responseFormat: 'live-html', content: oldHtml }],
      },
    ],
    appSettings: {
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isStreamingEnabled: true,
      isAutoTitleEnabled: false,
      isSuggestionsEnabled: false,
      liveArtifactsSystemPrompt: 'Legacy HTML instructions',
      language: 'en',
    },
  });
  await page.goto('/');

  const input = page.getByLabel('Chat message input');
  const enable = page.getByRole('button', { name: 'Enable OpenUI for this chat', exact: true });
  const disable = page.getByRole('button', { name: 'Disable OpenUI for this chat', exact: true });
  const layoutChip = page.getByTestId('organize-info-chip');
  const answers = page.locator('[data-openui-answer]');
  const send = async (text: string) => {
    await input.fill(text);
    await page.getByLabel('Send message').click();
  };

  await expect(enable).toHaveAttribute('aria-pressed', 'false');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'false');
  await send('Plain question');
  await expect(page.locator('strong', { hasText: 'Ordinary Markdown reply.' })).toBeVisible();
  await expect(answers).toHaveCount(0);
  await page.waitForURL(/\/chat\//);
  const originalChat = new URL(page.url()).pathname;

  await enable.click();
  await expect(disable).toHaveAttribute('aria-pressed', 'true');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'false');
  await send('Compare both options');

  await expect(answers.getByRole('heading', { name: 'Backup options' })).toBeVisible();
  await expect(answers.getByText('Local storage gives you more control.')).toBeVisible();
  const table = answers.getByRole('table');
  await expect(table.locator('thead')).toHaveClass('openui-table-header');
  await expect(table.getByRole('columnheader', { name: 'Strength' })).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Privacy' })).toBeVisible();
  const checklistItem = answers.getByRole('checkbox', { name: 'Check version history' });
  await checklistItem.check();
  await expect(checklistItem).toBeChecked();
  await answers.getByRole('button', { name: 'Explain the tradeoffs' }).click();
  await expect(answers.getByText('Local keeps files on your device.')).toBeVisible();
  const guide = answers.filter({ has: page.getByRole('heading', { name: 'Choose a backup location' }) });
  await expect(guide.getByRole('heading', { name: 'Privacy trade-offs' })).toBeVisible();
  await expect(guide.locator('.openui-step-item')).toHaveCount(2);
  await expect(guide.getByRole('listitem').filter({ hasText: 'Restore a sample file' })).toBeVisible();

  const newChat = page.getByRole('navigation').getByRole('link', { name: 'Start a new chat session', exact: true });
  await newChat.click();
  await expect(page).not.toHaveURL(originalChat);
  await expect(enable).toHaveAttribute('aria-pressed', 'false');
  await expect(answers).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(originalChat);
  await expect(disable).toHaveAttribute('aria-pressed', 'true');
  await expect(answers.getByRole('heading', { name: 'Backup options' })).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Privacy' })).toBeVisible();
  await expect(guide.getByRole('heading', { name: 'Privacy trade-offs' })).toBeVisible();
  const strengthHeader = table.getByRole('columnheader', { name: 'Strength' });
  await expect(async () => {
    await strengthHeader.scrollIntoViewIfNeeded();
    await expect(strengthHeader).toBeInViewport({ ratio: 1, timeout: 750 });
  }).toPass({ timeout: 5_000 });
  await expect(answers.filter({ has: page.getByRole('table') }).getByRole('list')).toHaveCSS('list-style-type', 'none');
  const steps = guide.locator('.openui-steps-container');
  await steps.scrollIntoViewIfNeeded();
  await expect(steps).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await layoutChip.click();
  await expect(disable).toHaveAttribute('aria-pressed', 'true');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'true');
  await expect(input).toHaveAttribute('placeholder', /Paste or enter text/);
  await send(sourceText);
  const organizedReply = answers.filter({ has: page.getByRole('heading', { name: 'Backup card' }) });
  await expect(page.locator('[data-message-role="user"]').getByText(sourceText, { exact: true })).toBeVisible();
  await expect(organizedReply.getByText(sourceText)).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByLabel('Stop generating response')).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(disable).toHaveAttribute('aria-pressed', 'true');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'true');
  await organizedReply.getByLabel('Location').fill('NAS');
  await organizedReply.getByRole('button', { name: 'Plan backup' }).click();
  await expect(answers.getByText('Your plan is ready.')).toBeVisible();
  await expect(page.getByLabel('Stop generating response')).toBeHidden();
  await disable.click();
  await expect(enable).toHaveAttribute('aria-pressed', 'false');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'false');
  await layoutChip.click();
  await expect(disable).toHaveAttribute('aria-pressed', 'true');
  await layoutChip.click();
  await expect(enable).toHaveAttribute('aria-pressed', 'false');
  await expect(layoutChip).toHaveAttribute('aria-pressed', 'false');
  await send('Use plain Markdown again');
  const markdownReply = page.locator('strong', { hasText: 'Back to ordinary Markdown.' });
  const jumpToLatest = page.getByRole('button', { name: 'Back to latest messages' });
  await expect.poll(() => requests.length).toBe(6);
  await expect(page.getByLabel('Stop generating response')).toBeHidden();
  if (await jumpToLatest.isVisible()) await jumpToLatest.click();
  await expect(markdownReply).toBeVisible();
  await expect(table.getByRole('cell', { name: 'Privacy' })).toBeVisible();
  await expect(organizedReply.getByRole('heading', { name: 'Backup card' })).toBeVisible();

  expect(requests).toHaveLength(6);
  expect(requests[0].userText).toBe('Plain question');
  expect(requests[0].systemInstruction).not.toContain('openui-lang');
  expect(requests[1].userText).toBe('Compare both options');
  expect(requests[1].systemInstruction).toContain('openui-lang');
  expect(requests[1].systemInstruction).not.toContain('Legacy HTML instructions');
  expect(requests[2].userText).toContain('Explain the tradeoffs');
  expect(requests[2].userText).toContain('Explain the privacy tradeoffs.');
  expect(requests[3].userText).toBe(sourceText);
  expect(requests[3].systemInstruction).toContain(layoutDirective);
  expect(requests[3].systemInstruction).toContain('openui-lang');
  expect(requests[3].systemInstruction).not.toContain('Legacy HTML instructions');
  expect(requests[4].userText).toContain('"location": "NAS"');
  expect(requests[4].systemInstruction).not.toContain(layoutDirective);
  expect(requests[5].systemInstruction).toContain('ordinary Markdown');
  expect(requests[5].systemInstruction).not.toContain('openui-lang');
  expect(requests[5].userText).toBe('Use plain Markdown again');

  await page.goto('/chat/old-html-artifact');
  await expect(enable).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-message-role="model"] pre code')).toHaveText(oldHtml);
  await expect(page.getByRole('heading', { name: 'Retired card' })).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
});
