import type { ChatMessage } from '@/types';
import { createGeminiDecision } from '@/services/api/generation/decisionApi';
import { startDeepResearch } from '@/services/api/generation/researchApi';
import { streamRoboticsText } from '@/services/api/generation/roboticsStreamingApi';
import { streamingStore } from '@/stores/streamingStore';
import { updateMessageInSession } from '@/utils/chat/sessionMutations';
import type { GeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import { runOptimisticMessagePipeline } from './messagePipeline';
import type { MessageSenderTranslator } from './messageSenderTypes';
import { clearPendingResearch, savePendingResearch } from './pendingResearch';

type SendGeminiTaskMessageParams = Omit<
  Parameters<typeof runOptimisticMessagePipeline>[0],
  'errorPrefix' | 'execute' | 'keyToLock' | 'placement'
> & {
  keyToUse: string;
  modelId: string;
  mode: GeminiSpecializedMode;
  retryModelMessageId?: string;
  t: MessageSenderTranslator;
};

type ResearchResult = Awaited<ReturnType<typeof startDeepResearch>>;

export const completeResearchMessage = (
  { incomplete, ...result }: ResearchResult,
  t: MessageSenderTranslator,
): Partial<ChatMessage> => ({
  ...result,
  content: incomplete ? `${result.content}\n\n${t('chatResearchIncomplete')}` : result.content,
  isLoading: false,
  generationEndTime: new Date(),
});

export const sendGeminiTaskMessage = async ({
  keyToUse,
  modelId,
  mode,
  retryModelMessageId,
  t,
  ...turnParams
}: SendGeminiTaskMessageParams) => {
  const { appSettings, text, files = [], abortController, generationId, updateAndPersistSessions } = turnParams;
  const { signal } = abortController;
  const request = { apiKey: keyToUse, appSettings, modelId, text, files, signal };
  let sessionId: string | undefined;
  try {
    await runOptimisticMessagePipeline({
      ...turnParams,
      files: files.length ? files : undefined,
      keyToLock: keyToUse,
      ...(retryModelMessageId ? { placement: { type: 'retry-model', targetMessageId: retryModelMessageId } } : {}),
      errorPrefix: t('messageSenderApiErrorPrefix'),
      execute: async (turn) => {
        sessionId = turn.finalSessionId;
        if (mode === 'research') {
          const result = await startDeepResearch(request, (id, startedAt) => {
            savePendingResearch(turn.finalSessionId, { id, startedAt, generationId }, appSettings, keyToUse);
          });
          signal.throwIfAborted();
          return { patch: completeResearchMessage(result, t) };
        }

        let result: Partial<ChatMessage>;
        if (mode === 'decision') {
          result = await createGeminiDecision(request);
        } else {
          let firstTokenTimeMs: number | undefined;
          try {
            const content = await streamRoboticsText(request, (delta) => {
              firstTokenTimeMs ??= Date.now() - turn.generationStartTime.getTime();
              streamingStore.updateContent(generationId, delta);
            });
            result = { content, firstTokenTimeMs };
          } catch (error) {
            const partial = streamingStore.getContent(generationId);
            if (partial) {
              updateAndPersistSessions((previous) =>
                updateMessageInSession(previous, turn.finalSessionId, generationId, {
                  content: partial,
                  firstTokenTimeMs,
                }),
              );
            }
            throw error;
          }
        }

        signal.throwIfAborted();
        return { patch: { ...result, isLoading: false, generationEndTime: new Date() } };
      },
    });
  } finally {
    if (mode === 'research' && sessionId) clearPendingResearch(sessionId, generationId);
    if (mode === 'robotics-streaming') streamingStore.clear(generationId);
  }
};
