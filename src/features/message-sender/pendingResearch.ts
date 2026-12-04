import type { AppSettings, ChatSettings } from '@/types';
import { getGeminiTaskRouting } from '@/services/api/generation/geminiTaskRequest';
import {
  readPersistentStorageItem,
  removePersistentStorageItem,
  writePersistentStorageItem,
  type StorageArea,
} from '@/stores/persistentStorage';
import { getGeminiKeyForRequest, parseApiKeys, SERVER_MANAGED_API_KEY } from '@/utils/api/apiKeySelection';
import { getApiKeyFingerprint } from '@/utils/chat/geminiFilesApi';
import { safeJsonParse } from '@/utils/safeJsonParse';

interface PendingResearch {
  id: string;
  generationId: string;
  startedAt: number;
  keyFingerprint: string;
  routeFingerprint: string;
}

const storageKey = (sessionId: string) => `amc.pending-research.${sessionId}`;
const getRouteFingerprint = (settings: AppSettings) =>
  getApiKeyFingerprint(JSON.stringify(getGeminiTaskRouting(settings)));

const getStorage = (name: 'localStorage' | 'sessionStorage'): StorageArea | null => {
  try {
    return window[name];
  } catch {
    return null;
  }
};

const readFromStorage = (sessionId: string, storage: StorageArea | null): PendingResearch | null => {
  const record = safeJsonParse<PendingResearch | null>(
    readPersistentStorageItem(storageKey(sessionId), storage) ?? '',
    null,
  );
  return record &&
    typeof record.id === 'string' &&
    typeof record.generationId === 'string' &&
    typeof record.keyFingerprint === 'string' &&
    typeof record.routeFingerprint === 'string' &&
    Number.isFinite(record.startedAt)
    ? record
    : null;
};

export const readPendingResearch = (sessionId: string) =>
  readFromStorage(sessionId, getStorage('localStorage')) ?? readFromStorage(sessionId, getStorage('sessionStorage'));

export const savePendingResearch = (
  sessionId: string,
  job: Pick<PendingResearch, 'id' | 'generationId' | 'startedAt'>,
  settings: AppSettings,
  apiKey: string,
) => {
  const record: PendingResearch = {
    ...job,
    keyFingerprint: getApiKeyFingerprint(apiKey),
    routeFingerprint: getRouteFingerprint(settings),
  };
  const key = storageKey(sessionId);
  const value = JSON.stringify(record);
  if (writePersistentStorageItem(key, value, getStorage('localStorage'))) {
    removePersistentStorageItem(key, getStorage('sessionStorage'));
  } else {
    writePersistentStorageItem(key, value, getStorage('sessionStorage'));
  }
};

export const clearPendingResearch = (sessionId: string, generationId: string) => {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    const storage = getStorage(name);
    if (readFromStorage(sessionId, storage)?.generationId === generationId) {
      removePersistentStorageItem(storageKey(sessionId), storage);
    }
  }
};

export const resolvePendingResearchKey = (
  job: PendingResearch,
  appSettings: AppSettings,
  chatSettings: ChatSettings,
) => {
  if (job.routeFingerprint !== getRouteFingerprint(appSettings)) return undefined;
  const selected = getGeminiKeyForRequest(appSettings, chatSettings, { skipIncrement: true, skipUsageLogging: true });
  if ('error' in selected) return undefined;
  return [
    selected.key,
    ...parseApiKeys(
      appSettings.useCustomApiConfig ? appSettings.apiKey : (import.meta.env.VITE_GEMINI_API_KEY ?? null),
    ),
    SERVER_MANAGED_API_KEY,
  ].find((key) => getApiKeyFingerprint(key) === job.keyFingerprint);
};
