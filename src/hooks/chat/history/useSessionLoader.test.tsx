import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MediaResolution, type ChatGroup, type ChatMessage, type SavedChatSession } from '@/types';

const {
  mockCreateNewSession,
  mockCleanupFilePreviewUrls,
  mockGetSession,
  mockRehydrateSessionFiles,
  mockResolveSupportedModelId,
  mockSaveDraftFiles,
  mockGetDraftFiles,
  mockDeleteDraftFiles,
} = vi.hoisted(() => ({
  mockCreateNewSession: vi.fn((..._args: unknown[]) => ({
    id: 'new-session',
    title: 'New Session',
    timestamp: Date.now(),
    messages: [],
    settings: { modelId: 'gemini-2.5-flash' },
    groupId: null as string | null,
  })),
  mockCleanupFilePreviewUrls: vi.fn(),
  mockGetSession: vi.fn(),
  mockRehydrateSessionFiles: vi.fn((session: SavedChatSession) => session),
  mockResolveSupportedModelId: vi.fn((modelId: string | undefined, fallback: string) => modelId ?? fallback),
  mockSaveDraftFiles: vi.fn<(...args: any[]) => Promise<any>>(async () => undefined),
  mockGetDraftFiles: vi.fn<(...args: any[]) => Promise<any>>(async () => []),
  mockDeleteDraftFiles: vi.fn<(...args: any[]) => Promise<any>>(async () => undefined),
}));

vi.mock('@/services/db/dbService', async () => {
  const { createDbServiceMockModule } = await import('@/test/doubles/moduleMocks');

  return createDbServiceMockModule({
    getSession: mockGetSession,
    saveDraftFiles: mockSaveDraftFiles,
    getDraftFiles: mockGetDraftFiles,
    deleteDraftFiles: mockDeleteDraftFiles,
  });
});

vi.mock('@/utils/chat/session', () => ({
  createNewSession: mockCreateNewSession,
  rehydrateSessionFiles: mockRehydrateSessionFiles,
}));

vi.mock('@/utils/file/filePreviewUrls', () => ({
  cleanupFilePreviewUrls: mockCleanupFilePreviewUrls,
}));

vi.mock('@/utils/model/modelSorting', () => ({
  resolveSupportedModelId: mockResolveSupportedModelId,
}));

import { useSessionLoader } from './useSessionLoader';
import { dbService } from '@/services/db/dbService';
import { ACTIVE_CHAT_SESSION_ID_KEY } from '@/constants/storageKeys';
import { useChatDraftStore } from '@/stores/chatDraftStore';
import { useChatStore } from '@/stores/chatStore';
import { createChatMessage, createChatSettings, createSavedChatSession } from '@/test/data/factories';
import { createSessionLoaderProps, type SessionLoaderPropsOverrides } from '@/test/hooks/factories';
import { createDeferred, flushPromises, renderHook } from '@/test/render/renderer';

const createSession = (id: string, title: string): SavedChatSession =>
  createSavedChatSession({
    id,
    title,
    timestamp: Date.now(),
    messages: [
      createChatMessage({
        id: `${id}-message`,
        content: `${title} content`,
      }),
    ],
    settings: createChatSettings({
      modelId: 'gemini-2.5-flash',
      topP: 0.95,
      topK: 64,
      showThoughts: true,
      thinkingLevel: 'HIGH',
      mediaResolution: MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED,
    }),
  });

describe('useSessionLoader', () => {
  const renderSessionLoader = (overrides: SessionLoaderPropsOverrides = {}) =>
    renderHook(() =>
      useSessionLoader(
        createSessionLoaderProps({
          appSettings: { modelId: 'gemini-2.5-flash', ...overrides.appSettings },
          ...overrides,
        }),
      ),
    );

  beforeEach(() => {
    vi.clearAllMocks();
    useChatDraftStore.setState({ drafts: {} });
  });

  it('keeps the newest session selection when earlier loads resolve later', async () => {
    const olderRequest = createDeferred<SavedChatSession | null>();
    const newerRequest = createDeferred<SavedChatSession | null>();

    mockGetSession
      .mockImplementationOnce(() => olderRequest.promise)
      .mockImplementationOnce(() => newerRequest.promise);

    const setSavedSessions = vi.fn();
    const setSavedGroups = vi.fn();
    const setActiveSessionId = vi.fn();
    const setActiveMessages = vi.fn();
    const setSelectedFiles = vi.fn();
    const setEditingMessageId = vi.fn();
    const setCommandedInput = vi.fn();
    const updateAndPersistSessions = vi.fn();

    const { result, unmount } = renderSessionLoader({
      setSavedSessions,
      setSavedGroups,
      setActiveSessionId,
      setActiveMessages,
      setSelectedFiles,
      setEditingMessageId,
      setCommandedInput,
      updateAndPersistSessions,
      activeSessionId: 'sidebar-active',
    });

    act(() => {
      void result.current.loadChatSession('older-session');
      void result.current.loadChatSession('newer-session');
    });

    const newerSession = createSession('newer-session', 'Newer Session');
    await act(async () => {
      newerRequest.resolve(newerSession);
      await flushPromises();
    });

    expect(setActiveSessionId).toHaveBeenLastCalledWith('newer-session', { history: 'push' });
    expect((setActiveMessages.mock.calls.at(-1)?.[0] as ChatMessage[])[0]?.content).toBe('Newer Session content');

    const olderSession = createSession('older-session', 'Older Session');
    await act(async () => {
      olderRequest.resolve(olderSession);
      await flushPromises();
    });

    expect(setActiveSessionId).toHaveBeenLastCalledWith('newer-session', { history: 'push' });
    expect((setActiveMessages.mock.calls.at(-1)?.[0] as ChatMessage[])[0]?.content).toBe('Newer Session content');

    expect(setSavedGroups).not.toHaveBeenCalled();
    unmount();
  });

  it('pushes browser history when loading a different session from the UI', async () => {
    mockGetSession.mockResolvedValueOnce(createSession('session-next', 'Next Session'));

    const setActiveSessionId = vi.fn();

    const { result, unmount } = renderSessionLoader({
      setActiveSessionId,
      activeSessionId: 'session-current',
    });

    await act(async () => {
      await result.current.loadChatSession('session-next');
      await flushPromises();
    });

    expect(setActiveSessionId).toHaveBeenLastCalledWith('session-next', { history: 'push' });

    unmount();
  });

  it('can restore a session in history replay mode without pushing another history entry', async () => {
    mockGetSession.mockResolvedValueOnce(createSession('session-back', 'Back Session'));

    const setActiveSessionId = vi.fn();

    const { result, unmount } = renderSessionLoader({
      setActiveSessionId,
      activeSessionId: 'session-current',
    });

    await act(async () => {
      await result.current.loadChatSession('session-back', { history: 'none' });
      await flushPromises();
    });

    expect(setActiveSessionId).toHaveBeenLastCalledWith('session-back', { history: 'none' });

    unmount();
  });

  it('retains outgoing active session messages in memory before switching sessions', async () => {
    const nextRequest = createDeferred<SavedChatSession | null>();
    mockGetSession.mockImplementationOnce(() => nextRequest.promise);

    const setSavedSessions = vi.fn();
    const activeChat = createSession('session-active', 'Active Session');

    const { result, unmount } = renderSessionLoader({
      setSavedSessions,
      activeChat,
      activeSessionId: 'session-active',
      savedSessions: [{ ...activeChat, messages: [] }],
    });

    act(() => {
      void result.current.loadChatSession('session-next');
    });

    await act(async () => {
      nextRequest.resolve(createSession('session-next', 'Next Session'));
      await flushPromises();
    });

    const retainUpdater = setSavedSessions.mock.calls[0]?.[0];
    expect(typeof retainUpdater).toBe('function');

    const retainedSessions = retainUpdater([{ ...activeChat, messages: [] }]);
    expect(retainedSessions[0].messages).toEqual(activeChat.messages);

    unmount();
  });

  it('evicts LRU session messages when exceeding default retention capacity while retaining outgoing session', async () => {
    const nextRequest = createDeferred<SavedChatSession | null>();
    mockGetSession.mockImplementationOnce(() => nextRequest.promise);

    const setSavedSessions = vi.fn();
    const activeChat = createSession('session-active', 'Active Session');
    const olderChat1 = createSession('session-1', 'Session 1');
    const olderChat2 = createSession('session-2', 'Session 2');
    const olderChat3 = createSession('session-3', 'Session 3');

    const { result, unmount } = renderSessionLoader({
      setSavedSessions,
      activeChat,
      activeSessionId: 'session-active',
      savedSessions: [{ ...activeChat, messages: [] }, olderChat1, olderChat2, olderChat3],
    });

    act(() => {
      void result.current.loadChatSession('session-next');
    });

    await act(async () => {
      nextRequest.resolve(createSession('session-next', 'Next Session'));
      await flushPromises();
    });

    const retainUpdater = setSavedSessions.mock.calls[0]?.[0];
    expect(typeof retainUpdater).toBe('function');

    const initialSaved = [{ ...activeChat, messages: [] }, olderChat1, olderChat2, olderChat3];
    const retainedSessions = retainUpdater(initialSaved);

    const activeResult = retainedSessions.find((s: SavedChatSession) => s.id === 'session-active');
    expect(activeResult?.messages).toEqual(activeChat.messages);

    const sessionsWithMessages = retainedSessions.filter((s: SavedChatSession) => s.messages && s.messages.length > 0);
    expect(sessionsWithMessages.length).toBeLessThanOrEqual(3);

    unmount();
  });

  it('does not overwrite newer in-memory session settings when initial metadata resolves late', async () => {
    const metadataDeferred = createDeferred<SavedChatSession[]>();
    const groupsDeferred = createDeferred<ChatGroup[]>();

    vi.mocked(dbService.getAllSessionMetadata).mockReturnValueOnce(metadataDeferred.promise);
    vi.mocked(dbService.getAllGroups).mockReturnValueOnce(groupsDeferred.promise);
    mockGetSession.mockResolvedValue(null);

    const setSavedSessions = vi.fn();
    const setSavedGroups = vi.fn();

    const staleSession = createSession('session-1', 'Stale Session');
    staleSession.messages = [];
    staleSession.settings.systemInstruction = '[Live Artifacts Protocol - zh]\nstale';

    const freshSession = createSession('session-1', 'Fresh Session');
    freshSession.messages = [];
    freshSession.settings.systemInstruction = '';

    const { result, unmount } = renderSessionLoader({
      setSavedSessions,
      setSavedGroups,
      activeSessionId: 'session-1',
      savedSessions: [freshSession],
    });

    await act(async () => {
      void result.current.loadInitialData();
      metadataDeferred.resolve([staleSession]);
      groupsDeferred.resolve([]);
      await flushPromises();
    });

    const updater = setSavedSessions.mock.calls[0]?.[0];
    expect(typeof updater).toBe('function');

    const mergedSessions = updater([freshSession]);
    expect(mergedSessions).toHaveLength(1);
    expect(mergedSessions[0].settings.systemInstruction).toBe('');

    unmount();
  });

  it('clears stale file errors when starting a fresh chat', () => {
    const setAppFileError = vi.fn();

    const { result, unmount } = renderSessionLoader({
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-current',
      setAppFileError,
    });

    act(() => {
      result.current.startNewChat();
    });

    expect(setAppFileError).toHaveBeenCalledWith(null);
    unmount();
  });

  it('uses the default model and preserves tool settings when reusing an empty chat', () => {
    const updateAndPersistSessions = vi.fn();
    const emptyActiveSession = {
      ...createSession('session-empty', 'Empty Session'),
      messages: [],
      timestamp: 2,
      settings: {
        ...createSession('session-empty', 'Empty Session').settings,
        modelId: 'stale-model',
        lockedApiKey: 'old-key',
        isGoogleSearchEnabled: true,
      },
    };

    const { result, unmount } = renderSessionLoader({
      appSettings: {
        modelId: 'global-model',
        isGoogleSearchEnabled: false,
        lockedApiKey: null,
      },
      updateAndPersistSessions,
      activeChat: emptyActiveSession,
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-empty',
      savedSessions: [emptyActiveSession],
    });

    act(() => {
      result.current.startNewChat();
    });

    expect(updateAndPersistSessions).toHaveBeenCalledTimes(1);
    const updater = updateAndPersistSessions.mock.calls[0][0];
    const updatedSessions = updater([emptyActiveSession]);
    expect(updatedSessions[0].settings.modelId).toBe('global-model');
    expect(updatedSessions[0].settings.lockedApiKey).toBeNull();
    expect(updatedSessions[0].settings.isGoogleSearchEnabled).toBe(true);

    unmount();
  });

  it('keeps the source model when a caller explicitly supplies a chat template', () => {
    const updateAndPersistSessions = vi.fn();
    const emptyActiveSession = {
      ...createSession('session-empty', 'Empty Session'),
      messages: [],
      timestamp: 2,
      settings: {
        ...createSession('session-empty', 'Empty Session').settings,
        modelId: 'gemini-3.8-live',
        lockedApiKey: null,
        isGoogleSearchEnabled: false,
      },
    };

    const { result, unmount } = renderSessionLoader({
      appSettings: {
        modelId: 'gemini-3-flash-preview',
        isGoogleSearchEnabled: false,
        lockedApiKey: null,
      },
      updateAndPersistSessions,
      activeChat: emptyActiveSession,
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-empty',
      savedSessions: [emptyActiveSession],
    });

    act(() => {
      result.current.startNewChat(emptyActiveSession);
    });

    const updater = updateAndPersistSessions.mock.calls[0][0];
    const updatedSessions = updater([emptyActiveSession]);
    expect(updatedSessions[0].settings.modelId).toBe('gemini-3.8-live');

    unmount();
  });

  it('uses the default model and takes tool settings from the current chat', () => {
    const pinnedSession = createSession('session-pinned', 'Pinned Session');
    pinnedSession.timestamp = 1;
    pinnedSession.isPinned = true;
    pinnedSession.settings.modelId = 'pinned-model';

    const recentSession = createSession('session-recent', 'Recent Session');
    recentSession.timestamp = 3;
    recentSession.isPinned = false;
    recentSession.settings.modelId = 'recent-model';

    const currentSession = createSession('session-current', 'Current Session');
    currentSession.timestamp = 2;
    currentSession.settings.modelId = 'current-model';
    currentSession.settings.isGoogleSearchEnabled = true;

    const { result, unmount } = renderSessionLoader({
      appSettings: { modelId: 'global-model' },
      activeChat: currentSession,
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-current',
      savedSessions: [pinnedSession, recentSession, currentSession],
    });

    act(() => {
      result.current.startNewChat();
    });

    expect(mockCreateNewSession.mock.calls[0][0]).toMatchObject({
      modelId: 'global-model',
      isGoogleSearchEnabled: true,
    });

    unmount();
  });

  it('preserves third-party routing from an explicit template', () => {
    const currentSession = createSession('session-current', 'Current Session');
    currentSession.settings = {
      ...currentSession.settings,
      modelId: 'kimi-k3-turbo',
      providerId: 'kimi',
    };

    const { result, unmount } = renderSessionLoader({
      appSettings: { providerId: 'kimi' },
      activeChat: currentSession,
      activeSessionId: 'session-current',
      savedSessions: [currentSession],
    });

    act(() => {
      result.current.startNewChat(currentSession);
    });

    expect(mockCreateNewSession.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        modelId: 'kimi-k3-turbo',
        providerId: 'kimi',
      }),
    );

    unmount();
  });

  it('creates a new session in the target group and activates it', () => {
    const setActiveSessionId = vi.fn();
    const updateAndPersistSessions = vi.fn();
    const currentSession = createSession('session-current', 'Current Session');
    currentSession.settings.modelId = 'current-model';
    mockCreateNewSession.mockReturnValueOnce({
      id: 'new-group-session',
      title: 'New Session',
      timestamp: Date.now(),
      messages: [],
      settings: { modelId: 'gemini-2.5-flash' },
      groupId: 'group-1',
    });

    const { result, unmount } = renderSessionLoader({
      appSettings: { modelId: 'global-model' },
      updateAndPersistSessions,
      setActiveSessionId,
      activeChat: currentSession,
      activeSessionId: 'session-current',
      savedSessions: [currentSession],
    });

    act(() => {
      result.current.startNewChat(undefined, { groupId: 'group-1' });
    });

    expect(mockCreateNewSession).toHaveBeenCalledWith(
      expect.objectContaining({ modelId: 'global-model' }),
      [],
      'New Chat',
      'group-1',
      'default',
    );
    expect(updateAndPersistSessions).toHaveBeenCalledTimes(1);
    const updater = updateAndPersistSessions.mock.calls[0][0];
    const updatedSessions = updater([currentSession]);
    expect(updatedSessions).toHaveLength(2);
    expect(updatedSessions[0].groupId).toBe('group-1');
    expect(setActiveSessionId).toHaveBeenLastCalledWith('new-group-session', { syncRoute: false });

    unmount();
  });

  it('reuses the current empty chat when it is already in the target group', () => {
    const updateAndPersistSessions = vi.fn();
    const emptyActiveSession = {
      ...createSession('session-empty', 'Empty Session'),
      messages: [],
      groupId: 'group-1',
    };

    const { result, unmount } = renderSessionLoader({
      appSettings: { modelId: 'global-model' },
      updateAndPersistSessions,
      activeChat: emptyActiveSession,
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-empty',
      savedSessions: [emptyActiveSession],
    });

    act(() => {
      result.current.startNewChat(undefined, { groupId: 'group-1' });
    });

    expect(mockCreateNewSession).not.toHaveBeenCalled();
    expect(updateAndPersistSessions).toHaveBeenCalledTimes(1);
    const updater = updateAndPersistSessions.mock.calls[0][0];
    const updatedSessions = updater([emptyActiveSession]);
    expect(updatedSessions).toHaveLength(1);
    expect(updatedSessions[0].id).toBe('session-empty');
    expect(updatedSessions[0].groupId).toBe('group-1');

    unmount();
  });

  it('moves the current empty chat into the target group instead of creating a duplicate', () => {
    const updateAndPersistSessions = vi.fn();
    const emptyActiveSession = {
      ...createSession('session-empty', 'Empty Session'),
      messages: [],
      groupId: null,
    };

    const { result, unmount } = renderSessionLoader({
      appSettings: { modelId: 'global-model' },
      updateAndPersistSessions,
      activeChat: emptyActiveSession,
      userScrolledUpRef: { current: true },
      activeSessionId: 'session-empty',
      savedSessions: [emptyActiveSession],
    });

    act(() => {
      result.current.startNewChat(undefined, { groupId: 'group-9' });
    });

    expect(mockCreateNewSession).not.toHaveBeenCalled();
    expect(updateAndPersistSessions).toHaveBeenCalledTimes(1);
    const updater = updateAndPersistSessions.mock.calls[0][0];
    const updatedSessions = updater([emptyActiveSession]);
    expect(updatedSessions).toHaveLength(1);
    expect(updatedSessions[0].id).toBe('session-empty');
    expect(updatedSessions[0].groupId).toBe('group-9');

    unmount();
  });

  it('persists outgoing session draft files when switching sessions', async () => {
    const draftFiles = [{ id: 'f-1', name: 'img.png', type: 'image/png', size: 100 }];
    const sessionNext = createSession('session-next', 'Next Session');
    mockGetSession.mockResolvedValue(sessionNext);

    const { result, unmount } = renderSessionLoader({
      activeSessionId: 'session-out',
      selectedFiles: draftFiles as never,
    });

    await act(async () => {
      await result.current.loadChatSession('session-next');
    });

    expect(mockSaveDraftFiles).toHaveBeenCalledWith('session-out', draftFiles);
    unmount();
  });

  it('keeps a legacy text draft when starting a new chat from a session with no messages', () => {
    const activeChat = { ...createSession('legacy-draft', 'New Chat'), messages: [] };
    const setActiveSessionId = vi.fn();
    const setCommandedInput = vi.fn();
    localStorage.setItem('chatDraft_legacy-draft', 'Unsent notes');
    const { result, unmount } = renderSessionLoader({
      activeChat,
      activeSessionId: activeChat.id,
      setActiveSessionId,
      setCommandedInput,
    });

    act(() => result.current.startNewChat());

    expect(setActiveSessionId).toHaveBeenLastCalledWith('new-session', { syncRoute: false });
    expect(setCommandedInput).not.toHaveBeenCalled();
    expect(useChatDraftStore.getState().drafts[activeChat.id]?.inputText).toBe('Unsent notes');
    unmount();
  });

  it('keeps attachments from a draft with no text when starting a new chat', () => {
    const activeChat = { ...createSession('file-draft', 'New Chat'), messages: [] };
    const selectedFiles = [{ id: 'notice', name: 'notice.txt', type: 'text/plain', size: 100 }];
    const setActiveSessionId = vi.fn();
    const { result, unmount } = renderSessionLoader({
      activeChat,
      activeSessionId: activeChat.id,
      selectedFiles: selectedFiles as never,
      setActiveSessionId,
    });

    act(() => result.current.startNewChat());

    expect(setActiveSessionId).toHaveBeenLastCalledWith('new-session', { syncRoute: false });
    expect(mockSaveDraftFiles).toHaveBeenCalledWith(activeChat.id, selectedFiles);
    expect(mockDeleteDraftFiles).not.toHaveBeenCalledWith(activeChat.id);
    unmount();
  });

  it('keeps the previous URL until a new chat has been written to IndexedDB', async () => {
    const persistence = createDeferred<void>();
    const { setActiveSessionId, activeSessionId } = useChatStore.getState();
    const previousUrl = window.location.href;
    const previousHistoryState = window.history.state;
    const storedId = sessionStorage.getItem(ACTIVE_CHAT_SESSION_ID_KEY);
    const activeChat = createSession('persisted-chat', 'Persisted chat');
    setActiveSessionId(activeChat.id, { history: 'replace' });
    const { result, unmount } = renderSessionLoader({
      activeChat,
      activeSessionId: activeChat.id,
      setActiveSessionId,
      updateAndPersistSessions: () => persistence.promise,
    });

    try {
      act(() => result.current.startNewChat());
      expect(useChatStore.getState().activeSessionId).toBe('new-session');
      expect(window.location.pathname).toBe('/chat/persisted-chat');
      expect(sessionStorage.getItem(ACTIVE_CHAT_SESSION_ID_KEY)).toBe(activeChat.id);

      await act(async () => {
        persistence.resolve(undefined);
        await flushPromises();
      });
      expect(window.location.pathname).toBe('/chat/new-session');
      expect(sessionStorage.getItem(ACTIVE_CHAT_SESSION_ID_KEY)).toBe('new-session');
    } finally {
      unmount();
      useChatStore.setState({ activeSessionId });
      window.history.replaceState(previousHistoryState, '', previousUrl);
      if (storedId === null) sessionStorage.removeItem(ACTIVE_CHAT_SESSION_ID_KEY);
      else sessionStorage.setItem(ACTIVE_CHAT_SESSION_ID_KEY, storedId);
    }
  });

  it('clears attachments at the switch when the destination has no draft', async () => {
    const sessionToLoad = createSession('session-without-draft', 'Chat without a draft');
    mockGetSession.mockResolvedValueOnce(sessionToLoad);
    mockGetDraftFiles.mockResolvedValueOnce([]);
    const setSelectedFiles = vi.fn();
    const { result, unmount } = renderSessionLoader({ setSelectedFiles });

    await act(async () => {
      await result.current.loadChatSession(sessionToLoad.id);
    });

    expect(mockGetDraftFiles).toHaveBeenCalledExactlyOnceWith(sessionToLoad.id);
    expect(setSelectedFiles).toHaveBeenCalledExactlyOnceWith([]);
    unmount();
  });

  it('keeps the current conversation if an explicitly selected chat cannot be opened', async () => {
    mockGetSession.mockRejectedValueOnce(new Error('Database read failed'));
    const setActiveSessionId = vi.fn();
    const setActiveMessages = vi.fn();
    const { result, unmount } = renderSessionLoader({ setActiveSessionId, setActiveMessages });

    await act(async () => {
      await result.current.loadChatSession('unreadable-session', { openChatView: true });
    });

    expect(setActiveSessionId).not.toHaveBeenCalled();
    expect(setActiveMessages).not.toHaveBeenCalled();
    expect(mockCreateNewSession).not.toHaveBeenCalled();
    unmount();
  });

  it('restores draft files from IndexedDB when loading a session without memory draft', async () => {
    const draftFiles = [{ id: 'f-persisted', name: 'doc.pdf', type: 'application/pdf', size: 200 }];
    const sessionToLoad = createSession('session-persisted', 'Persisted Session');
    mockGetSession.mockResolvedValue(sessionToLoad);
    mockGetDraftFiles.mockResolvedValue(draftFiles);

    const setSelectedFiles = vi.fn();

    const { result, unmount } = renderSessionLoader({
      setSelectedFiles,
      fileDraftsRef: { current: {} },
    });

    await act(async () => {
      await result.current.loadChatSession('session-persisted');
    });

    expect(setSelectedFiles).toHaveBeenCalledWith(draftFiles);
    unmount();
  });
});
