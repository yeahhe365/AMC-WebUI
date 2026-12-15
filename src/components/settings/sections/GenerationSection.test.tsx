import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import { MediaResolution } from '@/types';
import { GenerationSection } from './GenerationSection';

vi.mock('@/components/modals/TextEditorModal', () => ({
  TextEditorModal: () => null,
}));

describe('GenerationSection', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  const baseSettings = {
    ...useSettingsStore.getState().appSettings,
    mediaResolution: MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED,
  };

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('shows system prompt status and clears the prompt through the current models panel', async () => {
    const onUpdateSetting = vi.fn();

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-3-flash-preview"
          currentSettings={{ ...baseSettings, systemInstruction: 'Stay concise.' }}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    const promptDetails = renderer.container.querySelector<HTMLDetailsElement>(
      '[data-settings-item="models-system-prompt"]',
    )!;
    expect(promptDetails.open).toBe(false);
    fireEvent.click(promptDetails.querySelector('summary')!);
    expect(promptDetails.open).toBe(true);
    const textarea = renderer.container.querySelector<HTMLTextAreaElement>('#system-prompt-input');
    const clearButton = renderer.container.querySelector<HTMLButtonElement>('[aria-label="Clear system prompt"]');
    const expandButton = renderer.container.querySelector<HTMLButtonElement>('[aria-label="Full editor"]');

    expect(renderer.container.textContent).toContain('Enabled');
    expect(textarea?.className).toContain('min-h-[112px]');
    expect(clearButton).not.toBeNull();
    expect(clearButton?.className).toContain('hover:text-[var(--theme-text-danger)]');
    expect(expandButton?.className).toContain('w-8');
    expect(expandButton?.className).toContain('h-8');
    expect(expandButton?.className).toContain('hover:text-[var(--theme-text-link)]');

    await act(async () => {
      clearButton?.click();
    });

    const confirmButton = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find((button) =>
      button.textContent?.includes('Clear'),
    );
    await act(async () => {
      (confirmButton as HTMLButtonElement | undefined)?.click();
    });

    expect(onUpdateSetting).toHaveBeenCalledWith('systemInstruction', '');
    expect(textarea?.value).toBe('');
    expect(renderer.container.textContent).toContain('Not set');
    expect(renderer.container.querySelector<HTMLButtonElement>('[aria-label="Clear system prompt"]')).toBeNull();
  });

  it('commits inline edits on blur even when focus moves to the full editor', async () => {
    const onUpdateSetting = vi.fn();
    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-4-hydrogen"
          currentSettings={baseSettings}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    fireEvent.click(renderer.container.querySelector('[data-settings-item="models-system-prompt"] summary')!);
    const prompt = renderer.container.querySelector<HTMLTextAreaElement>('#system-prompt-input')!;
    const expand = renderer.container.querySelector<HTMLButtonElement>('[aria-label="Full editor"]')!;
    fireEvent.change(prompt, { target: { value: 'Answer in English.' } });
    fireEvent.pointerDown(expand);
    fireEvent.blur(prompt, { relatedTarget: expand });
    expect(onUpdateSetting).toHaveBeenCalledWith('systemInstruction', 'Answer in English.');
  });

  it('applies precise, balanced, and creative presets without rounding a custom temperature', async () => {
    const onUpdateSetting = vi.fn();
    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-4-hydrogen"
          currentSettings={{ ...baseSettings, temperature: 0.65 }}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });
    const presets = renderer.container.querySelectorAll<HTMLButtonElement>(
      '[data-settings-item="models-temperature"] button[aria-pressed]',
    );
    expect(presets).toHaveLength(3);
    expect(renderer.container.querySelector('#temperature-slider')).toHaveValue('0.65');
    for (const preset of presets) {
      expect(preset).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(preset);
    }
    expect(onUpdateSetting.mock.calls).toEqual([
      ['temperature', 0],
      ['temperature', 1],
      ['temperature', 2],
    ]);
  });

  it('does not expose ultra-high in the global media resolution setting', async () => {
    const ultraHighSettings = {
      ...baseSettings,
      mediaResolution: MediaResolution.MEDIA_RESOLUTION_ULTRA_HIGH,
    };

    await act(async () => {
      renderer.root.render(
        <GenerationSection modelId="gemini-2.5-flash" currentSettings={ultraHighSettings} onUpdateSetting={vi.fn()} />,
      );
    });

    expect(renderer.container.textContent).not.toContain('Ultra High');

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-3-flash-preview"
          currentSettings={ultraHighSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.textContent).not.toContain('Ultra High');

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-robotics-er-2-preview"
          currentSettings={ultraHighSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.textContent).not.toContain('Ultra High');
  });

  it('shows numeric parameter values as neutral badges instead of link-colored text', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection modelId="gemini-2.5-flash" currentSettings={baseSettings} onUpdateSetting={vi.fn()} />,
      );
    });

    const monoSpans = Array.from(renderer.container.querySelectorAll('span.font-mono'));
    expect(monoSpans.length).toBeGreaterThanOrEqual(2);
    for (const span of monoSpans) {
      expect(span.className).not.toContain('text-[var(--theme-text-link)]');
      expect(span.className).toContain('tabular-nums');
    }
  });

  it('opens advanced parameters from the generation settings switch', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: false });

    await act(async () => {
      renderer.root.render(
        <GenerationSection modelId="gemini-2.5-flash" currentSettings={baseSettings} onUpdateSetting={vi.fn()} />,
      );
    });

    expect(renderer.container.querySelector('#top-p-slider')).toBeNull();
    expect(renderer.container.querySelector('#top-k-slider')).toBeNull();
    const toggle = renderer.container.querySelector<HTMLInputElement>('#advanced-generation-toggle');
    expect(toggle).not.toBeNull();

    await act(async () => {
      toggle?.click();
    });

    expect(renderer.container.querySelector('#top-p-slider')).not.toBeNull();
    expect(renderer.container.querySelector('#top-k-slider')).not.toBeNull();
  });

  it('renders dedicated speech-to-text info banner for gemini-transcribe-1 without regular sliders', async () => {
    const onUpdateSetting = vi.fn();

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-transcribe-1"
          currentSettings={baseSettings}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Gemini Transcribe is a dedicated speech-to-text model');
    expect(renderer.container.querySelector('#temperature-slider')).toBeNull();
    expect(renderer.container.querySelector('#system-prompt-input')).toBeNull();
  });

  it('renders dedicated speech-to-text info banner for gemini-transcribe-live-1 without regular sliders', async () => {
    const onUpdateSetting = vi.fn();

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-transcribe-live-1"
          currentSettings={baseSettings}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Gemini Live transcription turns microphone audio into text');
    expect(renderer.container.querySelector('#temperature-slider')).toBeNull();
    expect(renderer.container.querySelector('#system-prompt-input')).toBeNull();
  });

  it('hides media resolution, raw mode, and thinking in context for TTS models', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection modelId="gemini-3.8-flash-tts" currentSettings={baseSettings} onUpdateSetting={vi.fn()} />,
      );
    });

    expect(renderer.container.querySelector('#media-resolution-select')).toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-raw-mode"]')).toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-hide-thinking"]')).toBeNull();
  });

  it('updates advanced generation parameters (maxOutputTokens, stopSequences, penalties, seed)', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });
    const onUpdateSetting = vi.fn();

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-2.5-flash"
          currentSettings={{
            ...baseSettings,
            maxOutputTokens: 2048,
            stopSequences: ['STOP', 'END'],
            presencePenalty: 0.5,
            frequencyPenalty: -0.5,
            seed: 42,
          }}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    const maxTokensInput = renderer.container.querySelector<HTMLInputElement>('#max-output-tokens-input');
    const stopSequencesInput = renderer.container.querySelector<HTMLInputElement>('#stop-sequences-input');
    const presenceSlider = renderer.container.querySelector<HTMLInputElement>('#presence-penalty-slider');
    const frequencySlider = renderer.container.querySelector<HTMLInputElement>('#frequency-penalty-slider');
    const seedInput = renderer.container.querySelector<HTMLInputElement>('#seed-input');

    expect(maxTokensInput?.value).toBe('2048');
    expect(maxTokensInput?.validity.stepMismatch).toBe(false);
    expect(stopSequencesInput?.value).toBe('STOP, END');
    expect(presenceSlider?.value).toBe('0.5');
    expect(frequencySlider?.value).toBe('-0.5');
    expect(seedInput?.value).toBe('42');

    // Test updating maxOutputTokens
    await act(async () => {
      fireEvent.change(maxTokensInput!, { target: { value: '4096' } });
    });
    expect(onUpdateSetting).toHaveBeenCalledWith('maxOutputTokens', 4096);

    // Test updating stopSequences on blur
    await act(async () => {
      fireEvent.change(stopSequencesInput!, { target: { value: 'User:, Assistant:' } });
      fireEvent.blur(stopSequencesInput!);
    });
    expect(onUpdateSetting).toHaveBeenCalledWith('stopSequences', ['User:', 'Assistant:']);

    // Test updating seed
    await act(async () => {
      fireEvent.change(seedInput!, { target: { value: '100' } });
    });
    expect(onUpdateSetting).toHaveBeenCalledWith('seed', 100);
  });

  it('renders advanced generation parameters in third-party mode', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          isThirdPartyMode={true}
          modelId="gpt-4o"
          currentSettings={baseSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('#top-k-slider')).not.toBeNull();
    expect(renderer.container.querySelector('#max-output-tokens-input')).not.toBeNull();
    expect(renderer.container.querySelector('#stop-sequences-input')).not.toBeNull();
    expect(renderer.container.querySelector('#presence-penalty-slider')).not.toBeNull();
    expect(renderer.container.querySelector('#frequency-penalty-slider')).not.toBeNull();
    expect(renderer.container.querySelector('#seed-input')).not.toBeNull();
    // Gemini-only media resolution and raw mode are hidden in third-party mode
    expect(renderer.container.querySelector('#media-resolution-select')).toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-raw-mode"]')).toBeNull();
  });

  it('hides raw mode toggle for models that ban model turn prefill', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          isThirdPartyMode={false}
          modelId="gemini-3.6-flash"
          currentSettings={baseSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-settings-item="models-raw-mode"]')).toBeNull();
  });

  it('hides thinking context toggles for models that do not support thinking level', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          isThirdPartyMode={false}
          modelId="gemini-2.5-flash"
          currentSettings={baseSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-settings-item="models-hide-thinking"]')).toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-always-keep-thinking"]')).toBeNull();
  });

  it('shows thinking context toggles for models that support thinking level', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: true });

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          isThirdPartyMode={false}
          modelId="gemini-3-pro-preview"
          currentSettings={baseSettings}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-settings-item="models-hide-thinking"]')).not.toBeNull();
    expect(renderer.container.querySelector('[data-settings-item="models-always-keep-thinking"]')).not.toBeNull();
  });

  it('renders auto-title style preference controls when enabled', async () => {
    const onUpdateSetting = vi.fn();

    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-2.5-flash"
          currentSettings={{
            ...baseSettings,
            isAutoTitleEnabled: true,
            autoTitleIncludeEmoji: true,
            autoTitleLength: 'standard',
            autoTitleCustomPrompt: 'No questions',
          }}
          onUpdateSetting={onUpdateSetting}
        />,
      );
    });

    const autoTitleCard = renderer.container.querySelector<HTMLDetailsElement>(
      '[data-settings-item="models-auto-title"]',
    )!;
    expect(autoTitleCard.open).toBe(false);
    fireEvent.click(autoTitleCard.querySelector('summary')!);
    expect(autoTitleCard.open).toBe(true);
    expect(autoTitleCard?.textContent).toContain('Session Auto-Titling');

    const emojiToggle = renderer.container.querySelector<HTMLButtonElement>(
      '[data-settings-item="models-auto-title-emoji"] [role="switch"]',
    );
    expect(emojiToggle).not.toBeNull();
    expect(emojiToggle).toHaveAttribute('aria-checked', 'true');

    const lengthTrigger = renderer.container.querySelector<HTMLButtonElement>('#auto-title-length-select');
    expect(lengthTrigger).not.toBeNull();
    expect(lengthTrigger?.textContent).toContain('Standard');

    const promptInput = renderer.container.querySelector<HTMLTextAreaElement>('#auto-title-custom-prompt');
    expect(promptInput).not.toBeNull();
    expect(promptInput?.value).toBe('No questions');

    await act(async () => {
      fireEvent.click(emojiToggle!);
    });
    expect(onUpdateSetting).toHaveBeenCalledWith('autoTitleIncludeEmoji', false);

    await act(async () => {
      fireEvent.change(promptInput!, { target: { value: 'New Rule' } });
    });
    expect(onUpdateSetting).toHaveBeenCalledWith('autoTitleCustomPrompt', 'New Rule');
  });

  it('hides child title style controls when auto-titling is disabled', async () => {
    await act(async () => {
      renderer.root.render(
        <GenerationSection
          modelId="gemini-2.5-flash"
          currentSettings={{
            ...baseSettings,
            isAutoTitleEnabled: false,
          }}
          onUpdateSetting={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[data-settings-item="models-auto-title-emoji"]')).toBeNull();
    expect(renderer.container.querySelector('#auto-title-length-select')).toBeNull();
    expect(renderer.container.querySelector('#auto-title-custom-prompt')).toBeNull();
  });
});
