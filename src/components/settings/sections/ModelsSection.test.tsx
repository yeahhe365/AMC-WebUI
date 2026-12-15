import { act, type ComponentProps, useState } from 'react';
import { fireEvent, within } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import { ModelsSection } from './ModelsSection';
import type { AppSettings } from '@/types';
describe('ModelsSection', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  const renderModelsSection = async (overrides: Partial<ComponentProps<typeof ModelsSection>> = {}) => {
    await act(async () => {
      renderer.root.render(
        <ModelsSection
          modelId="gemini-3.1-pro-preview"
          availableModels={[{ id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview', isPinned: true }]}
          currentSettings={useSettingsStore.getState().appSettings}
          onUpdateSettings={vi.fn()}
          {...overrides}
        />,
      );
    });
  };

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('opens each detail page from the chat preferences while keeping the editors off the main page', async () => {
    const onNavigate = vi.fn();
    await renderModelsSection({ onNavigate });
    const chat = within(renderer.container);
    fireEvent.click(chat.getByRole('button', { name: /Speech & Voice/ }));
    fireEvent.click(chat.getByRole('button', { name: /Translation/ }));
    fireEvent.click(chat.getByRole('button', { name: 'OpenUI' }));
    expect(onNavigate.mock.calls).toEqual([['voice'], ['translation'], ['liveUi']]);
    expect(
      renderer.container.querySelector(
        '#live-artifacts-prompt-input, #transcription-model-select, #input-translation-model-select',
      ),
    ).toBeNull();
    expect(renderer.container.textContent).not.toContain('Safety Settings');
    expect(renderer.container.textContent).not.toContain('Models Included In Tab Cycle');
    expect(renderer.container.textContent).not.toContain('Manage Providers & Models');
  });

  it('edits and resets the OpenUI prompt in a single update including the old prompt field', async () => {
    const onUpdateSettings = vi.fn();
    const initialSettings = {
      ...useSettingsStore.getState().appSettings,
      liveArtifactsPromptMode: 'inline',
      liveArtifactsSystemPrompts: {
        inline: 'Inline custom openui-lang prompt',
      },
    } as AppSettings;

    const StatefulModelsSection = () => {
      const [settings, setSettings] = useState(initialSettings);
      const handleUpdateSettings = (updates: Partial<AppSettings>) => {
        onUpdateSettings(updates);
        setSettings((previous) => ({ ...previous, ...updates }));
      };

      return (
        <ModelsSection
          modelId="gemini-3.1-pro-preview"
          availableModels={[{ id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview', isPinned: true }]}
          page="liveUi"
          currentSettings={settings}
          onUpdateSettings={handleUpdateSettings}
        />
      );
    };

    await act(async () => {
      renderer.root.render(<StatefulModelsSection />);
    });

    expect(renderer.container.textContent).toContain('OpenUI Prompt');
    expect(renderer.container.querySelector('#live-artifacts-prompt-mode-select')).toBeNull();
    const promptTextarea = renderer.container.querySelector<HTMLTextAreaElement>('#live-artifacts-prompt-input');
    expect(promptTextarea?.value).toBe('Inline custom openui-lang prompt');
    fireEvent.change(promptTextarea!, { target: { value: 'Use concise openui-lang components.' } });
    expect(onUpdateSettings).toHaveBeenCalledTimes(1);
    expect(onUpdateSettings).toHaveBeenCalledWith({
      liveArtifactsSystemPrompt: '',
      liveArtifactsSystemPrompts: { inline: 'Use concise openui-lang components.' },
    });
    fireEvent.click(renderer.container.querySelector('#live-artifacts-prompt-reset')!);
    expect(onUpdateSettings).toHaveBeenLastCalledWith({
      liveArtifactsSystemPrompt: '',
      liveArtifactsSystemPrompts: { inline: '' },
    });
  });

  it('recovers an inactive historical OpenUI draft and applies it once the format is restored', async () => {
    const onUpdateSettings = vi.fn();
    await renderModelsSection({
      page: 'liveUi',
      currentSettings: { ...useSettingsStore.getState().appSettings, liveArtifactsSystemPrompt: 'Old draft' },
      onUpdateSettings,
    });
    const prompt = within(renderer.container).getByLabelText('OpenUI Prompt');
    expect(prompt).toHaveValue('Old draft');
    expect(prompt).toBeInvalid();
    expect(prompt).toHaveAccessibleDescription(/built-in prompt/);
    expect(onUpdateSettings).not.toHaveBeenCalled();
    fireEvent.change(prompt, { target: { value: 'Old draft with openui-lang' } });
    expect(onUpdateSettings).toHaveBeenCalledWith({
      liveArtifactsSystemPrompt: '',
      liveArtifactsSystemPrompts: { inline: 'Old draft with openui-lang' },
    });
  });

  it('keeps an incomplete edit across visits without overwriting the active OpenUI prompt', async () => {
    const onUpdateSettings = vi.fn();
    const currentSettings = {
      ...useSettingsStore.getState().appSettings,
      liveArtifactsSystemPrompts: { inline: 'Use openui-lang' },
    };
    const openEditor = () => renderModelsSection({ page: 'liveUi', currentSettings, onUpdateSettings });
    const view = within(renderer.container);
    await openEditor();
    const prompt = view.getByLabelText('OpenUI Prompt');
    fireEvent.change(prompt, { target: { value: '' } });
    expect(prompt).toHaveValue('');
    fireEvent.change(prompt, { target: { value: 'New draft' } });
    expect(prompt).toBeInvalid();
    expect(prompt).toHaveAccessibleDescription(/saved custom prompt/);
    await renderModelsSection();
    await openEditor();
    expect(view.getByLabelText('OpenUI Prompt')).toHaveValue('New draft');
    fireEvent.click(view.getByRole('button', { name: 'Discard draft' }));
    expect(view.getByLabelText('OpenUI Prompt')).toHaveValue('Use openui-lang');
    expect(view.getByLabelText('OpenUI Prompt')).toBeValid();
    expect(onUpdateSettings).not.toHaveBeenCalled();
  });

  it('loads the built-in OpenUI prompt on the detail page when there is no override', async () => {
    await renderModelsSection({
      page: 'liveUi',
      currentSettings: {
        ...useSettingsStore.getState().appSettings,
        liveArtifactsPromptMode: 'inline',
        liveArtifactsSystemPrompt: '',
        liveArtifactsSystemPrompts: {
          inline: '',
        },
      } as AppSettings,
    });

    await vi.waitFor(() => {
      const promptValue = renderer.container.querySelector<HTMLTextAreaElement>('#live-artifacts-prompt-input')?.value;
      expect(promptValue).toContain('[LiveUI Inline Protocol]');
      expect(promptValue).not.toContain('Current Page Theme');
      expect(promptValue).not.toContain('light theme');
    });
  });

  it('keeps speech and translation controls on separate pages with searchable fields', async () => {
    await renderModelsSection({ page: 'voice' });
    expect(
      renderer.container.querySelector('[data-settings-item="models-transcription-model"]#transcription-model-select'),
    ).not.toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-tts-voice"]#tts-voice-select')).not.toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-translation"]')).toBeNull();

    await renderModelsSection({
      page: 'translation',
      currentSettings: {
        ...useSettingsStore.getState().appSettings,
        translationTargetLanguage: 'Japanese',
        thoughtTranslationTargetLanguage: 'Korean',
      },
    });
    expect(renderer.container.querySelector('#transcription-model-select')).toBeNull();
    expect(renderer.container.querySelector('#translation-target-language-select')?.textContent).toContain('Japanese');
    expect(renderer.container.querySelector('#thought-translation-target-language-select')?.textContent).toContain(
      'Korean',
    );
  });

  it('keeps third-party models out of Gemini translation controls', async () => {
    await renderModelsSection({
      page: 'translation',
      availableModels: [
        { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
        { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol', apiMode: 'third-party' },
      ],
    });
    const trigger = renderer.container.querySelector('#input-translation-model-select');
    fireEvent.click(trigger!);
    expect(document.body.textContent).toContain('Gemini 3 Flash Preview');
    expect(document.body.textContent).not.toContain('GPT-5.6 Sol');
  });

  it('shows only chat controls when a third-party model is selected', async () => {
    await renderModelsSection({
      modelId: 'gpt-5.6-sol',
      isThirdPartyMode: true,
      currentSettings: {
        ...useSettingsStore.getState().appSettings,
        providerId: 'openai',
      },
    });
    expect(renderer.container.textContent).toContain('Default System Prompt');
    expect(renderer.container.textContent).toContain('Temperature');
    expect(renderer.container.textContent).not.toContain('OpenUI');
    expect(renderer.container.textContent).not.toContain('Speech & Voice');
    expect(renderer.container.textContent).not.toContain('Translation');
    expect(renderer.container.querySelector('#top-p-slider, #top-k-slider')).toBeNull();
  });
});
