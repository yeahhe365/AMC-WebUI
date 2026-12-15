import { expect, test } from '@playwright/test';

import { seedAppState } from './helpers/appHarness';

const SESSION_ID = 'settings-model-selector-session';

test('editing the system prompt still persists when switching to models and selecting a model', async ({ page }) => {
  await seedAppState(page, {
    session: {
      id: SESSION_ID,
      title: 'Settings model selector',
      messages: [],
      settings: {
        modelId: 'gemini-3-flash-preview',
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
    appSettings: {
      useCustomApiConfig: true,
      apiKey: 'e2e-key',
      isStreamingEnabled: false,
      language: 'en',
    },
  });

  await page.goto(`/chat/${SESSION_ID}`);

  await page
    .getByRole('complementary', { name: 'History', exact: true })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();

  await page.getByRole('tab', { name: 'Chat & input' }).click();
  await page.locator('[data-settings-item="models-system-prompt"] > summary').click();

  const textarea = page.locator('#system-prompt-input');
  await expect(textarea).toBeVisible();
  await textarea.click();
  await textarea.fill('Persist this prompt while selecting a model');

  await page.getByRole('tab', { name: 'General', exact: true }).click();
  await page.getByTestId('settings-change-model-button').click();
  const targetButton = page.getByTestId('settings-model-option-gemini-native:gemma-4-31b-it');

  await targetButton.scrollIntoViewIfNeeded();
  await targetButton.click();

  await expect(page.getByTestId('settings-default-model-name')).toContainText('Gemma 4 31B IT');
  await expect(page.getByTestId('settings-change-model-button')).toContainText('New chat model');

  await page.getByRole('tab', { name: 'Chat & input' }).click();
  await expect(textarea).toHaveValue('Persist this prompt while selecting a model');

  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page
    .getByRole('complementary', { name: 'History', exact: true })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();

  await expect(textarea).toHaveValue('Persist this prompt while selecting a model');
  await page.getByRole('tab', { name: 'General', exact: true }).click();
  await expect(page.getByTestId('settings-default-model-name')).toContainText('Gemma 4 31B IT');
  await expect(page.getByTestId('settings-change-model-button')).toContainText('New chat model');

  await page.getByTestId('settings-change-model-button').click();
  await expect(page.getByTestId('settings-model-option-gemini-native:gemma-4-31b-it')).toContainText(
    'New chat default',
  );
});

test('Escape saves active generation drafts only when the settings dialog closes', async ({ page }) => {
  await seedAppState(page, { appSettings: { language: 'en', stopSequences: ['END,STOP'] } });
  await page.goto('/');
  const openSettings = page
    .getByRole('complementary', { name: 'History', exact: true })
    .getByRole('button', { name: 'Settings', exact: true });
  await openSettings.click();
  await page.getByRole('tab', { name: 'Chat & input' }).click();
  await page.locator('[data-settings-item="models-system-prompt"] > summary').click();

  const prompt = page.locator('#system-prompt-input');
  await page.getByRole('button', { name: 'Full editor' }).click();
  const saveEditor = page.getByRole('button', { name: 'Save & Close' });
  await expect(saveEditor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(saveEditor).not.toBeAttached();
  await expect(prompt).toBeVisible();
  await prompt.fill('Answer in Chinese.');
  await prompt.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(prompt).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(prompt).not.toBeAttached();

  await openSettings.click();
  await expect(prompt).toHaveValue('Answer in Chinese.');
  await page.getByRole('switch', { name: 'Advanced Mode' }).press('Space');
  const stops = page.locator('#stop-sequences-input');
  await stops.focus();
  await page.keyboard.press('Escape');
  await expect(stops).not.toBeAttached();

  await openSettings.click();
  // An untouched imported sequence can itself contain a comma.
  await expect(stops).toHaveValue('END,STOP');
  await stops.fill('STOP, END');
  await page.keyboard.press('Escape');
  await expect(stops).not.toBeAttached();
  await openSettings.click();
  await expect(stops).toHaveValue('STOP, END');
});

test('workspace settings content does not expose a horizontal scrollbar', async ({ page }) => {
  await seedAppState(page, {
    appSettings: {
      language: 'en',
    },
  });

  await page.goto('/');

  await page
    .getByRole('complementary', { name: 'History', exact: true })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();

  await page.getByRole('tab', { name: 'Appearance & notifications' }).click();

  // <main> 的第一个子元素是标题栏，不是滚动容器；滚动容器是它的兄弟节点。
  // 按角色定位（main 内唯一的 overflow-y-auto 区域），不要依赖子元素顺序。
  const settingsScroller = page.locator('main > div.overflow-y-auto').first();

  await expect.poll(() => settingsScroller.evaluate((element) => getComputedStyle(element).overflowX)).toBe('hidden');
});
