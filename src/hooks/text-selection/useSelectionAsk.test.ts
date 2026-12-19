import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHookWithProviders } from '@/test/render/providerRenderer';
import { setupStoreStateReset } from '@/test/stores/reset';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { buildGenerationConfig } from '@/services/api/generationConfig';
import { GEMINI_PROVIDER_ID } from '@/types';
import { useSelectionAsk } from './useSelectionAsk';

type CapturedStream = {
  signal: AbortSignal;
  parts: Array<{ text: string }>;
  onPart: (part: { text?: string }) => void;
  onError: (e: Error) => void;
  onComplete: () => void;
};

const streams = vi.hoisted(
  () =>
    [] as Array<{
      signal: AbortSignal;
      parts: Array<{ text: string }>;
      onPart: (part: { text?: string }) => void;
      onError: (e: Error) => void;
      onComplete: () => void;
    }>,
);

vi.mock('@/services/api/chatApi', () => ({
  sendStatelessMessageStreamApi: async (
    _key: unknown,
    _modelId: unknown,
    _history: unknown,
    parts: Array<{ text: string }>,
    _requestConfig: unknown,
    signal: AbortSignal,
    onPart: CapturedStream['onPart'],
    _onThoughtChunk: unknown,
    onError: CapturedStream['onError'],
    onComplete: CapturedStream['onComplete'],
  ) => {
    streams.push({ signal, parts, onPart, onError, onComplete });
  },
}));

vi.mock('@/utils/chat/chatApiRoute', () => ({
  resolveChatApiRoute: () => ({ modelId: 'ask-model', provider: null }),
  isUnavailableThirdPartyRoute: () => false,
}));

vi.mock('@/utils/api/apiKeySelection', () => ({
  getKeyForRequest: () => ({ key: 'test-key' }),
  formatApiKeyErrorMessage: (e: unknown) => String(e),
}));

vi.mock('@/services/api/generationConfig', () => ({
  buildGenerationConfig: vi.fn(async () => ({})),
}));

describe('useSelectionAsk', () => {
  setupStoreStateReset();

  beforeEach(() => {
    streams.length = 0;
    useModelPreferencesStore.setState({ customModels: [{ id: 'ask-model', name: 'Ask Model' }] });
    useSettingsStore.setState({
      appSettings: {
        ...useSettingsStore.getState().appSettings,
        selectionAskModelId: 'ask-model',
      },
    });
  });

  it('blocks a new question after the configured model is removed', async () => {
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });
    expect(result.current.model?.id).toBe('ask-model');

    await act(async () => {
      useModelPreferencesStore.getState().setCustomModels([{ id: 'another-model', name: 'Another Model' }]);
      await result.current.ask('selected text', 'Explain this');
    });

    expect(result.current.model).toBeUndefined();
    expect(result.current.error).toBe('Selection Ask model unavailable, please change it in Settings');
    expect(result.current.isLoading).toBe(false);
    expect(streams).toHaveLength(0);
  });

  it('blocks a missing provider even when the same model ID exists under Gemini', async () => {
    useSettingsStore.setState(({ appSettings }) => ({
      appSettings: { ...appSettings, selectionAskProviderId: 'missing-provider' },
    }));
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });

    await act(async () => {
      await result.current.ask('selected text', 'Explain this');
    });

    expect(result.current.model).toBeUndefined();
    expect(result.current.error).toBe('Selection Ask model unavailable, please change it in Settings');
    expect(streams).toHaveLength(0);
  });

  it('keeps using a registered Gemini model after it is removed from the default list', async () => {
    useModelPreferencesStore.setState({ customModels: null });
    useSettingsStore.setState(({ appSettings }) => ({
      appSettings: {
        ...appSettings,
        selectionAskModelId: 'gemini-4-hydrogen',
        selectionAskProviderId: GEMINI_PROVIDER_ID,
      },
    }));
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });

    expect(result.current.model?.id).toBe('gemini-4-hydrogen');
    await act(async () => {
      await result.current.ask('selected text', 'Explain this');
    });

    expect(result.current.error).toBeNull();
    expect(streams).toHaveLength(1);
  });

  it('ignores stale callbacks from a superseded request', async () => {
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });

    await act(async () => {
      result.current.ask('selection text', 'q1');
    });
    expect(streams).toHaveLength(1);
    expect(result.current.isLoading).toBe(true);

    // ask #2 顶掉 #1（内部 cancel abort 了 #1）
    await act(async () => {
      result.current.ask('selection text', 'q2');
    });
    expect(streams).toHaveLength(2);
    expect(streams[0].signal.aborted).toBe(true);
    expect(result.current.isLoading).toBe(true);

    // 旧请求的补发回调必须全部失效
    await act(async () => {
      streams[0].onPart({ text: 'STALE' });
      streams[0].onError(new Error('stale error'));
      streams[0].onComplete();
    });
    expect(result.current.answer).toBe('');
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      streams[1].onPart({ text: 'GOOD' });
      streams[1].onComplete();
    });
    expect(result.current.answer).toBe('GOOD');
    expect(result.current.isLoading).toBe(false);
  });

  it('applies callbacks of the current request and resets cleanly', async () => {
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });

    await act(async () => {
      result.current.ask('selection text', 'q1');
    });
    await act(async () => {
      streams[0].onPart({ text: 'partial ' });
      streams[0].onPart({ text: 'answer' });
    });
    expect(result.current.answer).toBe('partial answer');

    await act(async () => {
      streams[0].onComplete();
    });
    expect(result.current.isLoading).toBe(false);

    act(() => {
      result.current.reset();
    });
    expect(result.current.answer).toBe('');
    expect(result.current.error).toBeNull();
  });

  it('does not start a stream if the question is cancelled during request setup', async () => {
    let releaseConfig!: () => void;
    vi.mocked(buildGenerationConfig).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseConfig = () => resolve({});
        }),
    );
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });

    act(() => {
      void result.current.ask('selection text', 'question');
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      result.current.cancel();
      releaseConfig();
    });

    expect(streams).toHaveLength(0);
    expect(result.current.isLoading).toBe(false);
  });

  it('formats prompt using active language instructions and truncates long text', async () => {
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'en' });
    const longText = 'a'.repeat(6050);

    await act(async () => {
      result.current.ask(longText, 'Explain this');
    });

    expect(streams).toHaveLength(1);
    const sentText = streams[0].parts[0]?.text ?? '';
    expect(sentText).toContain('Selected text:');
    expect(sentText).toContain('User question: Explain this');
    expect(sentText).toContain('[Note: Selected text was too long and truncated to first 6000 characters]');
    expect(sentText).not.toContain('选中文本：');
  });

  it('formats prompt in Chinese when language is zh', async () => {
    const { result } = renderHookWithProviders(() => useSelectionAsk(), { language: 'zh' });

    await act(async () => {
      result.current.ask('短文本', '这是什么');
    });

    expect(streams).toHaveLength(1);
    const sentText = streams[0].parts[0]?.text ?? '';
    expect(sentText).toContain('选中文本：');
    expect(sentText).toContain('用户问题：这是什么');
    expect(sentText).toContain('短文本');
  });
});
