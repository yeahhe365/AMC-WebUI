import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupStoreStateReset } from '@/test/stores/reset';
import { expectNoModelBadges } from '@/test/model-selector/assertions';
import { ModelListView } from './ModelListView';

describe('ModelListView', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders a searchable model list without extra badges or section labels', () => {
    act(() => {
      renderer.root.render(
        <ModelListView
          availableModels={[
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', isPinned: true },
            { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT' },
            { id: 'gemini-3-pro-image', name: 'Gemini 3 Pro Image Preview' },
          ]}
          onSelectModel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.querySelector('[role="combobox"]')).toBeInTheDocument();
    expect(renderer.container.textContent).toContain('Gemini 3 Pro Image Preview');
    expect(renderer.container.textContent).toContain('Gemma 4 31B IT');
    expectNoModelBadges(renderer.container);
    expect(renderer.container.textContent).not.toContain('Pinned');
    expect(renderer.container.textContent).not.toContain('Speech');
  });

  it('groups provider-tagged models and reports the selected provider', () => {
    const onSelectModel = vi.fn();

    act(() => {
      renderer.root.render(
        <ModelListView
          availableModels={[
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
            {
              id: 'gpt-5.6-sol',
              name: 'GPT-5.6 Sol',
              apiMode: 'third-party',
              providerId: 'office',
              connectionName: 'Office',
            },
          ]}
          onSelectModel={onSelectModel}
        />,
      );
    });

    const geminiSection = renderer.container.querySelector('[data-provider-section="gemini-native"]');
    const openaiSection = renderer.container.querySelector('[data-provider-section="third-party"]');

    expect(geminiSection?.textContent).toContain('Gemini');
    expect(geminiSection?.textContent).toContain('Gemini 3 Flash Preview');
    expect(openaiSection?.textContent).toContain('Office');
    expect(openaiSection?.textContent).toContain('GPT-5.6 Sol');

    act(() => {
      renderer.container
        .querySelector('[data-testid="settings-model-option-office:gpt-5.6-sol"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onSelectModel).toHaveBeenCalledWith(expect.objectContaining({ id: 'gpt-5.6-sol', providerId: 'office' }));
  });

  it('labels the selected model with the new chat default badge', () => {
    const model = { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview' };
    act(() => {
      renderer.root.render(<ModelListView availableModels={[model]} selectedModel={model} onSelectModel={vi.fn()} />);
    });

    expect(renderer.container.textContent).toContain('New chat default');
    expect(renderer.container.textContent).not.toContain('Active');
  });

  it('does not select an unavailable third-party model', () => {
    const onSelectModel = vi.fn();

    act(() => {
      renderer.root.render(
        <ModelListView
          availableModels={[
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
            {
              id: 'old-model',
              name: 'Old Model',
              apiMode: 'third-party',
              providerId: 'removed',
              connectionName: 'Removed',
              unavailable: true,
            },
          ]}
          onSelectModel={onSelectModel}
        />,
      );
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="settings-model-option-removed:old-model"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onSelectModel).not.toHaveBeenCalled();
  });

  it('only keeps the hidden model on the selected connection when multiple providers offer the same id', () => {
    const selectedModel = {
      id: 'gemini-hidden',
      name: 'Selected model',
      visibleInSelector: false,
      apiMode: 'third-party' as const,
      providerId: 'one',
    };
    act(() => {
      renderer.root.render(
        <ModelListView
          availableModels={[selectedModel, { ...selectedModel, providerId: 'two', name: 'Hidden Model' }]}
          selectedModel={selectedModel}
          onSelectModel={vi.fn()}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Selected model');
    expect(renderer.container.textContent).not.toContain('Hidden Model');
  });
});
