import { act } from 'react';
import { fireEvent, within } from '@testing-library/react';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { setupTestRenderer } from '@/test/render/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModelOption } from '@/types';
import { ModelPicker } from './ModelPicker';
import { expectNoModelBadges } from '@/test/model-selector/assertions';

const renderPicker = ({
  models,
  selectedId,
  compact,
  onSelect = vi.fn(),
}: {
  models: ModelOption[];
  selectedId: string;
  compact?: boolean;
  onSelect?: (modelId: string) => void;
}) => (
  <ModelPicker
    models={models}
    selectedId={selectedId}
    compact={compact}
    onSelect={onSelect}
    renderTrigger={({ isOpen, onTriggerClick, selectedModel }) => (
      <button type="button" data-testid="model-picker-trigger" aria-expanded={isOpen} onClick={onTriggerClick}>
        {selectedModel?.name ?? 'Select model'}
      </button>
    )}
  />
);

describe('ModelPicker behavior', () => {
  const renderer = setupTestRenderer();

  const models: ModelOption[] = [
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', isPinned: true },
    { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT' },
    { id: 'gemini-3.8-flash-tts', name: 'Gemini 3.8 Flash TTS' },
    { id: 'gemini-3-pro-image', name: 'Gemini 3 Pro Image Preview' },
  ];

  afterEach(() => {
    act(() => useProviderUiStore.getState().resetProviderUiState());
    vi.clearAllMocks();
  });

  it.each([true, false])('shows only the last test for each provider and model (compact %s)', (compact) => {
    const modelId = 'gemini-shared';
    const provider = { apiMode: 'third-party', providerId: 'conn-a' } as const;
    const ui = useProviderUiStore.getState();
    ui.setGeminiTestResult({ modelId, status: 'partial', grade: null, latencyMs: null, message: null });
    ui.setGeminiTestResult(null);
    const test = {
      connectionId: 'conn-a',
      modelId,
      status: 'success',
      grade: 'normal',
      latencyMs: 1280,
      timestamp: 1,
    } as const;
    ui.setConnectionHealthResult('conn-a', test);
    ui.setModelProbeResult('conn-a', 'unrelated', test);
    ui.setModelProbeResult('conn-b', modelId, { status: 'skipped' });
    renderer.render(
      renderPicker({
        models: [
          { id: modelId, name: 'Native', apiMode: 'gemini-native', providerId: 'gemini-native' },
          { id: modelId, name: 'First', ...provider },
          { id: 'unrelated', name: 'Unrelated', ...provider },
          { id: modelId, name: 'Second', ...provider, providerId: 'conn-b' },
          { id: modelId, name: 'Orphan', apiMode: 'third-party' },
        ],
        selectedId: modelId,
        compact,
      }),
    );
    const view = within(renderer.container);
    act(() => view.getByTestId('model-picker-trigger').click());
    const option = (name: string) => view.getByRole('option', { name: new RegExp(name) });
    expect(option('Native')).toHaveAccessibleName(/Some keys passed the last test/);
    expect(option('First')).toHaveAccessibleName(/Last test passed\s*· 1\.28s/);
    expect(option('Second')).toHaveAccessibleName(/Last test skipped/);
    expect(option('Unrelated')).not.toHaveTextContent(/test/i);
    expect(option('Orphan')).not.toHaveTextContent(/test/i);

    act(() =>
      ui.setModelProbeResult('conn-a', modelId, {
        ...test,
        timestamp: 2,
        status: 'error',
        grade: 'error',
        latencyMs: 81,
        errorMessage: 'private provider response',
      }),
    );
    expect(option('First')).toHaveAccessibleName(/Last test failed\s*· 81ms/);
    expect(renderer.container).not.toHaveTextContent('private provider response');
    act(() => ui.invalidateConnectionProbes('conn-a'));
    expect(option('First')).not.toHaveTextContent(/test/i);
    expect(option('Native')).toHaveTextContent(/Some keys passed/);
  });

  it('renders a plain model list without search, badges, or section labels', () => {
    act(() => {
      renderer.root.render(renderPicker({ models, selectedId: 'gemini-3-flash-preview' }));
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(renderer.container.querySelector('input[placeholder="Search models..."]')).toBeNull();
    expectNoModelBadges(renderer.container);
    expect(renderer.container.querySelector('[data-provider-section="gemini-native"]')).toBeNull();
    expect(renderer.container.querySelector('[data-provider-section="openai-compatible"]')).toBeNull();
    expect(renderer.container.textContent).not.toContain('Pinned');
    expect(renderer.container.textContent).not.toContain('Speech');
    expect(renderer.container.textContent).toContain('Gemini 3.8 Flash TTS');
  });

  it('groups models by provider when provider metadata is available', () => {
    act(() => {
      renderer.root.render(
        renderPicker({
          models: [
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
            { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol', apiMode: 'third-party' },
          ],
          selectedId: 'gemini-3-flash-preview',
        }),
      );
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const geminiSection = renderer.container.querySelector('[data-provider-section="gemini-native"]');
    const openaiSection = renderer.container.querySelector('[data-provider-section="third-party"]');

    expect(geminiSection?.textContent).toContain('Gemini');
    expect(geminiSection?.textContent).toContain('Gemini 3 Flash Preview');
    // Third-party models render under the converged Third-Party section label.
    expect(openaiSection?.textContent).toContain('Third-Party');
    expect(openaiSection?.textContent).toContain('GPT-5.6 Sol');
  });

  it('supports keyboard navigation through model options', () => {
    const onSelect = vi.fn();

    act(() => {
      renderer.root.render(renderPicker({ models, selectedId: 'gemini-3-flash-preview', onSelect }));
    });

    const trigger = renderer.container.querySelector<HTMLButtonElement>('[data-testid="model-picker-trigger"]');

    act(() => {
      trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    expect(onSelect).toHaveBeenCalledWith('gemma-4-31b-it', undefined);
    expect(renderer.container.querySelector('[role="listbox"]')).toBeNull();
  });

  it.each(['ArrowUp', 'ArrowDown', 'Enter', 'Escape'])('leaves %s to the IME in model search', (key) => {
    const onSelect = vi.fn();
    renderer.render(renderPicker({ compact: true, models, selectedId: models[1].id, onSelect }));
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'gemini' } });
    const active = search.getAttribute('aria-activedescendant');

    expect(fireEvent.keyDown(search, { key, isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(search, { key, isComposing: false, keyCode: 229 })).toBe(true);
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute('aria-activedescendant', active);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(models[0].id, undefined);
  });

  it('previews and confirms the first available search result even when providers share a model ID', () => {
    const onSelect = vi.fn();
    renderer.render(
      renderPicker({
        compact: true,
        models: [
          ...models,
          { id: 'shared', name: 'First', apiMode: 'third-party', providerId: 'a', unavailable: true },
          { id: 'shared', name: 'Second', apiMode: 'third-party', providerId: 'b' },
        ],
        selectedId: 'gemini-3-flash-preview',
        onSelect,
      }),
    );
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'shared' } });

    const [unavailable, available] = view.getAllByRole('option');
    expect(unavailable).toBeDisabled();
    expect(search).toHaveAttribute('aria-activedescendant', available.id);
    expect(view.getByTestId('model-detail-card')).toHaveTextContent('Second');
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('shared', 'b');
  });

  it('keeps the distinguishing model ID when a search leaves just one version', () => {
    renderer.render(
      renderPicker({
        compact: true,
        models: [
          { id: 'custom-128k-fp16', name: 'Custom' },
          { id: 'custom-128k-int8', name: 'Custom' },
        ],
        selectedId: 'custom-128k-int8',
      }),
    );
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    expect(search).toHaveFocus();
    expect(view.getByRole('option', { selected: true })).toHaveTextContent('custom-128k-int8');
    fireEvent.change(search, { target: { value: '128K-fp16' } });
    expect(view.getByRole('option')).toHaveTextContent('custom-128k-fp16');
  });

  it('hides stale details for an empty search result and restores focus and the selection on clear', () => {
    const onSelect = vi.fn();
    renderer.render(renderPicker({ compact: true, models, selectedId: 'gemma-4-31b-it', onSelect }));
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    const detailPanel = view.getByTestId('model-picker-detail-hovercard');
    expect(view.getByRole('option', { selected: true })).toHaveAccessibleDescription('Text & research');
    fireEvent.change(search, { target: { value: 'no-match' } });
    expect(search).not.toHaveAttribute('aria-activedescendant');
    expect(view.queryByTestId('model-detail-card')).toBeNull();
    expect(within(detailPanel).getByRole('status')).toHaveTextContent('No matching models');
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();

    const clear = view.getByRole('button', { name: 'Clear search' });
    clear.focus();
    fireEvent.click(clear);
    expect(search).toHaveFocus();
    expect(search).toHaveValue('');
    expect(search).toHaveAttribute('aria-activedescendant', view.getByRole('option', { selected: true }).id);
    expect(view.getByTestId('model-detail-card')).toHaveTextContent('Gemma 4 31B IT');
  });

  it('keeps navigation on the clear button separate from model selection', () => {
    renderer.render(renderPicker({ compact: true, models, selectedId: models[0].id }));
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'gemini' } });
    const clear = view.getByRole('button', { name: 'Clear search' });
    clear.focus();
    const active = search.getAttribute('aria-activedescendant');
    fireEvent.keyDown(clear, { key: 'ArrowDown' });
    expect(search).toHaveAttribute('aria-activedescendant', active);
    fireEvent.keyDown(clear, { key: 'Escape' });
    expect(view.queryByRole('listbox')).toBeNull();
  });

  it('reveals a mostly clipped option before confirming it with Enter', () => {
    const onSelect = vi.fn();
    renderer.render(renderPicker({ compact: true, models, selectedId: models[0].id, onSelect }));
    const view = within(renderer.container);
    fireEvent.click(view.getByTestId('model-picker-trigger'));
    const search = view.getByRole('combobox');
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    const option = view.getByRole('option', { name: /Gemma 4 31B/ });
    const scroller = option.closest<HTMLElement>('[data-virtuoso-scroller]')!;
    Object.defineProperty(scroller, 'clientHeight', { value: 200 });
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 200));
    vi.spyOn(option, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 198 - scroller.scrollTop, 320, 44),
    );

    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();
    expect(option.getBoundingClientRect().bottom).toBeLessThanOrEqual(200);
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('gemma-4-31b-it', undefined);
  });

  it('links the open model list to an active option', () => {
    act(() => {
      renderer.root.render(renderPicker({ models, selectedId: 'gemini-3-flash-preview' }));
    });

    const trigger = renderer.container.querySelector<HTMLButtonElement>('[data-testid="model-picker-trigger"]');

    act(() => {
      trigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const listbox = renderer.container.querySelector('[role="listbox"]');
    const activeId = listbox?.getAttribute('aria-activedescendant');

    expect(listbox?.id).toBeTruthy();
    expect(activeId).toBeTruthy();
    const activeOption = Array.from(renderer.container.querySelectorAll('[role="option"]')).find(
      (option) => option.id === activeId,
    );
    expect(activeOption?.textContent).toContain('Gemini 3 Flash Preview');
  });

  it('renders third-party models grouped by provider with brand labels', () => {
    act(() => {
      renderer.root.render(
        renderPicker({
          models: [
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
            { id: 'claude-fable-5', name: 'Claude Fable 5', apiMode: 'third-party', providerId: 'anthropic' },
            { id: 'qwen3.7-max', name: 'Qwen3.7 Max', apiMode: 'third-party', providerId: 'qwen' },
          ],
          selectedId: 'gemini-3-flash-preview',
        }),
      );
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const thirdPartySections = renderer.container.querySelectorAll('[data-provider-section="third-party"]');
    expect(thirdPartySections.length).toBe(2);
    expect(thirdPartySections[0]?.textContent).toContain('Anthropic');
    expect(thirdPartySections[0]?.textContent).toContain('Claude Fable 5');
    expect(thirdPartySections[1]?.textContent).toContain('Qwen');
    expect(thirdPartySections[1]?.textContent).toContain('Qwen3.7 Max');
  });

  it('badges connections without a key and does not select unavailable models', () => {
    const onSelect = vi.fn();

    act(() => {
      renderer.root.render(
        renderPicker({
          models: [
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', apiMode: 'gemini-native' },
            {
              id: 'gpt-4o',
              name: 'GPT-4o',
              apiMode: 'third-party',
              providerId: 'openai',
              connectionName: 'OpenAI',
              missingApiKey: true,
            },
            {
              id: 'old-model',
              name: 'Old Model',
              apiMode: 'third-party',
              providerId: 'removed',
              connectionName: 'Removed',
              unavailable: true,
            },
          ],
          selectedId: 'gemini-3-flash-preview',
          onSelect,
        }),
      );
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(renderer.container.textContent).toContain('No key');
    expect(renderer.container.textContent).toContain('Unavailable');
    expect(renderer.container.textContent).toContain('Pick another model');

    const unavailableOption = Array.from(renderer.container.querySelectorAll('[role="option"]')).find((option) =>
      option.textContent?.includes('Old Model'),
    );
    expect(unavailableOption?.getAttribute('aria-disabled')).toBe('true');

    act(() => {
      unavailableOption?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('renders hover card with model details when opened and updates on hover', () => {
    act(() => {
      renderer.root.render(renderPicker({ models, selectedId: 'gemini-3-flash-preview' }));
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const hovercard = within(renderer.container).getByTestId('model-picker-detail-hovercard');
    expect(hovercard).toHaveTextContent('Gemini 3 Flash Preview');
    hovercard.scrollTop = 64;

    const gemmaOption = within(renderer.container).getByRole('option', { name: /Gemma 4 31B IT/ });
    fireEvent.mouseOver(gemmaOption);
    expect(hovercard).toHaveTextContent('Gemini 3 Flash Preview');
    fireEvent.pointerMove(gemmaOption, { pointerType: 'mouse' });

    expect(hovercard).toHaveTextContent('Gemma 4 31B IT');
    expect(hovercard.scrollTop).toBe(0);
  });

  it('filters out models with visibleInSelector false unless currently selected', () => {
    act(() => {
      renderer.root.render(
        renderPicker({
          models: [
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview' },
            { id: 'gemini-hidden', name: 'Hidden Model', visibleInSelector: false },
          ],
          selectedId: 'gemini-3-flash-preview',
        }),
      );
    });

    act(() => {
      renderer.container
        .querySelector('[data-testid="model-picker-trigger"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(renderer.container.textContent).not.toContain('Hidden Model');
  });
});
