import type { Dispatch, SetStateAction } from 'react';

import { ACTIVE_CHAT_SESSION_ID_KEY } from '@/constants/storageKeys';
import { dbService } from '@/services/db/dbService';
import { logService } from '@/services/logService';
import { readLastActiveSessionSnapshot } from '@/utils/chat/lastActiveSession';
import { readPersistentStorageItem, writePersistentStorageItem } from '@/stores/persistentStorage';
import type { SetActiveSessionOptions } from '@/stores/chatStore';
import type {
  AppSettings,
  ChatGroup,
  ChatMessage,
  ChatSettings,
  SavedChatSession,
  SessionsUpdater,
  UploadedFile,
} from '@/types';
import { rehydrateSessionFiles } from '@/utils/chat/session';
import {
  createSettingsForNewChat,
  resolveNewTabTemplate,
  sortSessionsByPinnedAndTimestamp,
  type SessionLoaderStartOptions,
} from './sessionLoaderSettings';
import { sanitizeSessionModel } from '@/stores/sessionModels';
import { TAB_ID } from '@/stores/sync/tabIdentity';
import { assignAllBucketsOrder } from '@/stores/sessionOrder';

export interface LoadInitialSessionDataOptions {
  appSettings: AppSettings;
  setSavedSessions: Dispatch<SetStateAction<SavedChatSession[]>>;
  setSavedGroups: Dispatch<SetStateAction<ChatGroup[]>>;
  setActiveSessionId: (value: SetStateAction<string | null>, options?: SetActiveSessionOptions) => void;
  setActiveMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  restoreDraftFiles: (sessionId: string, draftFiles: UploadedFile[]) => void;
  updateAndPersistSessions: SessionsUpdater;
  startNewChat: (explicitTemplateSession?: SavedChatSession, options?: SessionLoaderStartOptions) => void;
}

const inheritAppSystemInstructionForEmptySession = (
  session: SavedChatSession,
  appSettings: AppSettings,
  savedSessions: SavedChatSession[],
): { session: SavedChatSession; settingsChanged: boolean } => {
  if (session.messages.length > 0 || session.settings.systemInstruction?.trim() || session.createdTabId !== TAB_ID) {
    return { session, settingsChanged: false };
  }

  const inheritedSettings: ChatSettings = createSettingsForNewChat({
    appSettings,
    savedSessions,
    excludeTemplateSessionId: session.id,
  });
  // Keep the empty session's already-chosen model/thinking controls; only fill missing SI + related app defaults.
  const nextSettings: ChatSettings = {
    ...session.settings,
    systemInstruction: inheritedSettings.systemInstruction,
    visionPromptMode: session.settings.visionPromptMode ?? inheritedSettings.visionPromptMode,
  };

  if (
    nextSettings.systemInstruction === session.settings.systemInstruction &&
    nextSettings.visionPromptMode === session.settings.visionPromptMode
  ) {
    return { session, settingsChanged: false };
  }

  return {
    session: { ...session, settings: nextSettings },
    settingsChanged: true,
  };
};

const resolveInitialActiveSessionId = (metadataList: SavedChatSession[]) => {
  const urlMatch = window.location.pathname.match(/^\/chat\/([^/]+)$/);
  const urlSessionId = urlMatch ? urlMatch[1] : null;

  if (urlSessionId && metadataList.some((session) => session.id === urlSessionId)) {
    return urlSessionId;
  }

  const storedActiveId = sessionStorage.getItem(ACTIVE_CHAT_SESSION_ID_KEY);
  if (storedActiveId && metadataList.some((session) => session.id === storedActiveId)) {
    return storedActiveId;
  }

  return null;
};

/**
 * 读取新标签页 URL 上的 ?from= 参数（来源标签页正在查看的会话 id）。
 * 由 Logo/新聊天入口的 `buildNewTabHref` 写入；读取失败时安全返回 null。
 */
const readFromSessionParam = (): string | null => {
  try {
    return new URLSearchParams(window.location.search).get('from');
  } catch {
    return null;
  }
};

const mergeLoadedSessionMetadata = (
  currentSessions: SavedChatSession[],
  sortedMetadata: SavedChatSession[],
): SavedChatSession[] => {
  if (currentSessions.length === 0) {
    return sortedMetadata;
  }

  const currentById = new Map(currentSessions.map((session) => [session.id, session]));
  const merged = sortedMetadata.map((session) => {
    const existing = currentById.get(session.id);

    if (!existing) {
      return session;
    }

    currentById.delete(session.id);
    return {
      ...session,
      ...existing,
      createdTabId: existing.createdTabId || session.createdTabId,
      settings: {
        ...session.settings,
        ...existing.settings,
      },
      messages: existing.messages ?? session.messages,
    };
  });

  return sortSessionsByPinnedAndTimestamp([...merged, ...currentById.values()]);
};

export const loadInitialSessionData = async ({
  appSettings,
  setSavedSessions,
  setSavedGroups,
  setActiveSessionId,
  setActiveMessages,
  restoreDraftFiles,
  updateAndPersistSessions,
  startNewChat,
}: LoadInitialSessionDataOptions) => {
  let initialActiveId: string | null = null;
  const isLibraryRoute = typeof window !== 'undefined' && window.location.pathname === '/library';
  const initialHistoryMode = isLibraryRoute ? 'none' : 'replace';

  try {
    logService.info('Attempting to load chat history metadata from IndexedDB.');

    const [metadataList, groups] = await Promise.all([dbService.getAllSessionMetadata(), dbService.getAllGroups()]);

    initialActiveId = resolveInitialActiveSessionId(metadataList);

    if (initialActiveId) {
      const [fullActiveSession, draftFiles] = await Promise.all([
        dbService.getSession(initialActiveId),
        Promise.resolve(dbService.getDraftFiles(initialActiveId)).catch(() => []),
      ]);
      if (fullActiveSession) {
        logService.info(`Loaded full content for active session: ${initialActiveId}`);
        const rehydrated = rehydrateSessionFiles(sanitizeSessionModel(fullActiveSession));
        setActiveMessages(rehydrated.messages);
        setActiveSessionId(initialActiveId, { history: initialHistoryMode });
        restoreDraftFiles(initialActiveId, draftFiles);
      } else {
        initialActiveId = null;
      }
    }

    // Backfill orderKey for legacy groups that lack it (old DB rows).
    const groupsWithOrder = groups.map((group, index) => ({
      ...group,
      isExpanded: group.isExpanded ?? true,
      orderKey: group.orderKey ?? String(index).padStart(6, '0'),
    }));
    // Normalize to ensure consistent ordering on first load after upgrade.
    groupsWithOrder.sort((leftGroup, rightGroup) => {
      if (leftGroup.orderKey && rightGroup.orderKey) return leftGroup.orderKey.localeCompare(rightGroup.orderKey);
      return rightGroup.timestamp - leftGroup.timestamp;
    });
    const normalizedGroups = groupsWithOrder.map((group, index) => ({
      ...group,
      orderKey: String(index).padStart(6, '0'),
    }));
    setSavedGroups(normalizedGroups);

    const sortedList = sortSessionsByPinnedAndTimestamp(metadataList.map((session) => sanitizeSessionModel(session)));

    setSavedSessions((prev) => mergeLoadedSessionMetadata(prev, sortedList));
    // 旧数据一次性回填手动顺序：桶内按 (pinned, timestamp) 编号，升级后视觉零突变。
    // 已完整编号的数据会原样返回（同一数组引用），不会产生任何写入。
    updateAndPersistSessions((prev) => assignAllBucketsOrder(prev));

    if (!initialActiveId) {
      const fromSessionId = readFromSessionParam();
      const mostRecent = sortedList[0];
      let reused = false;

      // 显式 ?from 时跳过空会话复用（用户意图明确：从来源会话开新会话）。
      if (mostRecent && !fromSessionId) {
        const [fullSession, draftFiles] = await Promise.all([
          dbService.getSession(mostRecent.id),
          Promise.resolve(dbService.getDraftFiles(mostRecent.id)).catch(() => []),
        ]);
        if (
          fullSession &&
          fullSession.messages.length === 0 &&
          !fullSession.settings.systemInstruction &&
          (fullSession.createdTabId === TAB_ID || !fullSession.createdTabId)
        ) {
          logService.info(`Reusing empty recent session: ${mostRecent.id}`);
          const rehydratedBase = rehydrateSessionFiles(sanitizeSessionModel(fullSession));
          const { session: rehydrated, settingsChanged } = inheritAppSystemInstructionForEmptySession(
            rehydratedBase,
            appSettings,
            sortedList,
          );
          setActiveMessages(rehydrated.messages);
          setActiveSessionId(rehydrated.id, { history: initialHistoryMode });
          restoreDraftFiles(rehydrated.id, draftFiles);
          if (settingsChanged) {
            void updateAndPersistSessions((prev) =>
              prev.map((session) =>
                session.id === rehydrated.id ? { ...session, settings: rehydrated.settings } : session,
              ),
            );
          }

          reused = true;
        }
      }

      if (!reused) {
        logService.info('No active session found or empty session to reuse, starting fresh chat.');

        // 以 ?from 会话优先，其次"最后活跃会话"快照，最后最近会话作为模板。
        const templateSession = resolveNewTabTemplate({
          fromSessionId,
          snapshot: readLastActiveSessionSnapshot(),
          sortedSessions: sortedList,
        });
        startNewChat(templateSession, {
          history: initialHistoryMode,
          inheritTemplateModel: Boolean(fromSessionId && templateSession?.id === fromSessionId),
        });
      }
    }

    const ORPHAN_GC_V7_KEY = 'amc_orphan_gc_v7_done';
    if (typeof window !== 'undefined' && dbService.cleanupOrphanFiles && !readPersistentStorageItem(ORPHAN_GC_V7_KEY)) {
      const scheduleIdle = window.requestIdleCallback || ((cb: () => void) => setTimeout(cb, 5000));
      scheduleIdle(() => {
        void dbService
          .cleanupOrphanFiles()
          .then((res) => {
            writePersistentStorageItem(ORPHAN_GC_V7_KEY, 'true');
            if (res && res.deletedFileCount > 0) {
              logService.info(
                `Orphan file GC cleaned ${res.deletedFileCount} files (${(res.freedBytes / (1024 * 1024)).toFixed(2)} MB freed)`,
              );
            }
          })
          .catch(() => {});
      });
    }
  } catch (loadHistoryError) {
    // A transient DB read failure (e.g. an IndexedDB transaction hiccup while
    // loading the active session) must not nuke the user's current conversation:
    // startNewChat clears activeMessages. Only fall back to a fresh chat when no
    // active session was being restored in the first place.
    logService.error('Error loading chat history:', loadHistoryError);

    if (!initialActiveId) {
      startNewChat(undefined, { history: initialHistoryMode });
    }
  }
};
