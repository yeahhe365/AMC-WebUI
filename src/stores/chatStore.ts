import { create } from 'zustand';
import {
  type SavedChatSession,
  type ChatSettings,
  type ChatGroup,
  type ChatMessage,
  type UploadedFile,
  type ChatSettingsUpdater,
  type SessionUpdateOptions,
} from '@/types';
import { dbService } from '@/services/db/dbService';
import { DEFAULT_CHAT_SETTINGS } from '@/constants/settingsDefaults';
import { logService } from '@/services/logService';
import { mapMessageFiles } from '@/utils/chat/messageVariants';
import { rehydrateSessionFiles } from '@/utils/chat/session';
import { syncActiveSessionRoute, type SessionHistoryMode } from '@/stores/sync/sessionRouteSync';
import { broadcastSyncMessage } from '@/stores/sync/chatSyncChannel';
import { TAB_ID } from '@/stores/sync/tabIdentity';
import { sanitizeSessionModel, sortSessionsInPlace } from './sessionModels';
import {
  updateMessageInSession as updateMessageInSessions,
  updateSessionById as updateSessionByIdInSessions,
  type MessagePatchOrUpdater,
} from '@/utils/chat/sessionMutations';
import {
  finishActiveGenerationJob,
  hasActiveGenerationJobForSession,
  holdSessionLoadingForGenerationHandoff,
  unregisterActiveGenerationJob,
} from '@/features/message-sender/activeGenerationJobs';
import { abortServerStreamJob } from '@/features/stream-jobs/streamAbort';
import { clearPendingStreamJob, readPendingStreamJob } from '@/features/stream-jobs/amcStreamJobs';
import { mergeSessionMetadata } from '@/stores/sync/sessionRefresh';
import {
  createVirtualFullSessions,
  getSessionPersistenceChanges,
  stripStoredSessionMessages,
} from '@/stores/sync/sessionPersistence';
import { persistSessionChanges } from '@/stores/sync/sessionPersistenceEffects';
import { autoIndexingQueue } from '@/services/embedding/autoIndexingQueue';
import { placeNewSessionsAtBucketTop } from './sessionOrder';
import { setupChatStoreSync } from '@/stores/sync/chatStoreSync';
import { setupLastActiveSessionSync } from '@/stores/sync/lastActiveSessionSync';
import { createChatUiSlice, type ChatUiSliceActions, type ChatUiSliceState } from './chatStoreSlices';
import { resolveUpdaterOrValue, type UpdaterOrValue } from './stateUpdaters';
import { useChatDraftStore } from './chatDraftStore';

export type { SessionHistoryMode };
export type ChatSearchTarget = { query: string } | { messageId: string };
export interface SetActiveSessionOptions {
  searchTarget?: ChatSearchTarget;
  history?: SessionHistoryMode;
  syncRoute?: boolean;
}

const _activeJobs: { current: Map<string, AbortController> } = { current: new Map() };
const _userScrolledUp: { current: boolean } = { current: false };
const _fileDrafts: { current: Record<string, UploadedFile[]> } = { current: {} };
const _localLoadingSessionIds = new Set<string>();
const _sessionPersistVersion = new Map<string, number>();
let _fileOperationGeneration = 0;
let _sessionLoadVersion = 0;
let _sessionRefreshVersion = 0;
let _groupRefreshVersion = 0;

interface ChatState extends ChatUiSliceState {
  savedSessions: SavedChatSession[];
  savedGroups: ChatGroup[];
  activeSessionId: string | null;
  activeMessages: ChatMessage[];
  searchTarget: ChatSearchTarget | null;
  pendingScrollToLatestId: string | null;
  pendingLockedApiKey: string | null;
  pendingChatSettings: Partial<ChatSettings> | null;

  _activeJobs: { current: Map<string, AbortController> };
  _userScrolledUp: { current: boolean };
  _fileDrafts: { current: Record<string, UploadedFile[]> };
}

interface ChatActions extends ChatUiSliceActions {
  setSavedSessions: (value: UpdaterOrValue<SavedChatSession[]>) => void;
  setSavedGroups: (value: UpdaterOrValue<ChatGroup[]>) => void;
  setActiveSessionId: (id: UpdaterOrValue<string | null>, options?: SetActiveSessionOptions) => void;
  setActiveMessages: (value: UpdaterOrValue<ChatMessage[]>) => void;

  updateAndPersistSessions: (
    updater: (prev: SavedChatSession[]) => SavedChatSession[],
    options?: SessionUpdateOptions,
  ) => void | Promise<void>;
  updateSessionById: (
    sessionId: string,
    updater: (session: SavedChatSession) => SavedChatSession,
    options?: SessionUpdateOptions,
  ) => void;
  updateActiveSession: (
    updater: (session: SavedChatSession) => SavedChatSession,
    options?: SessionUpdateOptions,
  ) => void;
  updateMessageInSession: (
    sessionId: string,
    messageId: string,
    updater: MessagePatchOrUpdater,
    options?: SessionUpdateOptions,
  ) => void;
  updateMessageInActiveSession: (
    messageId: string,
    updater: MessagePatchOrUpdater,
    options?: SessionUpdateOptions,
  ) => void;
  appendMessageToSession: (sessionId: string, message: ChatMessage, options?: SessionUpdateOptions) => void;
  appendMessageToActiveSession: (message: ChatMessage, options?: SessionUpdateOptions) => void;
  updateAndPersistGroups: (updater: (prev: ChatGroup[]) => ChatGroup[]) => void;
  importHistory: (sessions: SavedChatSession[], groups: ChatGroup[]) => Promise<void>;
  beginSessionContentLoad: () => number;
  getSessionLoadVersion: () => number;
  refreshSessions: () => Promise<void>;
  refreshGroups: () => Promise<void>;
  setSessionLoading: (sessionId: string, isLoading: boolean) => void;
  markSessionCompleted: (sessionId: string, outcome: 'success' | 'error') => void;
  markSessionViewed: (sessionId: string) => void;
  getFileOperationGeneration: () => number;
  invalidateFileOperations: () => void;

  /** 停止当前会话的生成。纯 store action:读 `_activeJobs`/`activeMessages`/`loadingSessionIds`,不再依赖 hook 闭包。 */
  stopGenerating: (options?: {
    silent?: boolean;
    skipLoadingUpdate?: boolean;
  }) => 'stopped' | 'no_local_job' | 'not_loading';
  /** 取消消息编辑:清空编辑态与文件选择,重置 editMode。 */
  cancelEdit: () => void;

  /** Updates an uploaded file by ID across composer selectedFiles and session messages */
  updateUploadedFile: (fileId: string, patch: Partial<UploadedFile>) => void;
  /** Removes uploaded files by ID across composer selectedFiles, activeMessages, and session messages */
  removeFilesFromStore: (fileIds: string[]) => void;

  setCurrentChatSettings: ChatSettingsUpdater;
}

export const useChatStore = create<ChatState & ChatActions>((set, get) => ({
  savedSessions: [],
  savedGroups: [],
  activeSessionId: null,
  activeMessages: [],
  searchTarget: null,
  pendingScrollToLatestId: null,
  pendingLockedApiKey: null,
  pendingChatSettings: null,

  ...createChatUiSlice<ChatState & ChatActions>(set),

  _activeJobs,
  _userScrolledUp,
  _fileDrafts,

  setSavedSessions: (value) =>
    set((state) => ({
      savedSessions: resolveUpdaterOrValue(value, state.savedSessions),
    })),

  setSavedGroups: (value) =>
    set((state) => ({
      savedGroups: resolveUpdaterOrValue(value, state.savedGroups),
    })),

  setActiveSessionId: (value, options) => {
    const nextValue = resolveUpdaterOrValue(value, get().activeSessionId);
    if (nextValue !== get().activeSessionId) _sessionLoadVersion += 1;
    set({
      activeSessionId: nextValue,
      searchTarget: options?.searchTarget ?? null,
      pendingScrollToLatestId: null,
      ...(nextValue !== get().activeSessionId ? { pendingLockedApiKey: null, pendingChatSettings: null } : {}),
    });
    if (options?.syncRoute !== false) {
      syncActiveSessionRoute(nextValue, options?.history ?? 'auto');
    }
  },

  setActiveMessages: (value) => {
    set((state) => {
      const activeMessages = resolveUpdaterOrValue(value, state.activeMessages);
      if (activeMessages !== state.activeMessages) _sessionLoadVersion += 1;
      return { activeMessages };
    });
  },

  beginSessionContentLoad: () => ++_sessionLoadVersion,
  getSessionLoadVersion: () => _sessionLoadVersion,

  refreshSessions: async () => {
    const refreshVersion = ++_sessionRefreshVersion;
    const { activeSessionId, activeMessages } = get();
    const sessionLoadVersion = get().beginSessionContentLoad();
    try {
      const metadataList = await dbService.getAllSessionMetadata();
      if (refreshVersion !== _sessionRefreshVersion) return;
      let rehydratedActiveMessages: SavedChatSession['messages'] | undefined;
      if (
        activeSessionId &&
        _sessionLoadVersion === sessionLoadVersion &&
        !get().loadingSessionIds.has(activeSessionId)
      ) {
        const fullActiveSession = await dbService.getSession(activeSessionId);
        if (refreshVersion !== _sessionRefreshVersion) return;
        const current = get();
        if (
          fullActiveSession &&
          current.activeSessionId === activeSessionId &&
          !current.loadingSessionIds.has(activeSessionId) &&
          current.activeMessages === activeMessages &&
          _sessionLoadVersion === sessionLoadVersion
        ) {
          const rehydrated = rehydrateSessionFiles(sanitizeSessionModel(fullActiveSession));
          rehydratedActiveMessages = rehydrated.messages;
          current.setActiveMessages(rehydratedActiveMessages);
        }
      }

      // A switch or generation during the read must also change which runtime
      // sessions are retained when the metadata list is merged.
      const current = get();
      current.setSavedSessions((prev) => {
        const adjustedPrev =
          rehydratedActiveMessages && activeSessionId
            ? prev.map((session) =>
                session.id === activeSessionId ? { ...session, messages: rehydratedActiveMessages } : session,
              )
            : prev;
        return mergeSessionMetadata(adjustedPrev, metadataList, {
          activeSessionId: current.activeSessionId,
          loadingSessionIds: current.loadingSessionIds,
        });
      });
    } catch (refreshError) {
      logService.error('Failed to refresh sessions from DB', { error: refreshError });
    }
  },

  refreshGroups: async () => {
    const refreshVersion = ++_groupRefreshVersion;
    try {
      const groups = await dbService.getAllGroups();
      if (refreshVersion === _groupRefreshVersion) set({ savedGroups: groups });
    } catch (refreshError) {
      logService.error('Failed to refresh groups from DB', { error: refreshError });
    }
  },

  setSessionLoading: (sessionId, isLoading) => {
    if (isLoading && sessionId === get().activeSessionId) _sessionLoadVersion += 1;
    if (isLoading) {
      _localLoadingSessionIds.add(sessionId);
    } else {
      _localLoadingSessionIds.delete(sessionId);
    }

    set((state) => {
      const next = new Set(state.loadingSessionIds);
      if (isLoading) next.add(sessionId);
      else next.delete(sessionId);

      const nextSavedSessions =
        !isLoading && sessionId !== state.activeSessionId
          ? state.savedSessions.map((session) =>
              session.id === sessionId && session.messages.length > 0 ? { ...session, messages: [] } : session,
            )
          : state.savedSessions;

      // 新一轮生成使旧的完成标记失效:本地清除即可(不广播,新一轮完成时会
      // 重新广播新的完成状态)。若该会话正好没有旧标记则保持原对象避免重渲染。
      const completedSessions =
        isLoading && sessionId in state.completedSessions
          ? Object.fromEntries(Object.entries(state.completedSessions).filter(([key]) => key !== sessionId))
          : state.completedSessions;

      return {
        loadingSessionIds: next,
        savedSessions: nextSavedSessions,
        completedSessions,
      };
    });

    broadcastSyncMessage({
      type: 'SESSION_LOADING',
      sessionId,
      isLoading,
      originId: TAB_ID,
      ts: Date.now(),
    });
  },

  markSessionCompleted: (sessionId, outcome) => {
    // 广播总是发送,让其他标签页各自判断是否需要显示(他们可能不在该会话页)。
    broadcastSyncMessage({ type: 'SESSION_COMPLETED', sessionId, outcome });
    // 本标签页正在实时观看该会话的生成完成,不需要提醒,跳过本地写入。
    if (get().activeSessionId === sessionId) {
      return;
    }
    set((state) => ({
      completedSessions: { ...state.completedSessions, [sessionId]: outcome },
    }));
  },

  markSessionViewed: (sessionId) => {
    broadcastSyncMessage({ type: 'SESSION_VIEWED', sessionId });
    set((state) => {
      if (!(sessionId in state.completedSessions)) {
        return state;
      }
      const next = { ...state.completedSessions };
      delete next[sessionId];
      return { completedSessions: next };
    });
  },

  getFileOperationGeneration: () => _fileOperationGeneration,

  invalidateFileOperations: () => {
    _fileOperationGeneration += 1;
  },

  stopGenerating: (options = {}) => {
    const { silent = false, skipLoadingUpdate = false } = options;
    const {
      activeSessionId,
      activeMessages,
      _activeJobs: activeJobs,
      setSessionLoading,
      updateAndPersistSessions,
    } = get();
    const isLoading = activeSessionId ? get().loadingSessionIds.has(activeSessionId) : false;

    if (!activeSessionId || !isLoading) return 'not_loading';

    const loadingMessage = activeMessages.find((message) => message.isLoading);
    if (loadingMessage) {
      const generationId = loadingMessage.id;
      const controller = activeJobs.current.get(generationId);

      if (controller) {
        logService.warn(
          `User stopped generation for session ${activeSessionId}, job ${generationId}. Silent: ${silent}`,
        );
        controller.abort();

        // Also ask the api container to abort the upstream Gemini
        // connection (the stream journal keeps the upstream alive across
        // browser disconnects). Fire-and-forget; the local abort drives UI.
        // The job secret must be read before the pending record is cleared.
        void abortServerStreamJob(generationId, {
          jobSecret: readPendingStreamJob(activeSessionId)?.secret,
        });
        clearPendingStreamJob(activeSessionId);

        if (!silent) {
          updateAndPersistSessions((prev) =>
            updateMessageInSessions(prev, activeSessionId, generationId, {
              isLoading: false,
              generationEndTime: new Date(),
              stoppedByUser: true,
            }),
          );
        }

        if (!skipLoadingUpdate) {
          finishActiveGenerationJob({
            activeJobs,
            setSessionLoading,
            sessionId: activeSessionId,
            generationId,
          });
        } else {
          holdSessionLoadingForGenerationHandoff(activeJobs, activeSessionId);
          unregisterActiveGenerationJob(activeJobs, generationId);
        }
        return 'stopped';
      }

      logService.error(
        `Could not find active job to stop for generationId: ${generationId}. Requesting cross-tab abort.`,
      );
      broadcastSyncMessage({ type: 'ABORT_GENERATION', sessionId: activeSessionId, originId: TAB_ID });
      return 'no_local_job';
    }

    logService.warn(
      `stopGenerating called for session ${activeSessionId}, but no loading message was found. Leaving other active jobs untouched.`,
    );

    if (hasActiveGenerationJobForSession(activeJobs, activeSessionId)) {
      return 'stopped';
    }

    // Remote tab is loading (synced isLoading) without a local job.
    // Broadcast the abort request and let the owner tab handle cleanup and
    // broadcast the resulting SESSION_LOADING=false. The stale-check loop
    // (clearStaleRemoteLoading, every 30s) will clean up orphaned entries
    // if the owner tab crashed before it could respond.
    broadcastSyncMessage({ type: 'ABORT_GENERATION', sessionId: activeSessionId, originId: TAB_ID });
    return 'no_local_job';
  },

  cancelEdit: () => {
    logService.info('User cancelled message edit.');
    const { setCommandedInput, setSelectedFiles, setEditingMessageId, setEditMode, setAppFileError, activeSessionId } =
      get();
    const savedDraft = activeSessionId ? (useChatDraftStore.getState().drafts[activeSessionId]?.inputText ?? '') : '';
    const savedFiles = activeSessionId ? (get()._fileDrafts.current[activeSessionId] ?? []) : [];
    setCommandedInput({ text: savedDraft, id: Date.now() });
    setSelectedFiles(savedFiles);
    setEditingMessageId(null);
    setEditMode('resend'); // Reset to default
    setAppFileError(null);
  },

  updateAndPersistSessions: (updater, options = {}) => {
    const { persist = true } = options;
    const { savedSessions, activeSessionId, activeMessages, loadingSessionIds } = get();

    const virtualFullSessions = createVirtualFullSessions(savedSessions, activeSessionId, activeMessages);

    // 新建会话没有手动顺序，必须在排序前落到所属桶顶；没有新会话时返回原引用，
    // 下面的 identity 检查才能继续守住流式热路径。
    const newFullSessions = placeNewSessionsAtBucketTop(virtualFullSessions, updater(virtualFullSessions));

    sortSessionsInPlace(newFullSessions);

    // The streaming hot path calls updateAndPersistSessions idempotently on
    // every chunk (thinkingSource/resume stamps). When the updater preserved
    // every reference (no field actually changed), bail out before touching
    // state, persistence, or any subscriber — the set() below would otherwise
    // rebuild savedSessions and cascade re-renders through every consumer.
    if (newFullSessions === virtualFullSessions) {
      return;
    }

    if (activeSessionId) {
      const newActiveSession = newFullSessions.find((session) => session.id === activeSessionId);
      if (newActiveSession && newActiveSession.messages !== activeMessages) {
        _sessionLoadVersion += 1;
        const scrollId = options.scrollToLatestId;
        if (scrollId && newActiveSession.messages.at(-1)?.id === scrollId) {
          set({ activeMessages: newActiveSession.messages, pendingScrollToLatestId: scrollId, searchTarget: null });
        } else {
          set({ activeMessages: newActiveSession.messages });
        }
      }
    }

    const { modifiedSessions, deletedSessionIds } = getSessionPersistenceChanges(virtualFullSessions, newFullSessions);
    const persistence =
      persist && (modifiedSessions.length > 0 || deletedSessionIds.length > 0)
        ? persistSessionChanges({
            modifiedSessions,
            deletedSessionIds,
            activeSessionId,
            sessionPersistVersions: _sessionPersistVersion,
            getSession: dbService.getSession.bind(dbService),
            saveSession: dbService.saveSession.bind(dbService),
            saveSessionMetadata: dbService.saveSessionMetadata?.bind(dbService),
            saveManySessionMetadata: dbService.saveManySessionMetadata?.bind(dbService),
            deleteSession: dbService.deleteSession.bind(dbService),
            broadcastSyncMessage,
          })
        : undefined;
    void persistence?.catch((persistenceError) =>
      logService.error('Failed to persist session updates', { error: persistenceError }),
    );

    const metadataOnly = stripStoredSessionMessages(newFullSessions, activeSessionId, loadingSessionIds);

    // 会话被删除后不应残留完成标记(删除通过 updater 里的 filter 完成)。
    // 常见路径(无删除)保持原对象引用,避免无谓重渲染。
    const completedSessionIds = new Set(deletedSessionIds);
    set((state) => ({
      savedSessions: metadataOnly,
      completedSessions:
        completedSessionIds.size > 0
          ? Object.fromEntries(Object.entries(state.completedSessions).filter(([key]) => !completedSessionIds.has(key)))
          : state.completedSessions,
    }));
    return persistence;
  },

  updateSessionById: (sessionId, updater, options) => {
    get().updateAndPersistSessions(
      (prevSessions) => updateSessionByIdInSessions(prevSessions, sessionId, updater),
      options,
    );
  },

  updateActiveSession: (updater, options) => {
    const { activeSessionId } = get();
    if (!activeSessionId) return;
    get().updateSessionById(activeSessionId, updater, options);
  },

  updateMessageInSession: (sessionId, messageId, updater, options) => {
    get().updateSessionById(
      sessionId,
      (session) => updateMessageInSessions([session], sessionId, messageId, updater)[0],
      options,
    );
  },

  updateMessageInActiveSession: (messageId, updater, options) => {
    const { activeSessionId } = get();
    if (!activeSessionId) return;
    get().updateMessageInSession(activeSessionId, messageId, updater, options);
  },

  appendMessageToSession: (sessionId, message, options) => {
    get().updateSessionById(
      sessionId,
      (session) => ({
        ...session,
        messages: [...session.messages, message],
        timestamp: Date.now(),
        ...(session.blank ? { blank: false } : {}),
      }),
      options,
    );
  },

  appendMessageToActiveSession: (message, options) => {
    const { activeSessionId } = get();
    if (!activeSessionId) return;
    get().appendMessageToSession(activeSessionId, message, options);
  },

  updateUploadedFile: (fileId, patch) => {
    const changedSessionIds = new Set<string>();

    set((state) => {
      let hasInSelected = false;
      const nextSelected = state.selectedFiles.map((file) => {
        if (file.id === fileId) {
          hasInSelected = true;
          return { ...file, ...patch };
        }
        return file;
      });

      const updateFiles = (files: UploadedFile[]) => {
        let changed = false;
        const next = files.map((file) => {
          if (file.id !== fileId) return file;
          changed = true;
          return { ...file, ...patch };
        });
        return changed ? next : files;
      };
      let hasActiveChange = false;
      const nextActiveMessages = state.activeMessages.map((message) => {
        const updated = mapMessageFiles(message, updateFiles);
        if (updated !== message) hasActiveChange = true;
        return updated;
      });

      if (hasActiveChange && state.activeSessionId) {
        changedSessionIds.add(state.activeSessionId);
      }

      let hasSessionChange = false;
      const nextSessions = state.savedSessions.map((session) => {
        if (!session.messages || session.messages.length === 0) return session;

        let hasMsgChange = false;
        const nextMessages = session.messages.map((message) => {
          const updated = mapMessageFiles(message, updateFiles);
          if (updated !== message) hasMsgChange = true;
          return updated;
        });

        if (hasMsgChange) {
          hasSessionChange = true;
          changedSessionIds.add(session.id);
          return { ...session, messages: nextMessages };
        }
        return session;
      });

      if (!hasInSelected && !hasActiveChange && !hasSessionChange) {
        return state;
      }

      return {
        selectedFiles: hasInSelected ? nextSelected : state.selectedFiles,
        activeMessages: hasActiveChange ? nextActiveMessages : state.activeMessages,
        savedSessions: hasSessionChange ? nextSessions : state.savedSessions,
      };
    });

    if (changedSessionIds.size > 0) {
      const currentSessions = get().savedSessions;
      const currentActiveMessages = get().activeMessages;
      const currentActiveSessionId = get().activeSessionId;

      for (const sessionId of changedSessionIds) {
        const session = currentSessions.find((sess) => sess.id === sessionId);
        if (session) {
          const fullSession: SavedChatSession = {
            ...session,
            messages: sessionId === currentActiveSessionId ? currentActiveMessages : session.messages,
          };
          dbService
            .saveSession(fullSession)
            .catch((persistenceError) =>
              logService.error('Failed to persist session file update', { sessionId, error: persistenceError }),
            );
        }
      }
    }
  },

  removeFilesFromStore: (fileIds) => {
    if (!fileIds || fileIds.length === 0) return;
    const targetSet = new Set(fileIds);

    set((state) => {
      const nextSelected = state.selectedFiles.filter((file) => !targetSet.has(file.id));
      const hasSelectedChange = nextSelected.length !== state.selectedFiles.length;

      const removeFiles = (files: UploadedFile[]) => {
        const remaining = files.filter((file) => !targetSet.has(file.id));
        return remaining.length === files.length ? files : remaining.length > 0 ? remaining : undefined;
      };
      let hasActiveChange = false;
      const nextActiveMessages = state.activeMessages.map((message) => {
        const updated = mapMessageFiles(message, removeFiles);
        if (updated !== message) hasActiveChange = true;
        return updated;
      });

      let hasSessionChange = false;
      const nextSessions = state.savedSessions.map((session) => {
        if (!session.messages || session.messages.length === 0) return session;
        let hasMsgChange = false;
        const nextMessages = session.messages.map((message) => {
          const updated = mapMessageFiles(message, removeFiles);
          if (updated !== message) hasMsgChange = true;
          return updated;
        });

        if (hasMsgChange) {
          hasSessionChange = true;
          return { ...session, messages: nextMessages };
        }
        return session;
      });

      if (!hasSelectedChange && !hasActiveChange && !hasSessionChange) {
        return state;
      }

      return {
        selectedFiles: hasSelectedChange ? nextSelected : state.selectedFiles,
        activeMessages: hasActiveChange ? nextActiveMessages : state.activeMessages,
        savedSessions: hasSessionChange ? nextSessions : state.savedSessions,
      };
    });
  },

  updateAndPersistGroups: (updater) => {
    const { savedGroups } = get();
    const newGroups = updater(savedGroups);
    const previousById = new Map(savedGroups.map((group) => [group.id, group]));
    const nextIds = new Set(newGroups.map((group) => group.id));
    const changedGroups = newGroups.filter((group) => previousById.get(group.id) !== group);
    const deletedIds = savedGroups.filter((group) => !nextIds.has(group.id)).map((group) => group.id);
    if (changedGroups.length || deletedIds.length) {
      _groupRefreshVersion += 1;
      dbService
        .saveGroupChanges(changedGroups, deletedIds)
        .then(() => broadcastSyncMessage({ type: 'GROUPS_UPDATED' }))
        .catch((persistenceError) => logService.error('Failed to persist group updates', { error: persistenceError }));
    }
    set({ savedGroups: newGroups });
  },

  importHistory: async (sessions, groups) => {
    const { savedSessions, savedGroups } = get();
    const sessionIds = new Set(savedSessions.map((session) => session.id));
    const groupIds = new Set(savedGroups.map((group) => group.id));
    const incoming = new Map<string, SavedChatSession>();
    for (const session of sessions) {
      if (!sessionIds.has(session.id) && !incoming.has(session.id)) {
        incoming.set(session.id, sanitizeSessionModel(session));
      }
    }
    const ordered = placeNewSessionsAtBucketTop(savedSessions, [...savedSessions, ...incoming.values()]);
    const imported = await dbService.importChatHistory(
      ordered.filter((session) => incoming.has(session.id)),
      groups.filter((group) => !groupIds.has(group.id)),
    );
    if (imported.sessions.length === 0 && imported.groups.length === 0) return;
    if (imported.sessions.length) _sessionRefreshVersion += 1;
    if (imported.groups.length) _groupRefreshVersion += 1;

    set((state) => {
      const currentSessionIds = new Set(state.savedSessions.map((session) => session.id));
      const currentGroupIds = new Set(state.savedGroups.map((group) => group.id));
      return {
        savedSessions: sortSessionsInPlace([
          ...state.savedSessions,
          ...imported.sessions
            .filter((session) => !currentSessionIds.has(session.id))
            .map((session) => ({ ...session, messages: [] })),
        ]),
        savedGroups: [...state.savedGroups, ...imported.groups.filter((group) => !currentGroupIds.has(group.id))],
      };
    });
    if (imported.sessions.length) {
      for (const session of imported.sessions) autoIndexingQueue.enqueueSession(session);
      broadcastSyncMessage({ type: 'SESSIONS_UPDATED' });
    }
    if (imported.groups.length) broadcastSyncMessage({ type: 'GROUPS_UPDATED' });
  },

  setCurrentChatSettings: (updater) => {
    const { activeSessionId, pendingChatSettings, pendingLockedApiKey } = get();
    if (!activeSessionId) {
      const currentBase: ChatSettings = {
        ...DEFAULT_CHAT_SETTINGS,
        ...(pendingChatSettings ?? {}),
        lockedApiKey: pendingLockedApiKey,
      };
      const nextSettings = updater(currentBase);
      if (nextSettings === currentBase) {
        return;
      }
      set({
        pendingLockedApiKey: nextSettings.lockedApiKey ?? null,
        pendingChatSettings: nextSettings,
      });
      return;
    }
    const hasSession = get().savedSessions.some((session) => session.id === activeSessionId);
    if (!hasSession) {
      const currentBase: ChatSettings = {
        ...DEFAULT_CHAT_SETTINGS,
        ...(pendingChatSettings ?? {}),
        lockedApiKey: pendingLockedApiKey,
      };
      const nextSettings = updater(currentBase);
      set({
        pendingLockedApiKey: nextSettings.lockedApiKey ?? null,
        pendingChatSettings: nextSettings,
      });
      return;
    }
    get().updateAndPersistSessions((prevSessions) =>
      updateSessionByIdInSessions(prevSessions, activeSessionId, (session) => {
        const nextSettings = updater(session.settings);
        if (nextSettings === session.settings) {
          return session;
        }
        return {
          ...session,
          settings: nextSettings,
        };
      }),
    );
  },
}));

setupChatStoreSync({
  store: useChatStore,
  localLoadingSessionIds: _localLoadingSessionIds,
  activeJobs: _activeJobs,
});
setupLastActiveSessionSync(useChatStore);
