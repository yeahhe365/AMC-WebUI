import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage, SavedChatSession } from '@/types';
import { createChatMessage, createChatSettings, createUploadedFile } from '@/test/data/factories';

import { useMessageActions } from './useMessageActions';
import { finishActiveGenerationJob, startActiveGenerationJob } from '@/features/message-sender/activeGenerationJobs';
import { useChatStore } from '@/stores/chatStore';
import { createDeferred, renderHook } from '@/test/render/renderer';

type MessageActionsOptions = Parameters<typeof useMessageActions>[0];

/**
 * Mirrors the production wiring in useChat.ts: every dependency the hook used
 * to receive as a closure now comes straight from the chat store, because
 * handleStopGenerating/handleCancelEdit delegate to the store actions.
 */
const createStoreWiredOptions = (overrides: Partial<MessageActionsOptions> = {}): MessageActionsOptions => {
  const store = useChatStore.getState();
  return {
    messages: store.activeMessages,
    isLoading: store.activeSessionId ? store.loadingSessionIds.has(store.activeSessionId) : false,
    activeSessionId: store.activeSessionId,
    editingMessageId: null,
    activeJobs: store._activeJobs,
    setCommandedInput: store.setCommandedInput,
    setSelectedFiles: store.setSelectedFiles,
    setEditingMessageId: store.setEditingMessageId,
    setEditMode: store.setEditMode,
    setAppFileError: store.setAppFileError,
    updateAndPersistSessions: store.updateAndPersistSessions,
    setActiveSessionId: store.setActiveSessionId,
    userScrolledUpRef: { current: false },
    handleSendMessage: vi.fn(),
    setSessionLoading: store.setSessionLoading,
    ...overrides,
  };
};

describe('useMessageActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const storeState = useChatStore.getState();
    storeState._activeJobs.current.clear();
    useChatStore.setState({
      savedSessions: [],
      savedGroups: [],
      activeSessionId: null,
      activeMessages: [],
      editingMessageId: null,
      editMode: 'resend',
      commandedInput: null,
      loadingSessionIds: new Set(),
      generatingTitleSessionIds: new Set(),
      selectedFiles: [],
      appFileError: null,
      completedSessions: {},
    });
  });

  it('does not abort unrelated active jobs when the current session has no loading message', () => {
    const otherAbort = vi.fn();
    const activeJobs = useChatStore.getState()._activeJobs;
    startActiveGenerationJob(activeJobs, 'session-other', 'job-other', {
      abort: otherAbort,
    } as unknown as AbortController);
    useChatStore.setState({ activeSessionId: 'session-current', loadingSessionIds: new Set(['session-current']) });

    const { result, unmount } = renderHook(() => useMessageActions(createStoreWiredOptions()));

    let stopResult: 'stopped' | 'no_local_job' | 'not_loading' = 'not_loading';
    act(() => {
      stopResult = result.current.handleStopGenerating();
    });

    // The only local job belongs to another session: request a cross-tab abort
    // instead of touching anything local, and leave the unrelated job alone.
    expect(stopResult).toBe('no_local_job');
    expect(otherAbort).not.toHaveBeenCalled();
    expect(activeJobs.current.has('job-other')).toBe(true);
    // Loading stays flagged for the owner tab to clean up.
    expect(useChatStore.getState().loadingSessionIds.has('session-current')).toBe(true);
    unmount();
  });

  it('blocks retry when loading is owned by another tab (no local job)', async () => {
    const handleSendMessage = vi.fn();
    const setAppFileError = vi.fn();
    const messages: ChatMessage[] = [
      {
        id: 'user-1',
        role: 'user',
        content: 'retry this',
        timestamp: new Date('2026-05-01T00:00:00.000Z'),
      },
      {
        id: 'model-1',
        role: 'model',
        content: 'partial',
        isLoading: true,
        timestamp: new Date('2026-05-01T00:00:01.000Z'),
      },
    ];
    useChatStore.setState({
      activeSessionId: 'session-current',
      loadingSessionIds: new Set(['session-current']),
      activeMessages: messages,
    });

    const { result, unmount } = renderHook(() =>
      useMessageActions(createStoreWiredOptions({ handleSendMessage, setAppFileError })),
    );

    await act(async () => {
      await result.current.handleRetryMessage('model-1');
    });

    expect(handleSendMessage).not.toHaveBeenCalled();
    expect(setAppFileError).toHaveBeenCalledWith(expect.stringContaining('another tab'));
    unmount();
  });

  it('keeps the input in stop mode while retry hands off from the aborted generation to the replacement', async () => {
    const activeJobs = useChatStore.getState()._activeJobs;
    const setSessionLoading = useChatStore.getState().setSessionLoading;
    const oldAbortController = new AbortController();
    const sendDeferred = createDeferred<void>();
    const messages: ChatMessage[] = [
      {
        id: 'user-1',
        role: 'user',
        content: 'retry this',
        timestamp: new Date('2026-05-01T00:00:00.000Z'),
      },
      {
        id: 'model-1',
        role: 'model',
        content: 'partial',
        isLoading: true,
        timestamp: new Date('2026-05-01T00:00:01.000Z'),
      },
    ];
    useChatStore.setState({
      activeSessionId: 'session-current',
      loadingSessionIds: new Set(['session-current']),
      activeMessages: messages,
    });
    startActiveGenerationJob(activeJobs, 'session-current', 'model-1', oldAbortController);

    const handleSendMessage = vi.fn(() => {
      finishActiveGenerationJob({
        activeJobs,
        setSessionLoading,
        sessionId: 'session-current',
        generationId: 'model-1',
      });
      return sendDeferred.promise;
    });

    const { result, unmount } = renderHook(() => useMessageActions(createStoreWiredOptions({ handleSendMessage })));

    let retryPromise!: Promise<void>;
    await act(async () => {
      retryPromise = result.current.handleRetryMessage('model-1');
      await Promise.resolve();
    });

    expect(handleSendMessage).toHaveBeenCalledWith({
      text: 'retry this',
      files: [],
      editingId: 'user-1',
      retryModelMessageId: 'model-1',
    });
    expect(oldAbortController.signal.aborted).toBe(true);
    // The handoff holds the session-level loading flag through the swap.
    expect(useChatStore.getState().loadingSessionIds.has('session-current')).toBe(true);

    const replacementController = new AbortController();
    startActiveGenerationJob(activeJobs, 'session-current', 'model-2', replacementController);

    await act(async () => {
      sendDeferred.resolve();
      await retryPromise;
    });

    // The replacement job keeps the loading flag up.
    expect(useChatStore.getState().loadingSessionIds.has('session-current')).toBe(true);

    act(() => {
      finishActiveGenerationJob({
        activeJobs,
        setSessionLoading,
        sessionId: 'session-current',
        generationId: 'model-2',
      });
    });

    expect(useChatStore.getState().loadingSessionIds.has('session-current')).toBe(false);
    unmount();
  });

  it('forks the active session through the selected message and switches to the new session', () => {
    const messages: ChatMessage[] = [
      {
        id: 'user-1',
        role: 'user',
        content: 'first prompt',
        timestamp: new Date('2026-04-29T00:00:00.000Z'),
      },
      {
        id: 'model-1',
        role: 'model',
        content: 'first answer',
        timestamp: new Date('2026-04-29T00:00:01.000Z'),
      },
      {
        id: 'user-2',
        role: 'user',
        content: 'second prompt',
        timestamp: new Date('2026-04-29T00:00:02.000Z'),
      },
      {
        id: 'model-2',
        role: 'model',
        content: 'second answer',
        timestamp: new Date('2026-04-29T00:00:03.000Z'),
      },
    ];
    let sessions: SavedChatSession[] = [
      {
        id: 'session-current',
        title: 'Original chat',
        timestamp: 1,
        messages,
        settings: createChatSettings(),
      },
    ];
    const updateAndPersistSessions = vi.fn((updater: (prev: SavedChatSession[]) => SavedChatSession[]) => {
      sessions = updater(sessions);
    });
    const setActiveSessionId = vi.fn();

    const { result, unmount } = renderHook(() =>
      useMessageActions({
        messages,
        isLoading: false,
        activeSessionId: 'session-current',
        editingMessageId: null,
        activeJobs: { current: new Map() },
        setCommandedInput: vi.fn(),
        setSelectedFiles: vi.fn(),
        setEditingMessageId: vi.fn(),
        setEditMode: vi.fn(),
        setAppFileError: vi.fn(),
        updateAndPersistSessions,
        setActiveSessionId,
        userScrolledUpRef: { current: false },
        handleSendMessage: vi.fn(),
        setSessionLoading: vi.fn(),
      }),
    );

    act(() => {
      result.current.handleForkMessage('model-1');
    });

    expect(sessions).toHaveLength(2);
    // 新契约：fork 出来的会话紧随源会话，而不是插到列表最前。
    expect(sessions[0].id).toBe('session-current');
    const forked = sessions[1];
    expect(forked.id).not.toBe('session-current');
    expect(forked.title).toBe('Original chat (Fork)');
    expect(forked.messages.map((message) => message.content)).toEqual(['first prompt', 'first answer']);
    expect(forked.messages.map((message) => message.id)).not.toEqual(['user-1', 'model-1']);
    expect(setActiveSessionId).toHaveBeenCalledWith(forked.id, { history: 'push' });

    unmount();
  });

  it('preserves internal tool messages before the selected visible message when forking', () => {
    const messages: ChatMessage[] = [
      {
        id: 'user-1',
        role: 'user',
        content: 'plot sales',
        timestamp: new Date('2026-04-29T00:00:00.000Z'),
      },
      {
        id: 'tool-model-1',
        role: 'model',
        content: '',
        isInternalToolMessage: true,
        toolParentMessageId: 'model-1',
        apiParts: [{ functionCall: { id: 'call-1', name: 'run_local_python', args: { code: 'print(42)' } } }],
        timestamp: new Date('2026-04-29T00:00:01.000Z'),
      },
      {
        id: 'tool-user-1',
        role: 'user',
        content: '',
        isInternalToolMessage: true,
        toolParentMessageId: 'model-1',
        apiParts: [
          {
            functionResponse: {
              id: 'call-1',
              name: 'run_local_python',
              response: { result: { output: '42' } },
            },
          },
        ],
        timestamp: new Date('2026-04-29T00:00:02.000Z'),
      },
      {
        id: 'model-1',
        role: 'model',
        content: 'Here is the chart.',
        timestamp: new Date('2026-04-29T00:00:03.000Z'),
      },
      {
        id: 'user-2',
        role: 'user',
        content: 'next question',
        timestamp: new Date('2026-04-29T00:00:04.000Z'),
      },
    ];
    let sessions: SavedChatSession[] = [
      {
        id: 'session-current',
        title: 'Tool chat',
        timestamp: 1,
        messages,
        settings: createChatSettings(),
      },
    ];
    const updateAndPersistSessions = vi.fn((updater: (prev: SavedChatSession[]) => SavedChatSession[]) => {
      sessions = updater(sessions);
    });

    const { result, unmount } = renderHook(() =>
      useMessageActions({
        messages,
        isLoading: false,
        activeSessionId: 'session-current',
        editingMessageId: null,
        activeJobs: { current: new Map() },
        setCommandedInput: vi.fn(),
        setSelectedFiles: vi.fn(),
        setEditingMessageId: vi.fn(),
        setEditMode: vi.fn(),
        setAppFileError: vi.fn(),
        updateAndPersistSessions,
        setActiveSessionId: vi.fn(),
        userScrolledUpRef: { current: false },
        handleSendMessage: vi.fn(),
        setSessionLoading: vi.fn(),
      }),
    );

    act(() => {
      result.current.handleForkMessage('model-1');
    });

    const forkedMessages = sessions[1].messages;
    expect(forkedMessages).toHaveLength(4);
    expect(forkedMessages.map((message) => message.content)).toEqual(['plot sales', '', '', 'Here is the chart.']);
    expect(forkedMessages.map((message) => message.isInternalToolMessage ?? false)).toEqual([false, true, true, false]);
    expect(forkedMessages[1].toolParentMessageId).toBe(forkedMessages[3].id);
    expect(forkedMessages[2].toolParentMessageId).toBe(forkedMessages[3].id);

    unmount();
  });

  it('retries a text-only error with an explicit empty file list and keeps draft files selected', async () => {
    const handleSendMessage = vi.fn();
    const draftFiles = [createUploadedFile()];
    const prompt = createChatMessage({ content: 'Text only' });
    const error = createChatMessage({ id: 'error', role: 'error', content: 'Key missing' });
    useChatStore.setState({
      activeSessionId: 'session-current',
      activeMessages: [prompt, error],
      selectedFiles: draftFiles,
    });
    const { result, unmount } = renderHook(() => useMessageActions(createStoreWiredOptions({ handleSendMessage })));

    await act(async () => {
      await result.current.handleRetryMessage(error.id);
    });

    expect(handleSendMessage).toHaveBeenCalledWith({
      text: prompt.content,
      files: [],
      editingId: prompt.id,
      retryModelMessageId: error.id,
    });
    expect(useChatStore.getState().selectedFiles).toBe(draftFiles);
    unmount();
  });

  it('searches backwards to find the nearest preceding user message on retry', async () => {
    const handleSendMessage = vi.fn();
    const messages: ChatMessage[] = [
      {
        id: 'user-original',
        role: 'user',
        content: 'prompt with error',
        files: [
          {
            id: 'f1',
            name: 'test.pdf',
            type: 'application/pdf',
            uploadState: 'failed',
            error: 'Upload failed',
            size: 10,
          },
        ],
        timestamp: new Date('2026-05-01T00:00:00.000Z'),
      },
      {
        id: 'error-prev',
        role: 'error',
        content: '[403 error: file not found]',
        timestamp: new Date('2026-05-01T00:00:01.000Z'),
      },
      {
        id: 'error-target',
        role: 'error',
        content: '[403 error: file permission denied]',
        timestamp: new Date('2026-05-01T00:00:02.000Z'),
      },
    ];

    useChatStore.setState({
      activeSessionId: 'session-current',
      activeMessages: messages,
    });

    const { result, unmount } = renderHook(() => useMessageActions(createStoreWiredOptions({ handleSendMessage })));

    await act(async () => {
      await result.current.handleRetryMessage('error-target');
    });

    expect(handleSendMessage).toHaveBeenCalledWith({
      text: 'prompt with error',
      files: [
        expect.objectContaining({
          id: 'f1',
          name: 'test.pdf',
        }),
      ],
      editingId: 'user-original',
      retryModelMessageId: 'error-target',
    });

    unmount();
  });

  it('rehydrates file from dataUrl, clears error and marks for re-upload on retry', async () => {
    const handleSendMessage = vi.fn();
    const mockBlob = new Blob(['video-bytes'], { type: 'video/mp4' });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => mockBlob,
    } as unknown as Response);

    try {
      const messages: ChatMessage[] = [
        {
          id: 'user-turn',
          role: 'user',
          content: 'analyze this video',
          files: [
            {
              id: 'file-video-1',
              name: 'video.mp4',
              type: 'video/mp4',
              rawFile: undefined,
              dataUrl: 'blob:http://localhost:8082/sample-video',
              uploadState: 'failed',
              error: '403 Forbidden: file fa786fe25ed31df578c059085db86bf4218a6561 permission denied',
              fileApiKeyFingerprint: 'invalidated',
              size: 5000,
            },
          ],
          timestamp: new Date('2026-05-01T00:00:00.000Z'),
        },
        {
          id: 'error-msg',
          role: 'error',
          content: '[403 Forbidden]',
          timestamp: new Date('2026-05-01T00:00:01.000Z'),
        },
      ];

      useChatStore.setState({
        activeSessionId: 'session-video',
        activeMessages: messages,
      });

      const { result, unmount } = renderHook(() => useMessageActions(createStoreWiredOptions({ handleSendMessage })));

      await act(async () => {
        await result.current.handleRetryMessage('error-msg');
      });

      expect(handleSendMessage).toHaveBeenCalledWith({
        text: 'analyze this video',
        files: [
          expect.objectContaining({
            id: 'file-video-1',
            name: 'video.mp4',
            rawFile: expect.any(File),
            error: undefined,
            uploadState: 'active',
            fileApiKeyFingerprint: 'invalidated',
          }),
        ],
        editingId: 'user-turn',
        retryModelMessageId: 'error-msg',
      });

      unmount();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('strips live artifacts user directive from message content when editing', () => {
    const setCommandedInput = vi.fn();
    const setEditingMessageId = vi.fn();
    const setEditMode = vi.fn();
    const rawContentWithDirective = `${'请使用 LiveUI，将提供的信息整理成结构化、响应式的 HTML 作品。请保留所有重要信息：'}\n\n请帮我分析2026年Q1的财报数据`;

    const messages: ChatMessage[] = [
      {
        id: 'user-edit-target',
        role: 'user',
        content: rawContentWithDirective,
        timestamp: new Date('2026-05-01T00:00:00.000Z'),
      },
    ];

    const { result, unmount } = renderHook(() =>
      useMessageActions(
        createStoreWiredOptions({
          messages,
          setCommandedInput,
          setEditingMessageId,
          setEditMode,
        }),
      ),
    );

    act(() => {
      result.current.handleEditMessage('user-edit-target', 'update');
    });

    expect(setCommandedInput).toHaveBeenCalledWith({
      text: '请帮我分析2026年Q1的财报数据',
      id: expect.any(Number),
    });
    expect(setEditingMessageId).toHaveBeenCalledWith('user-edit-target');
    expect(setEditMode).toHaveBeenCalledWith('update');

    unmount();
  });

  it('switches message variants through handleSwitchMessageVariant', () => {
    let sessions: SavedChatSession[] = [
      {
        id: 'session-1',
        title: 'Chat',
        timestamp: 1,
        settings: {} as any,
        messages: [
          {
            id: 'model-1',
            role: 'model',
            content: 'Active v2',
            timestamp: new Date('2026-05-02T01:00:00.000Z'),
            variants: [
              { id: 'model-1', role: 'model', content: 'Original v1', timestamp: new Date('2026-05-02T00:59:00.000Z') },
              {
                id: 'model-1-v2',
                role: 'model',
                content: 'Active v2',
                timestamp: new Date('2026-05-02T01:00:00.000Z'),
              },
            ],
            currentVariantIndex: 1,
          },
        ],
      },
    ];

    const updateAndPersistSessions = vi.fn((updater: (prev: SavedChatSession[]) => SavedChatSession[]) => {
      sessions = updater(sessions);
    });

    const { result, unmount } = renderHook(() =>
      useMessageActions(
        createStoreWiredOptions({
          activeSessionId: 'session-1',
          updateAndPersistSessions,
        }),
      ),
    );

    act(() => {
      result.current.handleSwitchMessageVariant('model-1', 0);
    });

    expect(updateAndPersistSessions).toHaveBeenCalled();
    expect(sessions[0].messages[0].content).toBe('Original v1');
    expect(sessions[0].messages[0].currentVariantIndex).toBe(0);

    unmount();
  });
});
