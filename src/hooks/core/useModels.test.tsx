import { act } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useModels } from './useModels';
import { renderHook } from '@/test/render/renderer';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';

const readPersistedCustomModels = () => {
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key) {
      continue;
    }

    const value = localStorage.getItem(key);
    if (!value) {
      continue;
    }

    const parsed = JSON.parse(value) as { state?: { customModels?: unknown } };
    if (parsed.state?.customModels) {
      return parsed.state.customModels;
    }
  }

  return undefined;
};

describe('useModels', () => {
  beforeEach(() => {
    localStorage.clear();
    useModelPreferencesStore.setState({
      customModels: null,
      knownDefaultModelIds: null,
      modelSettingsCache: {},
      legacyModelPreferencesHydrated: false,
    });
  });

  it('keeps legacy Gemini 2.5 Flash preview models in persisted custom lists and reconciles new defaults', () => {
    localStorage.setItem(
      'custom_model_list_v1',
      JSON.stringify([
        { id: 'gemini-2.5-flash-preview-09-2025', name: 'Removed Flash' },
        { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash' },
      ]),
    );

    const { result, unmount } = renderHook(() => useModels());

    expect(result.current.apiModels.some((model) => model.id === 'gemini-2.5-flash-preview-09-2025')).toBe(true);
    expect(result.current.apiModels.some((model) => model.id === 'gemini-transcribe-1')).toBe(true);
    unmount();
  });

  it('migrates the old Gemini Helium display name in saved model lists', () => {
    useModelPreferencesStore.setState({
      customModels: [{ id: 'gemini-helium', name: 'Gemini Helium', isPinned: true }],
      knownDefaultModelIds: ['gemini-helium'],
      legacyModelPreferencesHydrated: true,
    });

    const { result, unmount } = renderHook(() => useModels());

    expect(result.current.apiModels.find((model) => model.id === 'gemini-helium')?.name).toBe('Gemini 4 Helium');
    unmount();
  });

  it('automatically reconciles newly added official models into user custom model list', () => {
    useModelPreferencesStore.setState({
      customModels: [
        { id: 'gemini-3.7-flash', name: 'Gemini 3.7 Flash', isPinned: true },
        { id: 'custom-gpt-4o', name: 'Custom GPT-4o' },
      ],
      legacyModelPreferencesHydrated: true,
    });

    const { result, unmount } = renderHook(() => useModels());

    expect(result.current.apiModels.some((m) => m.id === 'gemini-transcribe-1')).toBe(true);
    expect(result.current.apiModels.some((m) => m.id === 'custom-gpt-4o')).toBe(true);
    expect(result.current.apiModels.some((m) => m.id === 'gemini-3.7-flash')).toBe(true);
    unmount();
  });

  it('deduplicates duplicate model ids when saving custom lists', () => {
    const { result, unmount } = renderHook(() => useModels());

    act(() => {
      result.current.setApiModels([
        { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash' },
        { id: 'gemini-3-flash-preview', name: 'Duplicate Gemini 3 Flash' },
        { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT' },
      ]);
    });

    expect(result.current.apiModels.map((model) => model.id)).toEqual(['gemini-3-flash-preview', 'gemma-4-31b-it']);
    expect(readPersistedCustomModels()).toEqual([
      { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash' },
      { id: 'gemma-4-31b-it', name: 'Gemma 4 31B IT' },
    ]);
    unmount();
  });

  it('updates models when the persisted model store changes', () => {
    const { result, unmount } = renderHook(() => useModels());

    act(() => {
      useModelPreferencesStore
        .getState()
        .setCustomModels([{ id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview' }]);
    });

    expect(result.current.apiModels).toEqual([{ id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview' }]);
    unmount();
  });

  it('keeps removals and pin choices from a saved list while adding previously unseen defaults', () => {
    const { result, unmount } = renderHook(() => useModels());
    const removedId = 'gemini-transcribe-1';
    const unpinnedId = 'gemini-4-carbon';
    const laterDefaultId = 'gemma-4-31b-it';

    act(() => {
      result.current.setApiModels(
        result.current.apiModels.flatMap((model) =>
          model.id === removedId || model.id === laterDefaultId ? [] : [{ ...model, isPinned: false }],
        ),
      );
      const { knownDefaultModelIds } = useModelPreferencesStore.getState();
      useModelPreferencesStore.setState({
        knownDefaultModelIds: knownDefaultModelIds?.filter((id) => id !== laterDefaultId) ?? null,
      });
    });
    unmount();

    const reloaded = renderHook(() => useModels());
    const models = reloaded.result.current.apiModels;
    expect(models.find((model) => model.id === removedId)).toBeUndefined();
    expect(models.find((model) => model.id === unpinnedId)?.isPinned).toBe(false);
    expect(models.find((model) => model.id === laterDefaultId)).toBeDefined();
    reloaded.unmount();
  });

  it('replaces cached speech defaults on upgrade and respects later edits to the list', () => {
    useModelPreferencesStore.setState({
      customModels: [
        { id: 'gemini-3.5-transcribe', name: 'Gemini 3.5 Transcribe', isPinned: false },
        { id: 'models/gemini-3.5-transcribe-live', name: 'Gemini 3.5 Transcribe Live', isPinned: false },
        { id: 'custom-model', name: 'Custom model', isPinned: true },
      ],
      knownDefaultModelIds: ['gemini-3.5-transcribe', 'gemini-3.5-transcribe-live'],
      legacyModelPreferencesHydrated: true,
    });

    const { result, unmount } = renderHook(() => useModels());
    const models = result.current.apiModels;
    expect(models.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['gemini-transcribe-1', 'gemini-transcribe-live-1', 'custom-model']),
    );
    expect(models.some(({ id }) => id.includes('3.5-transcribe'))).toBe(false);
    const legacyModel = { id: 'gemini-3.5-transcribe', name: 'Gemini 3.5 Transcribe', isPinned: true };

    act(() => result.current.setApiModels([...models, legacyModel]));
    unmount();

    const reloaded = renderHook(() => useModels());
    expect(reloaded.result.current.apiModels).toContainEqual(legacyModel);
    reloaded.unmount();
  });

  it('omits older Flash defaults and retains manually added models', () => {
    const { result, unmount } = renderHook(() => useModels());

    expect(result.current.apiModels.some((m) => m.id === 'gemini-3.7-flash')).toBe(false);
    expect(result.current.apiModels.some((m) => m.id === 'gemini-3.8-flash')).toBe(false);

    act(() => {
      result.current.setApiModels([
        ...result.current.apiModels,
        { id: 'gemini-3.7-flash', name: 'Gemini 3.7 Flash', isPinned: true },
      ]);
    });

    expect(result.current.apiModels.some((m) => m.id === 'gemini-3.7-flash')).toBe(true);
    expect(result.current.apiModels.some((m) => m.id === 'gemini-3.8-flash')).toBe(false);
    unmount();
  });

  it('omits Hydrogen from the default list and retains it when manually added', () => {
    const { result, unmount } = renderHook(() => useModels());

    expect(result.current.apiModels.some((model) => model.id === 'gemini-4-hydrogen')).toBe(false);

    act(() => {
      result.current.setApiModels([
        ...result.current.apiModels,
        { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', isPinned: false },
      ]);
    });

    expect(result.current.apiModels.some((model) => model.id === 'gemini-4-hydrogen')).toBe(true);
    unmount();
  });

  it('pins Helium first for existing custom model lists while retaining Hydrogen entries', () => {
    useModelPreferencesStore.setState({
      customModels: [
        { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', isPinned: true },
        { id: 'gemini-4-argon', name: 'Gemini 4 Argon', isPinned: false },
        { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', isPinned: false },
        { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', isPinned: false },
      ],
      legacyModelPreferencesHydrated: true,
    });

    const { result, unmount } = renderHook(() => useModels());

    const argon = result.current.apiModels.find((m) => m.id === 'gemini-4-argon');
    const carbon = result.current.apiModels.find((m) => m.id === 'gemini-4-carbon');
    const hydrogen = result.current.apiModels.find((m) => m.id === 'gemini-4-hydrogen');
    expect(argon?.isPinned).toBe(false);
    expect(carbon?.isPinned).toBe(true);
    expect(hydrogen).toBeDefined();
    expect(hydrogen?.isPinned).toBe(false);
    expect(result.current.apiModels[0]).toMatchObject({ id: 'gemini-helium', isPinned: true });
    unmount();
  });
});
