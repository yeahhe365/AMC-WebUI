import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { type ChatMessage, type SavedScenario, type AppSettings, type SessionsUpdater } from '@/types';
import { logService } from '@/services/logService';
import { generateUniqueId } from '@/utils/chat/ids';
import { generateSessionTitle, createNewSession } from '@/utils/chat/session';
import { DEFAULT_CHAT_SETTINGS, DEFAULT_SYSTEM_INSTRUCTION } from '@/constants/settingsDefaults';
import { dbService } from '@/services/db/dbService';

export interface ScenarioStorage {
  getScenariosWhenReady: () => Promise<SavedScenario[]>;
  handleSaveAllScenarios: (scenarios: SavedScenario[]) => Promise<void>;
}

const loadScenarios = async (signal: AbortSignal) => {
  const [library, stored] = await Promise.all([
    import('@/features/scenarios/scenarioLibrary'),
    dbService.getAllScenarios(),
  ]);
  signal.throwIfAborted();
  const { savedScenarios, userScenarios, didChange, seedFlagsToPersist } = library.initializeScenarioState(
    stored,
    localStorage,
  );

  let migrationSaved = !didChange;
  try {
    if (didChange) await dbService.setAllScenarios(userScenarios);
    migrationSaved = true;
  } catch (error) {
    logService.error('Failed to persist scenario presets', { error });
  }
  if (migrationSaved && !signal.aborted) {
    for (const flag of seedFlagsToPersist) {
      try {
        localStorage.setItem(flag, 'true');
      } catch (error) {
        logService.error('Failed to save scenario seed version', { error });
      }
    }
  }
  signal.throwIfAborted();
  return { library, savedScenarios };
};

interface PreloadedScenariosProps {
  appSettings: AppSettings;
  setAppSettings?: Dispatch<SetStateAction<AppSettings>>;
  updateAndPersistSessions: SessionsUpdater;
  setActiveSessionId: Dispatch<SetStateAction<string | null>>;
}

export const usePreloadedScenarios = ({
  appSettings,
  updateAndPersistSessions,
  setActiveSessionId,
}: PreloadedScenariosProps) => {
  const loadRef = useRef<ReturnType<typeof loadScenarios> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const savingRef = useRef<Promise<void> | null>(null);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      loadRef.current = null;
    },
    [],
  );

  const getScenariosWhenReady = useCallback(async () => {
    if (!loadRef.current) {
      const controller = new AbortController();
      controllerRef.current = controller;
      loadRef.current = loadScenarios(controller.signal).catch((error) => {
        if (!controller.signal.aborted) loadRef.current = null;
        throw error;
      });
    }
    const state = await loadRef.current;
    if (savingRef.current) await savingRef.current;
    return state.savedScenarios;
  }, []);

  const handleSaveAllScenarios = useCallback(async (updatedScenarios: SavedScenario[]) => {
    const state = await loadRef.current;
    if (!state || savingRef.current) throw new Error('Scenario storage is not ready for writes.');
    const userScenarios = state.library.getExportableUserScenarios(updatedScenarios);
    const save = dbService.setAllScenarios(userScenarios);
    savingRef.current = save;
    try {
      await save;
      state.savedScenarios = state.library.buildSavedScenarios(userScenarios);
    } finally {
      savingRef.current = null;
    }
  }, []);

  const handleLoadPreloadedScenario = (scenarioToLoad: SavedScenario) => {
    const messages: ChatMessage[] = scenarioToLoad.messages.map((pm) => ({
      ...pm,
      id: generateUniqueId(),
      timestamp: new Date(),
    }));

    const systemInstruction = scenarioToLoad.systemInstruction ?? DEFAULT_SYSTEM_INSTRUCTION;

    const sessionSettings = {
      ...DEFAULT_CHAT_SETTINGS,
      ...appSettings,
      systemInstruction,
    };

    const title = scenarioToLoad.title || generateSessionTitle(messages) || 'New Chat';

    const newSession = createNewSession(sessionSettings, messages, title, null, 'manual');

    updateAndPersistSessions((prev) => [newSession, ...prev.filter((session) => session.id !== newSession.id)]);
    setActiveSessionId(newSession.id);
    dbService.setActiveSessionId(newSession.id);
  };

  return { getScenariosWhenReady, handleSaveAllScenarios, handleLoadPreloadedScenario };
};
