import type { AppSettings, ChatMessage, ChatSettings, UploadedFile } from '@/types';
import { generateMusic } from '@/services/api/generation/musicApi';
import { createUploadedFileFromBase64 } from '@/utils/chat/parsing';
import { runOptimisticMessagePipeline, type MessageLifecycleRunner } from './messagePipeline';
import type { MessageSenderTranslator, SessionsUpdater } from './messageSenderTypes';

interface SendMusicMessageParams {
  keyToUse: string;
  modelId: string;
  activeSessionId: string | null;
  generationId: string;
  abortController: AbortController;
  appSettings: AppSettings;
  currentChatSettings: ChatSettings;
  text: string;
  files: UploadedFile[];
  editingMessageId: string | null;
  retryModelMessageId?: string;
  shouldLockKey: boolean;
  updateAndPersistSessions: SessionsUpdater;
  setActiveSessionId: (id: string | null) => void;
  setActiveMessages: (messages: ChatMessage[]) => void;
  runMessageLifecycle: MessageLifecycleRunner;
  t: MessageSenderTranslator;
}

export const sendMusicMessage = async ({
  keyToUse,
  modelId,
  activeSessionId,
  generationId,
  abortController,
  appSettings,
  currentChatSettings,
  text,
  files,
  editingMessageId,
  retryModelMessageId,
  shouldLockKey,
  updateAndPersistSessions,
  setActiveSessionId,
  setActiveMessages,
  runMessageLifecycle,
  t,
}: SendMusicMessageParams) => {
  await runOptimisticMessagePipeline({
    activeSessionId,
    appSettings,
    currentChatSettings,
    updateAndPersistSessions,
    setActiveSessionId,
    setActiveMessages,
    text,
    files: files.length ? files : undefined,
    editingMessageId,
    generationId,
    shouldLockKey,
    keyToLock: keyToUse,
    ...(retryModelMessageId ? { placement: { type: 'retry-model', targetMessageId: retryModelMessageId } } : {}),
    abortController,
    errorPrefix: t('messageSenderMusicErrorPrefix'),
    runMessageLifecycle,
    execute: async (turn) => {
      const result = await generateMusic({
        apiKey: keyToUse,
        appSettings,
        modelId,
        text,
        files,
        signal: abortController.signal,
      });
      abortController.signal.throwIfAborted();
      const file = createUploadedFileFromBase64(result.data, result.mimeType, `generated-music-${turn.modelMessageId}`);
      const lyrics = result.text?.trim();

      return {
        patch: {
          isLoading: false,
          content: lyrics && lyrics.toLowerCase() !== '<instrumental>' ? lyrics : '',
          files: [file],
          generationEndTime: new Date(),
        },
        feedback: {
          notification: { title: t('messageSenderAudioReadyTitle'), body: t('messageSenderMusicReadyBody') },
        },
      };
    },
  });
};
