import type { AppSettings, ChatGroup, SavedScenario } from '@/types';
import { DB_STORE_NAMES, GROUPS_STORE, SCENARIOS_STORE } from './dbSchema';
import { estimateAppDataSize } from './appDataSize';
import { addApiUsageRecord, clearApiUsage, getApiUsageByTimeRange } from './apiUsageRecords';
import {
  getAll,
  getDb,
  getKeyValue,
  setAll,
  setKeyValue,
  transactionToPromise,
  withWriteLock,
} from './indexedDbAccess';
import { addLogs, clearLogs, getLogs, pruneLogs } from './logRecords';
import {
  deleteFilesFromSessions,
  deleteSession,
  getAllSessionMetadata,
  getAllSessions,
  getSession,
  getSessionMetadataOnly,
  importChatHistory,
  saveSession,
  saveSessionMetadata,
  saveManySessionMetadata,
  searchSessions,
  setAllSessions,
} from './sessionRecords';
import {
  getStandaloneLibraryFiles,
  getStandaloneLibraryFile,
  saveStandaloneLibraryFiles,
  addStandaloneLibraryFiles,
  deleteStandaloneLibraryFiles,
  renameStandaloneLibraryFile,
  fetchLibraryFileBlob,
  getAllHistoricalSessionFiles,
  getDeletedLibraryFileIds,
  addDeletedLibraryFileIds,
} from './libraryRecords';
import {
  deleteDraftFiles,
  getDraftAttachmentName,
  getDraftFiles,
  saveDraftFiles,
  subscribeToDraftAttachmentChanges,
} from './draftFileRecords';
import { cleanupOrphanFiles } from './orphanFileCleanup';

export type {
  ApiUsageExactPricing,
  ApiUsageModalityTokenCount,
  ApiUsageRecord,
  ApiUsageRequestKind,
} from './apiUsageRecords';
export type { AppDataSizeEstimate } from './appDataSize';

export const dbService = {
  getAllSessions,
  getSession,
  getSessionMetadataOnly,
  getAllSessionMetadata,
  searchSessions,
  setAllSessions,
  saveSession,
  saveSessionMetadata,
  saveManySessionMetadata,
  deleteSession,
  deleteFilesFromSessions,
  importChatHistory,

  getAllGroups: () => getAll<ChatGroup>(GROUPS_STORE),
  setAllGroups: (groups: ChatGroup[]) => setAll<ChatGroup>(GROUPS_STORE, groups),
  saveGroupChanges: (groups: ChatGroup[], deletedIds: string[]) =>
    withWriteLock(async () => {
      const db = await getDb();
      const tx = db.transaction(GROUPS_STORE, 'readwrite');
      const store = tx.objectStore(GROUPS_STORE);
      for (const group of groups) store.put(group);
      for (const id of deletedIds) store.delete(id);
      return transactionToPromise(tx);
    }),

  getAllScenarios: () => getAll<SavedScenario>(SCENARIOS_STORE),
  setAllScenarios: (scenarios: SavedScenario[]) => setAll<SavedScenario>(SCENARIOS_STORE, scenarios),

  getAppSettings: () => getKeyValue<AppSettings>('appSettings'),
  setAppSettings: (settings: AppSettings) => setKeyValue<AppSettings>('appSettings', settings),

  getActiveSessionId: () => getKeyValue<string | null>('activeSessionId'),
  setActiveSessionId: (id: string | null) => setKeyValue<string | null>('activeSessionId', id),

  addLogs,
  getLogs,
  clearLogs,
  pruneLogs,

  getStandaloneLibraryFiles,
  getStandaloneLibraryFile,
  saveStandaloneLibraryFiles,
  addStandaloneLibraryFiles,
  deleteStandaloneLibraryFiles,
  renameStandaloneLibraryFile,
  fetchLibraryFileBlob,
  getAllHistoricalSessionFiles,
  getDeletedLibraryFileIds,
  addDeletedLibraryFileIds,

  addApiUsageRecord,
  getApiUsageByTimeRange,
  clearApiUsage,

  saveDraftFiles,
  getDraftAttachmentName,
  subscribeToDraftAttachmentChanges,
  getDraftFiles,
  deleteDraftFiles,

  cleanupOrphanFiles,

  estimateAppDataSize,
  clearAllData: () =>
    withWriteLock(async () => {
      const db = await getDb();
      const tx = db.transaction(DB_STORE_NAMES, 'readwrite');
      for (const storeName of DB_STORE_NAMES) tx.objectStore(storeName).clear();
      return transactionToPromise(tx);
    }),
};
