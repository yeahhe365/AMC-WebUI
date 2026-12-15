import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExportableUserScenarios } from '@/features/scenarios/scenarioLibrary';
import { dataAnalystScenario } from '@/constants/defaultScenarios';
import { type translations } from '@/i18n/translations';
import { useToastStore } from '@/stores/toastStore';
import { renderHook } from '@/test/render/renderer';
import type { SavedScenario } from '@/types';
import { useScenarioManager } from './useScenarioManager';

const userScenario: SavedScenario = {
  id: 'user-1',
  title: 'Mine',
  messages: [{ id: 'message-1', role: 'user', content: 'Hello' }],
};

const createHookProps = (overrides: Partial<Parameters<typeof useScenarioManager>[0]> = {}) => ({
  isOpen: true,
  savedScenarios: [userScenario],
  onSaveAllScenarios: vi.fn<(scenarios: SavedScenario[]) => Promise<void>>().mockResolvedValue(),
  t: (key: keyof typeof translations, fallback?: string) => {
    if (key === 'scenariosCopyTitle') return '{title} (Copy)';
    return fallback ?? key;
  },
  ...overrides,
});

describe('useScenarioManager', () => {
  afterEach(() => {
    useToastStore.setState({ toasts: [] });
  });

  it('rejects a save without a title', async () => {
    const props = createHookProps();
    const { result, unmount } = renderHook(() => useScenarioManager(props));

    await act(() => result.current.actions.handleSaveScenario({ ...userScenario, title: '  ' }));

    expect(props.onSaveAllScenarios).not.toHaveBeenCalled();
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      type: 'error',
      message: 'scenariosTitleRequired',
    });
    unmount();
  });

  it('commits one save and shows success only after the write finishes', async () => {
    const write = Promise.withResolvers<void>();
    const props = createHookProps({ onSaveAllScenarios: vi.fn(() => write.promise) });
    const { result, unmount } = renderHook(() => useScenarioManager(props));
    act(() => result.current.actions.handleStartEdit(userScenario));
    const draft = { ...userScenario, title: 'Renamed', description: 'Updated' };

    act(() => {
      void result.current.actions.handleSaveScenario(draft);
      void result.current.actions.handleSaveScenario(draft);
    });

    expect(props.onSaveAllScenarios).toHaveBeenCalledTimes(1);
    expect(result.current.isSaving).toBe(true);
    expect(result.current.view).toBe('editor');
    expect(result.current.scenarios).toEqual([userScenario]);
    expect(useToastStore.getState().toasts).toHaveLength(0);
    await act(async () => write.resolve());
    expect(result.current.isSaving).toBe(false);
    expect(useToastStore.getState().toasts[0]).toMatchObject({ type: 'success', message: 'scenariosFeedbackSaved' });
    const persisted = vi.mocked(props.onSaveAllScenarios).mock.calls[0][0];
    expect(persisted.find((scenario: SavedScenario) => scenario.id === 'user-1')).toMatchObject({
      title: 'Renamed',
      description: 'Updated',
    });
    expect(result.current.hasUnsavedChanges).toBe(false);
    expect(result.current.view).toBe('list');
    unmount();
  });

  it('keeps the editor and previous list on failure and lets the user retry', async () => {
    const props = createHookProps();
    vi.mocked(props.onSaveAllScenarios).mockRejectedValueOnce(new Error('Storage full'));
    const { result, unmount } = renderHook(() => useScenarioManager(props));
    act(() => result.current.actions.handleStartEdit(userScenario));
    const draft = { ...userScenario, title: 'Updated' };
    await act(() => result.current.actions.handleSaveScenario(draft));
    expect(result.current.view).toBe('editor');
    expect(result.current.isSaving).toBe(false);
    expect(result.current.hasUnsavedChanges).toBe(true);
    expect(result.current.scenarios).toEqual([userScenario]);
    expect(useToastStore.getState().toasts[0]).toMatchObject({ type: 'error', message: 'confirmationActionFailed' });
    await act(() => result.current.actions.handleSaveScenario(draft));
    expect(result.current.view).toBe('list');
    expect(getExportableUserScenarios(result.current.scenarios)).toEqual([draft]);
    unmount();
  });

  it('keeps untouched preset fields translatable after editing a localized scenario', async () => {
    const props = createHookProps({ savedScenarios: [dataAnalystScenario] });
    const { result, unmount } = renderHook(() => useScenarioManager(props));
    const localized = { ...dataAnalystScenario, title: '数据分析与可视化', description: '在本地绘图。' };
    act(() => result.current.actions.handleStartEdit(localized));
    await act(() =>
      result.current.actions.handleSaveScenario({ ...localized, title: '我的数据', systemInstruction: 'Draft' }),
    );
    const saved = vi.mocked(props.onSaveAllScenarios).mock.calls[0][0];
    expect(getExportableUserScenarios(saved)).toEqual([
      { ...dataAnalystScenario, title: '我的数据', systemInstruction: 'Draft' },
    ]);
    unmount();
  });

  it('persists changes when a scenario is duplicated or deleted', async () => {
    const props = createHookProps();
    const { result, unmount } = renderHook(() => useScenarioManager(props));

    await act(() => result.current.actions.handleDuplicateScenario(userScenario));

    expect(props.onSaveAllScenarios).toHaveBeenCalledTimes(1);
    expect(getExportableUserScenarios(vi.mocked(props.onSaveAllScenarios).mock.calls[0][0])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'Mine (Copy)' }),
        expect.objectContaining({ id: 'user-1', title: 'Mine' }),
      ]),
    );

    await act(() => result.current.actions.handleDeleteScenario('user-1'));

    expect(props.onSaveAllScenarios).toHaveBeenCalledTimes(2);
    expect(
      getExportableUserScenarios(vi.mocked(props.onSaveAllScenarios).mock.calls[1][0]).map((scenario) => scenario.id),
    ).not.toContain('user-1');
    unmount();
  });

  it('preserves the list when duplication, deletion and import fail', async () => {
    const props = createHookProps({ onSaveAllScenarios: vi.fn().mockRejectedValue(new Error('Storage full')) });
    const { result, unmount } = renderHook(() => useScenarioManager(props));
    await act(() => result.current.actions.handleDuplicateScenario(userScenario));
    expect(result.current.scenarios).toEqual([userScenario]);
    expect(useToastStore.getState().toasts[0]).toMatchObject({ type: 'error', message: 'confirmationActionFailed' });
    await act(async () => {
      await expect(result.current.actions.handleDeleteScenario('user-1')).rejects.toThrow('Storage full');
    });
    expect(result.current.scenarios).toEqual([userScenario]);
    const file = new File(
      [
        JSON.stringify({
          type: 'AllModelChat-Scenarios',
          scenarios: [{ id: 'import', title: 'Import', messages: [] }],
        }),
      ],
      'scenarios.json',
    );
    const event = {
      target: { files: [file], value: 'scenarios.json' },
    } as unknown as React.ChangeEvent<HTMLInputElement>;
    await act(() => result.current.actions.handleImportScenarios(event));
    expect(event.target.value).toBe('');
    expect(props.onSaveAllScenarios).toHaveBeenCalledTimes(3);
    expect(result.current.scenarios).toEqual([userScenario]);
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([
      'confirmationActionFailed',
      'scenariosFeedbackImportFailed',
    ]);
    unmount();
  });

  it('does not reset search when the parent list updates while the modal stays open', () => {
    const props = createHookProps();
    const nextSavedScenarios: SavedScenario[] = [userScenario, { ...userScenario, id: 'user-2', title: 'Mine (Copy)' }];
    const { result, rerender, unmount } = renderHook(() =>
      useScenarioManager({
        isOpen: true,
        savedScenarios: props.savedScenarios,
        onSaveAllScenarios: props.onSaveAllScenarios,
        t: props.t,
      }),
    );

    act(() => {
      result.current.setSearchQuery('mine');
    });

    rerender(() =>
      useScenarioManager({
        isOpen: true,
        savedScenarios: nextSavedScenarios,
        onSaveAllScenarios: props.onSaveAllScenarios,
        t: props.t,
      }),
    );

    expect(result.current.searchQuery).toBe('mine');
    expect(result.current.view).toBe('list');
    unmount();
  });

  it('flags unsaved changes only while a writable editor is open', () => {
    const props = createHookProps();
    const { result, unmount } = renderHook(() => useScenarioManager(props));

    expect(result.current.hasUnsavedChanges).toBe(false);

    act(() => {
      result.current.actions.handleStartAddNew();
    });

    expect(result.current.view).toBe('editor');
    expect(result.current.hasUnsavedChanges).toBe(true);

    act(() => {
      result.current.actions.handleCancelEdit();
    });

    expect(result.current.hasUnsavedChanges).toBe(false);
    unmount();
  });

  it('preserves search query across modal close and reopen', () => {
    const props = createHookProps();
    let isOpen = true;
    const { result, rerender, unmount } = renderHook(() =>
      useScenarioManager({
        isOpen,
        savedScenarios: props.savedScenarios,
        onSaveAllScenarios: props.onSaveAllScenarios,
        t: props.t,
      }),
    );

    act(() => {
      result.current.setSearchQuery('girlfriend');
    });

    expect(result.current.searchQuery).toBe('girlfriend');

    // Close modal
    isOpen = false;
    rerender();

    // Reopen modal
    isOpen = true;
    rerender();

    expect(result.current.searchQuery).toBe('girlfriend');
    unmount();
  });

  it('does not expose a deferred save-all action', () => {
    const { result, unmount } = renderHook(() => useScenarioManager(createHookProps()));

    expect(result.current.actions).not.toHaveProperty('handleSaveAllAndClose');
    unmount();
  });

  it('imports valid scenarios and shows a success toast', async () => {
    const props = createHookProps();
    const { result, unmount } = renderHook(() => useScenarioManager(props));

    const importPayload = {
      type: 'AllModelChat-Scenarios',
      scenarios: [
        {
          id: 'imported-1',
          title: 'Imported Scenario',
          messages: [{ id: 'm1', role: 'user', content: 'Hi' }],
        },
      ],
    };

    const file = new File([JSON.stringify(importPayload)], 'scenarios.json', { type: 'application/json' });
    const event = {
      target: { files: [file], value: 'scenarios.json' },
    } as unknown as React.ChangeEvent<HTMLInputElement>;

    await act(async () => {
      await result.current.actions.handleImportScenarios(event);
    });

    expect(props.onSaveAllScenarios).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      type: 'success',
      message: 'scenariosFeedbackImported',
    });
    unmount();
  });
});
