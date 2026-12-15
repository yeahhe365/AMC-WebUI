import { useCallback, type Dispatch, type SetStateAction, useEffect, useRef, type MutableRefObject } from 'react';
import {
  type AppSettings,
  type SavedChatSession,
  type ChatGroup,
  type UploadedFile,
  type ChatMessage,
  type InputCommand,
} from '@/types';
import { logService } from '@/services/logService';
import { createNewSession, rehydrateSessionFiles } from '@/utils/chat/session';
import { dbService } from '@/services/db/dbService';
import { useChatStore, type SetActiveSessionOptions } from '@/stores/chatStore';
import { useChatDraftStore } from '@/stores/chatDraftStore';
import { useUIStore } from '@/stores/uiStore';
import { toastError } from '@/stores/toastStore';
import { syncActiveSessionRoute } from '@/stores/sync/sessionRouteSync';
import { getTranslator } from '@/i18n/translations';
import { resolveAppLanguage } from '@/i18n/languageRegistry';
import {
  DEFAULT_MAX_RETAINED_RUNTIME_SESSIONS,
  cleanupSessionFilePreviews,
  clearSessionDraftFiles,
  getSessionDraftFiles,
  retainRuntimeSession,
  storeSessionDraftFiles,
  toSessionMetadata,
  touchRecentSessionId,
} from './sessionLoaderDrafts';
import { loadInitialSessionData } from './sessionInitialLoad';
import {
  createSettingsForNewChat,
  type SessionLoaderHistoryOptions,
  type SessionLoaderStartOptions,
} from './sessionLoaderSettings';
import { sanitizeSessionModel } from '@/stores/sessionModels';
import { focusChatInput } from '@/utils/chat-input/focus';
import { closeMediaNavPanel } from '@/stores/mediaNavStore';

interface StartNewChatOptions extends SessionLoaderStartOptions {
  /** 新会话要归属的分组 id；不传保持原行为（未分组）。 */
  groupId?: string | null;
}

interface LoadChatSessionOptions extends SessionLoaderHistoryOptions {
  searchTarget?: SetActiveSessionOptions['searchTarget'];
  openChatView?: boolean;
}

interface UseSessionLoaderProps {
  appSettings: AppSettings;
  setSavedSessions: Dispatch<SetStateAction<SavedChatSession[]>>;
  setSavedGroups: Dispatch<SetStateAction<ChatGroup[]>>;
  setActiveSessionId: (value: SetStateAction<string | null>, options?: SetActiveSessionOptions) => void;
  setActiveMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setSelectedFiles: Dispatch<SetStateAction<UploadedFile[]>>;
  setEditingMessageId: Dispatch<SetStateAction<string | null>>;
  setCommandedInput: Dispatch<SetStateAction<InputCommand | null>>;
  setAppFileError?: Dispatch<SetStateAction<string | null>>;
  updateAndPersistSessions: (
    updater: (prev: SavedChatSession[]) => SavedChatSession[],
    options?: { persist?: boolean },
  ) => void | Promise<void>;
  activeChat: SavedChatSession | undefined;
  userScrolledUpRef: MutableRefObject<boolean>;
  selectedFiles: UploadedFile[];
  fileDraftsRef: MutableRefObject<Record<string, UploadedFile[]>>;
  activeSessionId: string | null;
  savedSessions: SavedChatSession[];
}

export const useSessionLoader = ({
  appSettings,
  setSavedSessions,
  setSavedGroups,
  setActiveSessionId,
  setActiveMessages,
  setSelectedFiles,
  setEditingMessageId,
  setCommandedInput,
  setAppFileError = () => undefined,
  updateAndPersistSessions,
  activeChat,
  userScrolledUpRef,
  selectedFiles,
  fileDraftsRef,
  activeSessionId,
  savedSessions,
}: UseSessionLoaderProps) => {
  const sessionViewRequestIdRef = useRef(0);
  const recentSessionIdsRef = useRef<string[]>([]);

  const buildSettingsForNewChat = useCallback(
    (
      explicitTemplateSession: SavedChatSession | undefined,
      inheritTemplateModel: boolean,
      excludeTemplateSessionId?: string | null,
    ) =>
      createSettingsForNewChat({
        appSettings,
        savedSessions,
        explicitTemplateSession,
        inheritTemplateModel,
        excludeTemplateSessionId,
      }),
    [appSettings, savedSessions],
  );

  const normalizeSessionModel = useCallback((session: SavedChatSession) => sanitizeSessionModel(session), []);

  const mergeSessionMetadata = useCallback(
    (session: SavedChatSession) => {
      setSavedSessions((prev) => {
        const metadata = toSessionMetadata(session);
        const exists = prev.some((savedSession) => savedSession.id === session.id);

        if (exists) {
          return prev.map((savedSession) =>
            savedSession.id === session.id ? { ...savedSession, ...metadata } : savedSession,
          );
        }

        return [metadata, ...prev];
      });
    },
    [setSavedSessions],
  );

  const retainOutgoingSessionRuntime = useCallback(() => {
    if (!activeSessionId || !activeChat || activeChat.messages.length === 0) {
      return;
    }

    const runtimeSession = normalizeSessionModel(activeChat);
    recentSessionIdsRef.current = touchRecentSessionId(recentSessionIdsRef.current, activeSessionId);
    const loadingSessionIds = useChatStore.getState().loadingSessionIds;

    setSavedSessions((prev) =>
      retainRuntimeSession(prev, activeSessionId, runtimeSession, {
        recentSessionIds: recentSessionIdsRef.current,
        protectedSessionIds: loadingSessionIds,
        maxRetained: DEFAULT_MAX_RETAINED_RUNTIME_SESSIONS,
      }),
    );
  }, [activeChat, activeSessionId, normalizeSessionModel, setSavedSessions]);

  const retainOutgoingSessionDraft = useCallback(
    (options?: { skipSessionId?: string }) => {
      if (!activeSessionId || activeSessionId === options?.skipSessionId) {
        return;
      }

      retainOutgoingSessionRuntime();
      // The composer uses the message's files while editing. Keep the draft
      // captured before the edit, including its pending persistence.
      const draftFiles = useChatStore.getState().editingMessageId
        ? fileDraftsRef.current[activeSessionId]
        : selectedFiles;
      if (draftFiles) {
        storeSessionDraftFiles(fileDraftsRef.current, activeSessionId, draftFiles);
        if (draftFiles.length === 0) {
          void dbService.deleteDraftFiles(activeSessionId);
        } else {
          void dbService.saveDraftFiles(activeSessionId, draftFiles);
        }
      }

      cleanupSessionFilePreviews(activeChat);
    },
    [activeChat, activeSessionId, fileDraftsRef, retainOutgoingSessionRuntime, selectedFiles],
  );

  // A session read can finish after the outgoing composer has changed.
  const retainOutgoingSessionDraftRef = useRef(retainOutgoingSessionDraft);
  retainOutgoingSessionDraftRef.current = retainOutgoingSessionDraft;

  const restoreDraftFiles = useCallback(
    (sessionId: string, draftFiles: UploadedFile[]) => {
      storeSessionDraftFiles(fileDraftsRef.current, sessionId, draftFiles);
      setSelectedFiles(draftFiles);
    },
    [fileDraftsRef, setSelectedFiles],
  );

  const applyLoadedSession = useCallback(
    (session: SavedChatSession, draftFiles: UploadedFile[], options: LoadChatSessionOptions) => {
      const rehydrated = rehydrateSessionFiles(normalizeSessionModel(session));

      recentSessionIdsRef.current = touchRecentSessionId(recentSessionIdsRef.current, rehydrated.id);
      setCommandedInput(null);
      setEditingMessageId(null);
      setActiveMessages(rehydrated.messages);
      if (options.openChatView) {
        useUIStore.getState().setActiveView('chat', { history: 'none' });
      }
      setActiveSessionId(rehydrated.id, { history: options.history, searchTarget: options.searchTarget });
      mergeSessionMetadata(rehydrated);
      restoreDraftFiles(rehydrated.id, draftFiles);
      if (!options.searchTarget) focusChatInput(0);

      // 用户打开该会话 = 已查看,清除侧边栏完成标记(并广播让其他标签页同步清除)。
      useChatStore.getState().markSessionViewed(rehydrated.id);

      return rehydrated;
    },
    [
      mergeSessionMetadata,
      restoreDraftFiles,
      normalizeSessionModel,
      setActiveMessages,
      setActiveSessionId,
      setCommandedInput,
      setEditingMessageId,
    ],
  );

  const startNewChat = useCallback(
    (explicitTemplateSession?: SavedChatSession, options?: StartNewChatOptions) => {
      sessionViewRequestIdRef.current += 1;
      const history = options?.history ?? 'push';
      const targetGroupId = options?.groupId ?? null;
      const templateSession = explicitTemplateSession ?? activeChat;
      const inheritTemplateModel = options?.inheritTemplateModel ?? Boolean(explicitTemplateSession);
      setAppFileError(null);
      useChatStore.getState().invalidateFileOperations();

      const isEmptyChat = activeChat && activeChat.messages.length === 0 && !activeChat.settings.systemInstruction;
      if (isEmptyChat && activeSessionId) {
        useChatDraftStore.getState().hydrateLegacySessionDraft(activeSessionId);
      }
      const hasSessionDraft = activeSessionId && Boolean(useChatDraftStore.getState().drafts[activeSessionId]);

      if (isEmptyChat && !hasSessionDraft && selectedFiles.length === 0) {
        logService.info('Already on an empty chat, reusing session.');
        userScrolledUpRef.current = false;
        const settingsForReusedChat = buildSettingsForNewChat(templateSession, inheritTemplateModel, activeSessionId);

        setCommandedInput({ text: '', id: Date.now(), mode: 'replace' });
        setSelectedFiles([]);
        setEditingMessageId(null);
        setActiveMessages([]);
        if (activeSessionId) {
          clearSessionDraftFiles(fileDraftsRef.current, activeSessionId);
          void dbService.deleteDraftFiles(activeSessionId);
          updateAndPersistSessions((prev) =>
            prev.map((session) =>
              session.id === activeSessionId
                ? {
                    ...session,
                    title: 'New Chat',
                    timestamp: Date.now(),
                    messages: [],
                    settings: settingsForReusedChat,
                    // 空会话已在目标分组时为无操作；在其它/未分组时移入目标分组，避免产生幽灵空会话。
                    groupId: targetGroupId,
                  }
                : session,
            ),
          );
        }

        closeMediaNavPanel();
        focusChatInput(0);
        return;
      }

      logService.info('Starting new chat session.');
      userScrolledUpRef.current = false;

      retainOutgoingSessionDraft();

      const settingsForNewChat = buildSettingsForNewChat(templateSession, inheritTemplateModel);

      const newSession = createNewSession(settingsForNewChat, [], 'New Chat', targetGroupId, 'default');

      recentSessionIdsRef.current = touchRecentSessionId(recentSessionIdsRef.current, newSession.id);
      const previousUrl = globalThis.location?.href;
      setActiveMessages([]);
      setActiveSessionId(newSession.id, { syncRoute: false });
      const persistence = updateAndPersistSessions((prev) => [newSession, ...prev]);
      // Publish the new URL after a reload can restore the session from IndexedDB.
      void Promise.resolve(persistence).then(
        () => {
          if (useChatStore.getState().activeSessionId === newSession.id) {
            syncActiveSessionRoute(newSession.id, globalThis.location?.href === previousUrl ? history : 'none');
          }
        },
        () => undefined,
      );

      setSelectedFiles([]);

      setEditingMessageId(null);

      closeMediaNavPanel();
      focusChatInput(0);
    },
    [
      activeChat,
      updateAndPersistSessions,
      setActiveSessionId,
      setActiveMessages,
      setSelectedFiles,
      selectedFiles,
      setEditingMessageId,
      userScrolledUpRef,
      activeSessionId,
      fileDraftsRef,
      setCommandedInput,
      setAppFileError,
      buildSettingsForNewChat,
      retainOutgoingSessionDraft,
    ],
  );

  const loadChatSession = useCallback(
    async (
      sessionId: string,
      { history = 'push', openChatView = false, searchTarget }: LoadChatSessionOptions = {},
    ) => {
      const requestId = ++sessionViewRequestIdRef.current;
      const startingView = useUIStore.getState().activeView;
      const isCurrentRequest = () =>
        requestId === sessionViewRequestIdRef.current &&
        (!openChatView || useUIStore.getState().activeView === startingView);

      if (openChatView && useChatStore.getState().activeSessionId === sessionId) {
        if (startingView !== 'chat') {
          useUIStore.getState().setActiveView('chat', { history: 'none' });
          syncActiveSessionRoute(sessionId, history);
        }
        useChatStore.setState({ searchTarget: searchTarget ?? null });
        if (!searchTarget) focusChatInput(0);
        return;
      }

      logService.info(`Loading chat session: ${sessionId}`);
      try {
        const memoryFiles = getSessionDraftFiles(fileDraftsRef.current, sessionId);
        const [sessionToLoad, draftFiles] = await Promise.all([
          dbService.getSession(sessionId),
          memoryFiles.length > 0 ? memoryFiles : dbService.getDraftFiles(sessionId).catch(() => []),
        ]);

        if (!isCurrentRequest()) {
          return;
        }

        if (sessionToLoad) {
          retainOutgoingSessionDraftRef.current({ skipSessionId: sessionId });
          userScrolledUpRef.current = false;
          applyLoadedSession(sessionToLoad, draftFiles, { history, openChatView, searchTarget });
          return;
        }
        logService.warn(`Session ${sessionId} not found.`);
      } catch (loadSessionError) {
        if (!isCurrentRequest()) {
          return;
        }
        logService.error('Error loading chat session:', loadSessionError);
      }

      if (openChatView) {
        toastError(getTranslator(resolveAppLanguage(appSettings.language))('historyOpenChatFailed'));
        return;
      }
      startNewChat(undefined, { history });
    },
    [appSettings.language, startNewChat, userScrolledUpRef, fileDraftsRef, applyLoadedSession],
  );

  const loadInitialData = useCallback(async () => {
    await loadInitialSessionData({
      appSettings,
      setSavedSessions,
      setSavedGroups,
      setActiveSessionId,
      setActiveMessages,
      restoreDraftFiles,
      updateAndPersistSessions,
      startNewChat,
    });
    const currentActiveId = useChatStore.getState().activeSessionId;
    if (currentActiveId) {
      recentSessionIdsRef.current = touchRecentSessionId(recentSessionIdsRef.current, currentActiveId);
    }
  }, [
    appSettings,
    setSavedSessions,
    setSavedGroups,
    startNewChat,
    setActiveSessionId,
    setActiveMessages,
    restoreDraftFiles,
    updateAndPersistSessions,
  ]);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === '/library') {
        sessionViewRequestIdRef.current += 1;
        useUIStore.getState().setActiveView('library', { history: 'none' });
        return;
      }

      useUIStore.getState().setActiveView('chat', { history: 'none' });

      const match = window.location.pathname.match(/^\/chat\/([^/]+)$/);
      const sessionId = match ? match[1] : null;

      if (sessionId) {
        loadChatSession(sessionId, { history: 'none' });
      } else if (window.location.pathname === '/') {
        startNewChat(undefined, { history: 'none' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [loadChatSession, startNewChat]);

  useEffect(() => {
    if (!activeSessionId) {
      return;
    }

    const isEditing = Boolean(useChatStore.getState().editingMessageId);
    if (isEditing) {
      return;
    }

    storeSessionDraftFiles(fileDraftsRef.current, activeSessionId, selectedFiles);

    if (selectedFiles.length === 0) {
      void dbService.deleteDraftFiles(activeSessionId);
      return;
    }

    const timer = setTimeout(() => {
      void dbService.saveDraftFiles(activeSessionId, selectedFiles);
    }, 200);

    return () => clearTimeout(timer);
  }, [activeSessionId, selectedFiles, fileDraftsRef]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const state = useChatStore.getState();
      if (state.activeSessionId && !state.editingMessageId && state.selectedFiles.length > 0) {
        void dbService.saveDraftFiles(state.activeSessionId, state.selectedFiles);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  return {
    startNewChat,
    loadChatSession,
    loadInitialData,
  };
};
