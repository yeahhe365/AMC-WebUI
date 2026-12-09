import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS, DEFAULT_CHAT_SETTINGS } from '@/constants/settingsDefaults';
import { useMcpRuntimeStore } from '@/stores/mcp/mcpRuntimeStore';
import type { ContentPart } from '@/types';
import { performStandardChatApiCall } from './standardChatApiCall';

const mocks = vi.hoisted(() => ({
  resolveChatApiRoute: vi.fn(),
  isGeminiProxyRelativePath: vi.fn(),
  createChatHistoryForApi: vi.fn(),
  buildGenerationConfig: vi.fn(),
  appendFunctionDeclarationsToTools: vi.fn(),
  generateContentTurnApi: vi.fn(),
  sendStatelessMessageNonStreamApi: vi.fn(),
  sendStatelessMessageStreamApi: vi.fn(),
  generateOpenAICompatibleTurnApi: vi.fn(),
  sendOpenAICompatibleMessageNonStream: vi.fn(),
  sendOpenAICompatibleMessageStream: vi.fn(),
  sendOpenAIResponsesNonStream: vi.fn(),
  sendOpenAIResponsesStream: vi.fn(),
  generateAnthropicTurnApi: vi.fn(),
  sendAnthropicMessageNonStream: vi.fn(),
  sendAnthropicMessageStream: vi.fn(),
  createMcpClientFunctions: vi.fn(),
  createStandardClientFunctions: vi.fn(),
  runStandardToolLoop: vi.fn(),
  recordPendingStreamJob: vi.fn(),
  advancePendingStreamJobSeq: vi.fn(),
  clearPendingStreamJob: vi.fn(),
  ensureHistoryFilesApiReferences: vi.fn(),
  getGeminiKeyForRequest: vi.fn(),
  useChatStoreGetState: vi.fn(),
}));

vi.mock('@/stores/chatStore', () => ({
  useChatStore: {
    getState: mocks.useChatStoreGetState,
  },
}));
vi.mock('./fileApiReference', () => ({
  ensureHistoryFilesApiReferences: mocks.ensureHistoryFilesApiReferences,
}));
vi.mock('@/utils/api/apiKeySelection', () => ({
  getGeminiKeyForRequest: mocks.getGeminiKeyForRequest,
}));
vi.mock('@/utils/chat/chatApiRoute', () => ({
  resolveChatApiRoute: mocks.resolveChatApiRoute,
  isUnavailableThirdPartyRoute: (route: { unavailable?: string }) => route.unavailable !== undefined,
}));
vi.mock('@/services/api/geminiApiBaseUrl', () => ({ isGeminiProxyRelativePath: mocks.isGeminiProxyRelativePath }));
vi.mock('@/utils/chat/builder', () => ({
  createChatHistoryForApi: mocks.createChatHistoryForApi,
  appendTurnToHistory: (history: unknown[], role: string, parts: unknown[]) => [...(history || []), { role, parts }],
}));
vi.mock('@/services/api/generationConfig', () => ({
  buildGenerationConfig: mocks.buildGenerationConfig,
  appendFunctionDeclarationsToTools: mocks.appendFunctionDeclarationsToTools,
}));
vi.mock('@/services/api/chatApi', () => ({
  generateContentTurnApi: mocks.generateContentTurnApi,
  sendStatelessMessageNonStreamApi: mocks.sendStatelessMessageNonStreamApi,
  sendStatelessMessageStreamApi: mocks.sendStatelessMessageStreamApi,
}));
vi.mock('@/services/api/protocols/openai-compatible/openaiCompatibleApi', () => ({
  generateOpenAICompatibleTurnApi: mocks.generateOpenAICompatibleTurnApi,
  sendOpenAICompatibleMessageNonStream: mocks.sendOpenAICompatibleMessageNonStream,
  sendOpenAICompatibleMessageStream: mocks.sendOpenAICompatibleMessageStream,
}));
vi.mock('@/services/api/protocols/openai-responses/openaiResponsesApi', () => ({
  sendOpenAIResponsesNonStream: mocks.sendOpenAIResponsesNonStream,
  sendOpenAIResponsesStream: mocks.sendOpenAIResponsesStream,
}));
vi.mock('@/services/api/protocols/anthropic/anthropicApi', () => ({
  generateAnthropicTurnApi: mocks.generateAnthropicTurnApi,
  sendAnthropicMessageNonStream: mocks.sendAnthropicMessageNonStream,
  sendAnthropicMessageStream: mocks.sendAnthropicMessageStream,
}));
vi.mock('@/features/mcp/mcpClientFunctions', () => ({ createMcpClientFunctions: mocks.createMcpClientFunctions }));
vi.mock('@/features/standard-chat/standardClientFunctions', () => ({
  createStandardClientFunctions: mocks.createStandardClientFunctions,
}));
vi.mock('@/features/standard-chat/standardToolLoop', () => ({ runStandardToolLoop: mocks.runStandardToolLoop }));
vi.mock('@/features/stream-jobs/amcStreamJobs', () => ({
  recordPendingStreamJob: mocks.recordPendingStreamJob,
  advancePendingStreamJobSeq: mocks.advancePendingStreamJobSeq,
  clearPendingStreamJob: mocks.clearPendingStreamJob,
  generateJobSecret: () => 'mock-job-secret',
}));

describe('performStandardChatApiCall', () => {
  let handlers: {
    streamOnError: ReturnType<typeof vi.fn>;
    streamOnComplete: ReturnType<typeof vi.fn>;
    streamOnPart: ReturnType<typeof vi.fn>;
    onThoughtChunk: ReturnType<typeof vi.fn>;
  };

  const baseParams = (overrides: Record<string, unknown> = {}) => ({
    appSettings: DEFAULT_APP_SETTINGS,
    messages: [],
    updateAndPersistSessions: vi.fn(),
    getStreamHandlers: () => handlers,
    aspectRatio: '1:1',
    imageOutputMode: 'IMAGE_TEXT' as const,
    resolveTurn: () => ({
      baseMessagesForApi: [],
      finalRole: 'user' as const,
      finalParts: [{ text: 'hi' }] as ContentPart[],
      shouldSkipApiCall: false,
    }),
    finalSessionId: 'session-1',
    generationId: 'generation-1',
    generationStartTime: new Date(),
    keyToUse: 'test-key',
    activeModelId: 'gemini-2.5-flash',
    promptParts: [],
    effectiveEditingId: null,
    isContinueMode: false,
    isRawMode: false,
    responseFormat: 'markdown',
    sessionToUpdate: { ...DEFAULT_CHAT_SETTINGS },
    newAbortController: new AbortController(),
    textToUse: 'hi',
    enrichedFiles: [],
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    useMcpRuntimeStore.setState({ masterEnabled: false, selectedServerIds: null });
    handlers = {
      streamOnError: vi.fn(),
      streamOnComplete: vi.fn(),
      streamOnPart: vi.fn(),
      onThoughtChunk: vi.fn(),
    };
    mocks.resolveChatApiRoute.mockReturnValue({ provider: null, modelId: '' });
    mocks.createChatHistoryForApi.mockResolvedValue([]);
    mocks.buildGenerationConfig.mockResolvedValue({});
    mocks.appendFunctionDeclarationsToTools.mockImplementation(
      (_modelId: string, config: unknown, declarations: Array<{ name: string }>) =>
        declarations.length > 0 ? { ...(config as object), tools: [{ functionDeclarations: declarations }] } : config,
    );
    mocks.createStandardClientFunctions.mockReturnValue({});
    mocks.createMcpClientFunctions.mockResolvedValue({});
    mocks.isGeminiProxyRelativePath.mockReturnValue(false);
    mocks.ensureHistoryFilesApiReferences.mockResolvedValue({
      ok: true,
      changed: false,
      messages: [],
    });
    mocks.getGeminiKeyForRequest.mockReturnValue({ key: 'test-key' });
    mocks.useChatStoreGetState.mockReturnValue({
      savedSessions: [],
    });
  });

  it('skips every API call when the resolved turn says to skip', async () => {
    await performStandardChatApiCall(
      baseParams({
        resolveTurn: () => ({
          baseMessagesForApi: [],
          finalRole: 'user' as const,
          finalParts: [],
          shouldSkipApiCall: true,
        }),
      }) as never,
    );

    expect(mocks.sendStatelessMessageStreamApi).not.toHaveBeenCalled();
    expect(mocks.sendStatelessMessageNonStreamApi).not.toHaveBeenCalled();
    expect(mocks.sendOpenAICompatibleMessageStream).not.toHaveBeenCalled();
    expect(mocks.sendAnthropicMessageStream).not.toHaveBeenCalled();
  });

  it('routes a streaming third-party turn to the provider stream and tags thought provenance', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        protocol: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
        templateId: 'anthropic',
        extraHeaders: {},
      },
      providerId: 'anthropic',
      modelId: 'claude-x',
    });

    await performStandardChatApiCall(baseParams() as never);

    expect(mocks.sendAnthropicMessageStream).toHaveBeenCalledTimes(1);
    expect(mocks.sendOpenAICompatibleMessageStream).not.toHaveBeenCalled();
    expect(mocks.sendStatelessMessageStreamApi).not.toHaveBeenCalled();

    // Thought/part callbacks are wrapped so chunks carry third-party provenance.
    const onThought = mocks.sendAnthropicMessageStream.mock.calls[0][7];
    onThought('thinking…');
    expect(handlers.onThoughtChunk).toHaveBeenCalledWith('thinking…', { source: 'third-party' });
  });

  it('routes a non-streaming third-party turn to the non-stream client and routes thrown errors to streamOnError', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        protocol: 'openai-compatible',
        baseUrl: 'https://api.openai.com',
        templateId: 'openai',
        extraHeaders: {},
      },
      providerId: 'openai',
      modelId: 'gpt-x',
    });
    mocks.sendOpenAICompatibleMessageNonStream.mockRejectedValue(new Error('upstream down'));

    const params = baseParams({ appSettings: { ...DEFAULT_APP_SETTINGS, isStreamingEnabled: false } });
    await performStandardChatApiCall(params as never);

    expect(mocks.sendOpenAICompatibleMessageNonStream).toHaveBeenCalledTimes(1);
    expect(handlers.streamOnError).toHaveBeenCalledTimes(1);
    expect((handlers.streamOnError.mock.calls[0][0] as Error).message).toBe('upstream down');
  });

  it('routes an openai-responses turn to sendOpenAIResponsesStream when streaming', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        protocol: 'openai-responses',
        baseUrl: 'https://api.openai.com',
        templateId: 'openai',
        extraHeaders: {},
      },
      providerId: 'openai',
      modelId: 'gpt-4o',
    });

    await performStandardChatApiCall(baseParams() as never);

    expect(mocks.sendOpenAIResponsesStream).toHaveBeenCalledTimes(1);
    expect(mocks.sendOpenAICompatibleMessageStream).not.toHaveBeenCalled();
    expect(mocks.sendAnthropicMessageStream).not.toHaveBeenCalled();
  });

  it('routes an openai-responses turn to sendOpenAIResponsesNonStream when non-streaming', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        protocol: 'openai-responses',
        baseUrl: 'https://api.openai.com',
        templateId: 'openai',
        extraHeaders: {},
      },
      providerId: 'openai',
      modelId: 'gpt-4o',
    });

    const params = baseParams({ appSettings: { ...DEFAULT_APP_SETTINGS, isStreamingEnabled: false } });
    await performStandardChatApiCall(params as never);

    expect(mocks.sendOpenAIResponsesNonStream).toHaveBeenCalledTimes(1);
    expect(mocks.sendOpenAICompatibleMessageNonStream).not.toHaveBeenCalled();
    expect(mocks.sendAnthropicMessageNonStream).not.toHaveBeenCalled();
  });

  it('runs the tool loop, injects internal tool messages, and replays the final turn', async () => {
    useMcpRuntimeStore.setState({ masterEnabled: true, selectedServerIds: null });
    mocks.createMcpClientFunctions.mockResolvedValue({
      mcpTool: { declaration: { name: 'mcpTool' }, handler: vi.fn() },
    });
    const updateAndPersistSessions = vi.fn();
    // Mirror the real loop: internal messages are surfaced incrementally via
    // the live callbacks as each iteration's calls start and settle.
    mocks.runStandardToolLoop.mockImplementation(async ({ onToolCallsStarted, onToolResponsesSettled }) => {
      const modelContent = { role: 'model', parts: [{ text: 'calling tool' }] };
      const functionResponseParts = [{ functionResponse: { name: 'mcpTool', response: {} } }];
      onToolCallsStarted?.(modelContent);
      onToolResponsesSettled?.(functionResponseParts);
      return {
        toolMessages: [{ modelContent, functionResponseParts }],
        finalTurn: {
          parts: [{ text: 'final answer' }],
          thoughts: 'reasoning',
          usage: { totalTokenCount: 5 },
          grounding: undefined,
          urlContext: undefined,
        },
      };
    });

    await performStandardChatApiCall(
      baseParams({
        updateAndPersistSessions,
        appSettings: {
          ...DEFAULT_APP_SETTINGS,
          mcpServers: [{ id: 'm1', name: 'M1', enabled: true, transport: 'stdio', command: 'npx' }],
        },
      }) as never,
    );

    expect(mocks.runStandardToolLoop).toHaveBeenCalledTimes(1);
    // One insert per callback: the model message when calls start, the user
    // message when responses settle.
    expect(updateAndPersistSessions).toHaveBeenCalledTimes(2);
    expect(handlers.streamOnPart).toHaveBeenCalledWith({ text: 'final answer' }, { recordFirstToken: false });
    expect(handlers.onThoughtChunk).toHaveBeenCalledWith('reasoning', { recordFirstToken: false });
    expect(handlers.streamOnComplete).toHaveBeenCalledWith({ totalTokenCount: 5 }, undefined, undefined, undefined);
  });

  it('journals a fresh Gemini user stream through the relative proxy path and clears it on completion', async () => {
    mocks.isGeminiProxyRelativePath.mockReturnValue(true);
    mocks.sendStatelessMessageStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _onPart, _onThought, _onError, onComplete) => {
        onComplete();
      },
    );

    await performStandardChatApiCall(baseParams() as never);

    expect(mocks.recordPendingStreamJob).toHaveBeenCalledWith({
      sessionId: 'session-1',
      generationId: 'generation-1',
      jobId: 'generation-1',
      secret: 'mock-job-secret',
      startedAt: expect.any(Number),
    });
    const streamResume = mocks.sendStatelessMessageStreamApi.mock.calls[0][12];
    expect(streamResume).toEqual({
      jobId: 'generation-1',
      jobSecret: 'mock-job-secret',
      lastSeq: 0,
      onSeq: expect.any(Function),
    });
    expect(mocks.clearPendingStreamJob).toHaveBeenCalledWith('session-1');
  });

  it('streams 8K image responses outside the size-limited proxy journal', async () => {
    mocks.isGeminiProxyRelativePath.mockReturnValue(true);
    mocks.resolveChatApiRoute.mockReturnValue({ provider: null, modelId: 'gemini-nano-banana-3' });
    mocks.buildGenerationConfig.mockResolvedValue({ imageConfig: { imageSize: '8K' } });
    mocks.sendStatelessMessageStreamApi.mockResolvedValue(undefined);

    await performStandardChatApiCall(baseParams({ imageSize: '8K' }) as never);

    expect(mocks.sendStatelessMessageStreamApi.mock.lastCall?.[4]).toMatchObject({ imageConfig: { imageSize: '8K' } });
    expect(mocks.sendStatelessMessageStreamApi.mock.lastCall?.[12]).toBeUndefined();
    expect(mocks.recordPendingStreamJob).not.toHaveBeenCalled();
  });

  it('replays non-stream Gemini completion parts through the stream handlers', async () => {
    mocks.sendStatelessMessageNonStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _onError, onComplete) => {
        onComplete([{ text: 'answer' }], 'thoughts', { totalTokenCount: 3 });
      },
    );

    const params = baseParams({ appSettings: { ...DEFAULT_APP_SETTINGS, isStreamingEnabled: false } });
    await performStandardChatApiCall(params as never);

    expect(mocks.sendStatelessMessageNonStreamApi).toHaveBeenCalledTimes(1);
    expect(handlers.streamOnPart).toHaveBeenCalledWith(
      { text: 'answer' },
      { recordFirstToken: false, source: 'gemini' },
    );
    expect(handlers.onThoughtChunk).toHaveBeenCalledWith('thoughts', { recordFirstToken: false, source: 'gemini' });
    expect(handlers.streamOnComplete).toHaveBeenCalledWith({ totalTokenCount: 3 }, undefined, undefined);
  });

  it('silently auto-retries when Files API permission denied error is encountered', async () => {
    let callCount = 0;
    mocks.sendStatelessMessageStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, onError, onComplete) => {
        callCount += 1;
        if (callCount === 1) {
          onError(
            new Error(
              'upstream 403: Google API returned error: 403 PERMISSION_DENIED {"error":{"message":"You do not have permission to access the File 5aa5e27996bcaf1603af49ec6d30f7c40bac24ab"}}',
            ),
          );
        } else {
          onComplete();
        }
      },
    );

    mocks.useChatStoreGetState.mockReturnValue({
      savedSessions: [
        {
          id: 'session-1',
          settings: {},
          messages: [
            {
              id: 'm1',
              role: 'user',
              files: [{ id: 'f1', fileApiName: 'files/5aa5e27996bcaf1603af49ec6d30f7c40bac24ab' }],
            },
          ],
        },
      ],
    });

    mocks.ensureHistoryFilesApiReferences.mockResolvedValue({
      ok: true,
      changed: true,
      messages: [
        {
          id: 'm1',
          role: 'user',
          files: [{ id: 'f1', fileApiName: 'files/new-file-id' }],
        },
      ],
    });

    const params = baseParams();
    await performStandardChatApiCall(params as never);

    expect(callCount).toBe(2);
    expect(mocks.ensureHistoryFilesApiReferences).toHaveBeenCalledTimes(1);
    expect(handlers.streamOnError).not.toHaveBeenCalled();
    expect(handlers.streamOnComplete).toHaveBeenCalledTimes(1);
  });

  it('injects image visual grounding protocol directive when isImageNavEnabled is true and images are present', async () => {
    mocks.sendStatelessMessageStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, _error, onComplete) => {
        onComplete();
      },
    );

    const imageFile = {
      id: 'img-1',
      name: 'screenshot.png',
      type: 'image/png',
      size: 100,
    };

    const params = baseParams({
      sessionToUpdate: {
        ...DEFAULT_CHAT_SETTINGS,
        isImageNavEnabled: true,
      },
      enrichedFiles: [imageFile],
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('Image Visual Grounding Protocol'),
      }),
    );
  });

  it('excludes Live Artifacts protocol from effectiveSystemInstruction when navigation locate directives are active', async () => {
    mocks.sendStatelessMessageStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, _error, onComplete) => {
        onComplete();
      },
    );

    const pdfFile = {
      id: 'pdf-1',
      name: 'doc.pdf',
      type: 'application/pdf',
      size: 100,
    };

    const params = baseParams({
      sessionToUpdate: {
        ...DEFAULT_CHAT_SETTINGS,
        isPdfNavEnabled: true,
        systemInstruction: '[LiveUI Inline Protocol]\nLiveUI prompt',
      },
      enrichedFiles: [pdfFile],
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.not.stringContaining('LiveUI Inline Protocol'),
      }),
    );
    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('PDF Locate Protocol'),
      }),
    );
  });

  it('preserves user custom instruction while excluding Live Artifacts when locate directives are active', async () => {
    mocks.sendStatelessMessageStreamApi.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, _error, onComplete) => {
        onComplete();
      },
    );

    const pdfFile = {
      id: 'pdf-1',
      name: 'doc.pdf',
      type: 'application/pdf',
      size: 100,
    };

    const params = baseParams({
      sessionToUpdate: {
        ...DEFAULT_CHAT_SETTINGS,
        isPdfNavEnabled: true,
        isLiveArtifactsEnabled: false,
        systemInstruction: 'Stay concise and helpful.',
      },
      enrichedFiles: [pdfFile],
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('Stay concise and helpful.'),
      }),
    );
    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('PDF Locate Protocol'),
      }),
    );
    expect(mocks.buildGenerationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.not.stringContaining('LiveUI Inline Protocol'),
      }),
    );
  });

  it('executes runStandardToolLoop when third-party provider route has enabled MCP tools', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        id: 'conn-1',
        templateId: 'dashscope',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        protocol: 'openai-compatible',
        models: [{ id: 'qwen3.8-flash' }],
      },
    });

    mocks.createChatHistoryForApi.mockResolvedValue([]);
    mocks.createMcpClientFunctions.mockResolvedValue({
      mcp_test_tool: {
        declaration: { name: 'mcp_test_tool', parameters: { type: 'OBJECT', properties: {} } },
        handler: vi.fn(),
      },
    });
    mocks.runStandardToolLoop.mockResolvedValue({
      finalTurn: {
        modelContent: { role: 'model', parts: [{ text: 'Result from third party tool loop' }] },
        parts: [{ text: 'Result from third party tool loop' }],
        usage: { totalTokenCount: 42 },
      },
      toolMessages: [],
      generatedFiles: [],
    });

    const mcpServer = {
      id: 'srv-1',
      name: 'Server 1',
      enabled: true,
      transport: 'stdio' as const,
    };
    useMcpRuntimeStore.setState({ masterEnabled: true, selectedServerIds: null });

    const params = baseParams({
      appSettings: {
        ...DEFAULT_APP_SETTINGS,
        mcpServers: [mcpServer],
      },
      text: 'Check via tool',
      activeModelId: 'qwen3.8-flash',
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.runStandardToolLoop).toHaveBeenCalledTimes(1);
    expect(mocks.sendOpenAICompatibleMessageStream).not.toHaveBeenCalled();
    expect(handlers.streamOnPart).toHaveBeenCalledWith(
      { text: 'Result from third party tool loop' },
      expect.objectContaining({ source: 'third-party' }),
    );
    expect(handlers.streamOnComplete).toHaveBeenCalledWith(
      expect.objectContaining({ totalTokenCount: 42 }),
      undefined,
      undefined,
      [],
    );
  });

  it('adds OpenUI system instructions with media links and sends the original user message', async () => {
    const parts = [{ text: '概括这份文件' }];
    const params = baseParams({
      responseFormat: 'live-ui',
      sessionToUpdate: {
        ...DEFAULT_CHAT_SETTINGS,
        isOpenUiEnabled: true,
        isPdfNavEnabled: true,
        systemInstruction: 'Keep it concise.',
      },
      enrichedFiles: [{ id: 'pdf-1', name: 'report.pdf', type: 'application/pdf', size: 100 }],
      resolveTurn: () => ({
        baseMessagesForApi: [],
        finalRole: 'user',
        finalParts: parts,
        shouldSkipApiCall: false,
      }),
    });

    await performStandardChatApiCall(params as never);

    const systemInstruction = mocks.buildGenerationConfig.mock.calls[0][0].systemInstruction;
    expect(systemInstruction).toContain('Keep it concise.');
    expect(systemInstruction).toContain('openui-lang');
    expect(systemInstruction).toContain('PDF Locate Protocol');
    expect(systemInstruction).not.toContain('Live UI 媒体引用与跳转交互规范');
    expect(mocks.sendStatelessMessageStreamApi.mock.calls[0][3]).toEqual(parts);
  });

  it('ignores old application and session flags for a regular Markdown reply', async () => {
    const params = baseParams({
      appSettings: { ...DEFAULT_APP_SETTINGS, isLiveArtifactsEnabled: true, isVisualFormattingActive: true },
      sessionToUpdate: {
        ...DEFAULT_CHAT_SETTINGS,
        isLiveArtifactsEnabled: true,
        isVisualFormattingActive: true,
        systemInstruction: 'Stay concise.',
      },
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.buildGenerationConfig.mock.calls[0][0].systemInstruction).toBe('Stay concise.');
    expect(mocks.sendStatelessMessageStreamApi.mock.calls[0][3]).toEqual([{ text: 'hi' }]);
  });

  it('formats the user source with OpenUI and ignores a saved HTML prompt', async () => {
    const params = baseParams({
      responseFormat: 'live-ui',
      organizeUserText: true,
      appSettings: { ...DEFAULT_APP_SETTINGS, liveArtifactsSystemPrompt: 'Custom legacy HTML rules.' },
    });

    await performStandardChatApiCall(params as never);

    const prompt = mocks.buildGenerationConfig.mock.calls[0][0].systemInstruction;
    expect(prompt).toContain('openui-lang');
    expect(prompt).toContain('Organize the text supplied in the latest user turn');
    expect(prompt).not.toContain('Custom legacy HTML rules.');
    expect(mocks.sendStatelessMessageStreamApi.mock.calls[0][3]).toEqual([{ text: 'hi' }]);
  });

  it('extracts PDF text and sends text part for OpenAI-compatible providers', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        templateId: 'openai',
        protocol: 'openai-compatible',
        baseUrl: 'https://api.openai.com/v1',
      },
      modelId: 'gpt-4o',
    });

    mocks.sendOpenAICompatibleMessageStream.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, _error, onComplete) => {
        onComplete();
      },
    );

    const pdfBase64 = 'JVBERi0xLjQK...';
    const params = baseParams({
      resolveTurn: () => ({
        baseMessagesForApi: [],
        finalRole: 'user' as const,
        finalParts: [{ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } }, { text: 'Analyze this PDF' }],
        shouldSkipApiCall: false,
      }),
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.sendOpenAICompatibleMessageStream).toHaveBeenCalledTimes(1);
    const sentParts = mocks.sendOpenAICompatibleMessageStream.mock.calls[0][3];
    expect(sentParts[0].text).toContain('[Document (PDF)]');
    expect(sentParts[1].text).toBe('Analyze this PDF');
  });

  it('preserves native PDF inlineData for Anthropic provider', async () => {
    mocks.resolveChatApiRoute.mockReturnValue({
      provider: {
        templateId: 'anthropic',
        protocol: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
      },
      modelId: 'claude-3-7-sonnet',
    });

    mocks.sendAnthropicMessageStream.mockImplementation(
      async (_key, _model, _history, _parts, _config, _signal, _part, _thought, _error, onComplete) => {
        onComplete();
      },
    );

    const pdfBase64 = 'JVBERi0xLjQK...';
    const params = baseParams({
      resolveTurn: () => ({
        baseMessagesForApi: [],
        finalRole: 'user' as const,
        finalParts: [{ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } }, { text: 'Analyze this PDF' }],
        shouldSkipApiCall: false,
      }),
    });

    await performStandardChatApiCall(params as never);

    expect(mocks.sendAnthropicMessageStream).toHaveBeenCalledTimes(1);
    const sentParts = mocks.sendAnthropicMessageStream.mock.calls[0][3];
    expect(sentParts[0]).toEqual({ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } });
  });
});
