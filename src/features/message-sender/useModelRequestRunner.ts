import { useCallback } from 'react';
import {
  GEMINI_PROVIDER_ID,
  type AppSettings,
  type ChatApiError,
  type ChatMessage,
  type ChatSettings as IndividualChatSettings,
  type UploadedFile,
} from '@/types';
import { DEFAULT_CHAT_SETTINGS } from '@/constants/settingsDefaults';
import { logService } from '@/services/logService';
import { getKeyForRequest } from '@/utils/api/apiKeySelection';
import type { ChatApiRoute } from '@/utils/chat/chatApiRoute';
import { generateUniqueId } from '@/utils/chat/ids';
import { createMessage, createNewSession } from '@/utils/chat/session';
import { appendModelVariant } from '@/utils/chat/messageVariants';
import { insertMessageAfter, updateMessageInSession, updateSessionById } from '@/utils/chat/sessionMutations';
import { sessionHasGeminiFilesApiReferences, usesGeminiFilesApiReference } from '@/utils/chat/geminiFilesApi';
import type { SessionsUpdater } from './messageSenderTypes';

export interface PreparedModelRequest {
  ok: true;
  keyToUse: string;
  isNewKey: boolean;
  shouldLockKey: boolean;
  generationId: string;
  generationStartTime: Date;
  abortController: AbortController;
}

interface SkippedModelRequest {
  ok: false;
}

type ModelRequestPreparation = PreparedModelRequest | SkippedModelRequest;

interface ModelRequestMessages {
  noModelSelected: string;
  noModelTitle: string;
  apiKeyTitle: string;
}

interface PrepareModelRequestParams {
  activeModelId: string;
  apiRoute?: ChatApiRoute;
  files: UploadedFile[];
  turn?: {
    activeSessionId: string | null;
    text: string;
    retryModelMessageId?: string;
    continueMessageId?: string;
  };
  historyMessages?: ChatMessage[];
  messages: ModelRequestMessages;
  keySettings?: IndividualChatSettings;
  keyOptions?: { skipIncrement?: boolean };
  generationId?: string;
  generationStartTime?: Date;
}

interface UseModelRequestRunnerParams {
  appSettings: AppSettings;
  currentChatSettings: IndividualChatSettings;
  updateAndPersistSessions: SessionsUpdater;
  setActiveSessionId: (id: string | null) => void;
  setActiveMessages?: (messages: ChatMessage[]) => void;
  translateApiKeyError: (error: string) => string;
}

const hasLockableActiveFile = (files: UploadedFile[]) =>
  files.some((file) => usesGeminiFilesApiReference(file) && file.fileUri && file.uploadState === 'active');

export const useModelRequestRunner = ({
  appSettings,
  currentChatSettings,
  updateAndPersistSessions,
  setActiveSessionId,
  setActiveMessages,
  translateApiKeyError,
}: UseModelRequestRunnerParams) => {
  const createErrorSession = useCallback(
    (content: string, title: string, apiError?: ChatApiError, request?: PrepareModelRequestParams) => {
      const { turn, files } = request ?? {};
      const { activeSessionId, retryModelMessageId, continueMessageId } = turn ?? {};
      const errorMessage = createMessage('error', content, { apiError });
      if (activeSessionId && retryModelMessageId) {
        updateAndPersistSessions((prev) =>
          updateMessageInSession(prev, activeSessionId, retryModelMessageId, (reply) =>
            reply.role === 'error' && reply.content === content && reply.apiError?.providerId === apiError?.providerId
              ? reply
              : appendModelVariant(reply, errorMessage),
          ),
        );
        return;
      }
      if (activeSessionId && continueMessageId) {
        updateAndPersistSessions((prev) => insertMessageAfter(prev, activeSessionId, continueMessageId, errorMessage));
        return;
      }

      // Keep blocked edits as a new turn so a failed preflight never truncates later replies.
      const messages = turn
        ? [createMessage('user', turn.text, { files: files?.length ? files : undefined }), errorMessage]
        : [errorMessage];
      if (activeSessionId) {
        updateAndPersistSessions(
          (prev) =>
            updateSessionById(prev, activeSessionId, (session) => ({
              ...session,
              messages: [...session.messages, ...messages],
              blank: false,
              timestamp: Date.now(),
            })),
          appSettings.isAutoScrollOnSendEnabled !== false ? { scrollToLatestId: errorMessage.id } : undefined,
        );
        return;
      }
      const settings = { ...DEFAULT_CHAT_SETTINGS, ...appSettings, ...request?.keySettings };
      const newSession = createNewSession(settings, messages, title);

      updateAndPersistSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      setActiveMessages?.(messages);
    },
    [appSettings, setActiveMessages, setActiveSessionId, updateAndPersistSessions],
  );

  const prepareModelRequest = useCallback(
    (request: PrepareModelRequestParams): ModelRequestPreparation => {
      const {
        activeModelId,
        apiRoute,
        files,
        historyMessages,
        messages,
        keySettings = currentChatSettings,
        keyOptions,
        generationId,
        generationStartTime,
      } = request;
      const providerId = apiRoute?.providerId ?? keySettings.providerId ?? GEMINI_PROVIDER_ID;
      if (!activeModelId) {
        logService.error('Send message failed: No model selected.');
        createErrorSession(messages.noModelSelected, messages.noModelTitle, { kind: 'model', providerId }, request);
        return { ok: false };
      }

      const keyResult = getKeyForRequest(appSettings, keySettings, {
        ...keyOptions,
        apiMode: apiRoute?.apiMode,
        provider: apiRoute?.provider,
      });
      if ('error' in keyResult) {
        logService.error('Send message failed: API Key not configured.');
        const kind = apiRoute?.unavailable ? 'model' : 'key';
        createErrorSession(translateApiKeyError(keyResult.error), messages.apiKeyTitle, { kind, providerId }, request);
        return { ok: false };
      }

      return {
        ok: true,
        keyToUse: keyResult.key,
        isNewKey: keyResult.isNewKey,
        shouldLockKey:
          keyResult.isNewKey &&
          (hasLockableActiveFile(files) || sessionHasGeminiFilesApiReferences(historyMessages ?? [])),
        generationId: generationId ?? generateUniqueId(),
        generationStartTime: generationStartTime ?? new Date(),
        abortController: new AbortController(),
      };
    },
    [appSettings, createErrorSession, currentChatSettings, translateApiKeyError],
  );

  return {
    createErrorSession,
    prepareModelRequest,
  };
};
