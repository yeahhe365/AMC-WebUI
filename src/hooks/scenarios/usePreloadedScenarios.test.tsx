import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { SYSTEM_SCENARIO_IDS } from '@/features/scenarios/scenarioLibrary';
import { dbService } from '@/services/db/dbService';
import type { SavedChatSession, SavedScenario } from '@/types';
import { createNewSession } from '@/utils/chat/session';
import { usePreloadedScenarios } from './usePreloadedScenarios';
import { renderHook } from '@/test/render/renderer';

const { localStorageMock } = vi.hoisted(() => {
  const store = new Map<string, string>();
  const mock = {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
    clear: vi.fn(() => {
      store.clear();
    }),
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
  });

  return { localStorageMock: mock };
});

vi.mock('@/utils/chat/ids', () => ({
  generateUniqueId: () => 'generated-id',
}));

vi.mock('@/utils/chat/session', () => ({
  generateSessionTitle: () => 'Generated title',
  createNewSession: vi.fn((settings, messages, title) => ({
    id: 'new-session',
    title,
    messages,
    settings,
    timestamp: Date.now(),
  })),
}));

describe('usePreloadedScenarios', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns voxel as a user scenario rather than a system preset', async () => {
    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        setAppSettings: vi.fn(),
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );

    const scenarios = await result.current.getScenariosWhenReady();
    const scenarioIds = scenarios.map((scenario) => scenario.id);

    expect(scenarioIds).toContain('voxel-designer-scenario-default');
    expect(SYSTEM_SCENARIO_IDS).not.toContain('voxel-designer-scenario-default');
    expect(await result.current.getScenariosWhenReady()).toBe(scenarios);
    unmount();
  });

  it('reads IndexedDB only on demand and shares the first load across callers', async () => {
    let resolveStoredScenarios: (scenarios: SavedScenario[]) => void = () => {};
    const storedScenariosPromise = new Promise<SavedScenario[]>((resolve) => {
      resolveStoredScenarios = resolve;
    });
    const read = vi.spyOn(dbService, 'getAllScenarios').mockReturnValue(storedScenariosPromise);

    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );
    expect(read).not.toHaveBeenCalled();
    const first = result.current.getScenariosWhenReady();
    const second = result.current.getScenariosWhenReady();
    expect(read).toHaveBeenCalledOnce();
    resolveStoredScenarios([]);
    expect(await first).toBe(await second);
    expect((await first).map((scenario) => scenario.id)).toContain('voxel-designer-scenario-default');
    unmount();
  });

  it('keeps existing metadata-only sessions when loading a preloaded scenario', async () => {
    const existingSession: SavedChatSession = {
      id: 'existing-session',
      title: 'Existing',
      timestamp: 1,
      messages: [],
      settings: DEFAULT_APP_SETTINGS,
    };
    const newSession: SavedChatSession = {
      id: 'scenario-session',
      title: 'Scenario',
      timestamp: 2,
      messages: [
        {
          id: 'message-1',
          role: 'user',
          content: 'Scenario prompt',
          timestamp: new Date('2026-04-20T10:00:00.000Z'),
        },
      ],
      settings: DEFAULT_APP_SETTINGS,
    };
    vi.mocked(createNewSession).mockReturnValue(newSession);

    let sessions = [existingSession];
    const updateAndPersistSessions = vi.fn((updater: (prev: SavedChatSession[]) => SavedChatSession[]) => {
      sessions = updater(sessions);
    });

    const setAppSettings = vi.fn();
    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        setAppSettings,
        updateAndPersistSessions,
        setActiveSessionId: vi.fn(),
      }),
    );

    act(() => {
      result.current.handleLoadPreloadedScenario({
        id: 'scenario-1',
        title: 'Scenario',
        messages: [{ id: 'seed-1', role: 'user', content: 'Scenario prompt' }],
        systemInstruction: 'Scenario specific instruction',
      });
    });

    expect(sessions.map((session) => session.id)).toEqual(['scenario-session', 'existing-session']);
    expect(setAppSettings).not.toHaveBeenCalled();

    unmount();
  });

  it('keeps stored scenarios available and leaves seed flags unset when migration writes fail', async () => {
    const storedScenario: SavedScenario = {
      id: 'stored-scenario',
      title: 'Saved by the user',
      messages: [{ id: 'saved-message', role: 'user', content: 'Keep this scenario' }],
    };
    vi.spyOn(dbService, 'getAllScenarios').mockResolvedValue([storedScenario]);
    vi.spyOn(dbService, 'setAllScenarios').mockRejectedValue(new Error('storage unavailable'));

    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );

    const scenarios = await result.current.getScenariosWhenReady();
    expect(localStorageMock.setItem).not.toHaveBeenCalled();
    expect(scenarios).toContainEqual(storedScenario);
    expect(scenarios.map((scenario) => scenario.id)).toContain('voxel-designer-scenario-default');
    unmount();
  });

  it('blocks scenario snapshots and writes after a read failure, then retries successfully', async () => {
    vi.spyOn(dbService, 'getAllScenarios')
      .mockRejectedValueOnce(new Error('storage unavailable'))
      .mockResolvedValueOnce([]);
    const saveScenarios = vi.spyOn(dbService, 'setAllScenarios').mockResolvedValue();

    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );

    await expect(result.current.getScenariosWhenReady()).rejects.toThrow('storage unavailable');
    await expect(result.current.handleSaveAllScenarios([])).rejects.toThrow();
    expect(saveScenarios).not.toHaveBeenCalled();
    expect(localStorageMock.setItem).not.toHaveBeenCalled();

    const scenarios = await result.current.getScenariosWhenReady();
    expect(scenarios.map((scenario) => scenario.id)).toEqual(expect.arrayContaining(SYSTEM_SCENARIO_IDS));
    expect(saveScenarios).toHaveBeenCalledOnce();
    expect(localStorageMock.setItem).toHaveBeenCalledTimes(5);
    unmount();
  });

  it('cancels migration if the app unmounts while reading scenarios', async () => {
    const write = vi.spyOn(dbService, 'setAllScenarios').mockResolvedValue();
    vi.spyOn(dbService, 'getAllScenarios').mockResolvedValue([]);
    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );
    const snapshot = result.current.getScenariosWhenReady();
    unmount();
    await expect(snapshot).rejects.toMatchObject({ name: 'AbortError' });
    expect(write).not.toHaveBeenCalled();
    expect(localStorageMock.setItem).not.toHaveBeenCalled();
  });

  it('exposes a new snapshot only after a successful save and can retry a failed write', async () => {
    const write = vi.spyOn(dbService, 'setAllScenarios').mockResolvedValue();
    vi.spyOn(dbService, 'getAllScenarios').mockResolvedValue([]);
    const { result, unmount } = renderHook(() =>
      usePreloadedScenarios({
        appSettings: DEFAULT_APP_SETTINGS,
        updateAndPersistSessions: vi.fn(),
        setActiveSessionId: vi.fn(),
      }),
    );
    const previous = await result.current.getScenariosWhenReady();
    const edited = { id: 'custom', title: 'New scenario', messages: [] };
    write.mockRejectedValueOnce(new Error('write failed'));
    await expect(result.current.handleSaveAllScenarios([edited])).rejects.toThrow('write failed');
    expect(await result.current.getScenariosWhenReady()).toBe(previous);
    await result.current.handleSaveAllScenarios([edited]);
    expect(await result.current.getScenariosWhenReady()).toContainEqual(edited);
    unmount();
  });
});
