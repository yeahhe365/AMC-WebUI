import type { FunctionCall, Part, UsageMetadata } from '@google/genai';
import type { ChatHistoryItem, ModelOption, NonStreamMessageSender, StreamMessageSender } from '@/types';
import type { TurnStreamCallbacks } from '@/features/standard-chat/standardToolLoop';
import { readResponseError } from '@/utils/errorMessage';
import { buildOpenAICompatibleRequestBody } from './openaiCompatibleMessages';
import {
  extractOpenAICompatibleFinishReason,
  extractOpenAICompatibleMessageText,
  extractOpenAICompatibleReasoningDelta,
  extractOpenAICompatibleReasoningText,
} from './openaiCompatibleResponses';
import { readOpenAICompatibleStreamEvents } from './openaiCompatibleStream';
import {
  asOpenAICompatibleConfig,
  mapOpenAICompatibleUsage,
  type OpenAIResponsePayload,
} from './openaiCompatibleTypes';
import { buildOpenAICompatibleChatCompletionsUrl, buildOpenAICompatibleModelsUrl } from './openaiCompatibleUrls';
import { isAuthOptionalApiKey } from '../../../../../shared/serverManagedApiKey';
import {
  createApiRequestInitFactory,
  executeNonStreamChatRequest,
  executeStreamChatRequest,
  fetchProviderModelOptions,
} from '@/services/api/requestFactory';

const openAiCompatibleAuthHeaders = (apiKey: string): Record<string, string> =>
  apiKey && !isAuthOptionalApiKey(apiKey)
    ? {
        authorization: `Bearer ${apiKey}`,
      }
    : {};

const TRUNCATION_NOTICE = '\n\n[Output truncated: the response hit max_tokens (finish_reason: length).]';

const appendTruncationNotice = (text: string): string => `${text}${TRUNCATION_NOTICE}`;

const { createRequestInit, createGetRequestInit } = createApiRequestInitFactory(openAiCompatibleAuthHeaders);

export const fetchOpenAICompatibleModels = async (
  apiKey: string,
  baseUrl: string | null | undefined,
  abortSignal: AbortSignal,
  providerId?: string | null,
  extraHeaders?: Record<string, string> | null,
): Promise<ModelOption[]> =>
  fetchProviderModelOptions({
    url: buildOpenAICompatibleModelsUrl(baseUrl),
    requestInit: createGetRequestInit(apiKey, abortSignal, providerId, baseUrl, extraHeaders),
    errorContextLabel: 'OpenAI-compatible',
  });

export const sendOpenAICompatibleMessageNonStream: NonStreamMessageSender = async (
  apiKey,
  modelId,
  history,
  parts,
  config,
  abortSignal,
  onError,
  onComplete,
  role = 'user',
  providerId,
) => {
  const compatibleConfig = asOpenAICompatibleConfig(config);
  await executeNonStreamChatRequest<OpenAIResponsePayload>({
    requestUrl: () => buildOpenAICompatibleChatCompletionsUrl(compatibleConfig.baseUrl),
    requestInit: () =>
      createRequestInit(
        apiKey,
        buildOpenAICompatibleRequestBody(modelId, history, parts, compatibleConfig, role, false),
        abortSignal,
        providerId,
        compatibleConfig.baseUrl,
        compatibleConfig.extraHeaders,
      ),
    errorContextLabel: 'OpenAI-compatible',
    failureLogLabel: 'OpenAI-compatible non-stream request failed:',
    abortSignal,
    onError,
    onComplete,
    toCompletionArgs: (payload) => {
      const finishReason = extractOpenAICompatibleFinishReason(payload);
      const text = extractOpenAICompatibleMessageText(payload);

      // Mirror the Gemini-native line's finishReason handling: a filtered
      // response with no content is an error, not a silent empty answer.
      if (finishReason === 'content_filter' && !text) {
        throw new Error(
          'The model returned no content because generation was filtered (finish_reason: content_filter).',
        );
      }

      return [
        text ? [{ text: finishReason === 'length' ? appendTruncationNotice(text) : text }] : [],
        extractOpenAICompatibleReasoningText(payload),
        mapOpenAICompatibleUsage(payload.usage),
      ];
    },
  });
};

export const sendOpenAICompatibleMessageStream: StreamMessageSender = async (
  apiKey,
  modelId,
  history,
  parts,
  config,
  abortSignal,
  onPart,
  onThoughtChunk,
  onError,
  onComplete,
  role = 'user',
  providerId,
) => {
  const compatibleConfig = asOpenAICompatibleConfig(config);
  let finalUsage: UsageMetadata | undefined;
  await executeStreamChatRequest({
    requestUrl: () => buildOpenAICompatibleChatCompletionsUrl(compatibleConfig.baseUrl),
    requestInit: () =>
      createRequestInit(
        apiKey,
        buildOpenAICompatibleRequestBody(modelId, history, parts, compatibleConfig, role, true),
        abortSignal,
        providerId,
        compatibleConfig.baseUrl,
        compatibleConfig.extraHeaders,
      ),
    errorContextLabel: 'OpenAI-compatible',
    failureLogLabel: 'OpenAI-compatible stream request failed:',
    abortSignal,
    onError,
    onComplete,
    readStream: async (response) => {
      // The SSE reader swallows exceptions thrown from its event callback (it
      // treats them as malformed events), so a filtered finish_reason is
      // captured here and thrown after the loop — that lands in
      // executeStreamChatRequest's catch → onError, like the Gemini line.
      let contentFiltered = false;
      let truncationNoticeSent = false;
      // Some providers (web-session proxies in particular) deliver in-stream
      // failures as a data frame carrying {error:{message}} instead of a
      // non-200 response. Capture and throw after the loop — the reader wraps
      // the callback in try/catch, so throwing inside it would be swallowed.
      let streamErrorMessage: string | null = null;

      await readOpenAICompatibleStreamEvents(response, abortSignal, (payload) => {
        if (!streamErrorMessage && payload.error?.message) {
          streamErrorMessage = payload.error.message;
        }

        const finishReason = extractOpenAICompatibleFinishReason(payload);
        if (finishReason === 'content_filter') {
          contentFiltered = true;
        }

        if (finishReason === 'length' && !truncationNoticeSent) {
          truncationNoticeSent = true;
          onPart({ text: TRUNCATION_NOTICE });
        }

        const reasoningContent = extractOpenAICompatibleReasoningDelta(payload);
        if (reasoningContent) {
          onThoughtChunk(reasoningContent);
        }

        const content = payload.choices?.[0]?.delta?.content;
        if (content) {
          onPart({ text: content });
        }

        const usage = mapOpenAICompatibleUsage(payload.usage);
        if (usage) {
          finalUsage = usage;
        }
      });

      if (streamErrorMessage) {
        throw new Error(streamErrorMessage);
      }
      if (contentFiltered) {
        throw new Error(
          'The model returned no content because generation was filtered (finish_reason: content_filter).',
        );
      }
      return finalUsage;
    },
  });
};

export const generateOpenAICompatibleTurnApi = async (
  apiKey: string,
  modelId: string,
  contents: ChatHistoryItem[],
  config: unknown,
  abortSignal: AbortSignal,
  providerId?: string | null,
) => {
  const abortError = new Error('aborted');
  abortError.name = 'AbortError';

  if (abortSignal.aborted) {
    throw abortError;
  }

  const compatibleConfig = asOpenAICompatibleConfig(config);
  const url = buildOpenAICompatibleChatCompletionsUrl(compatibleConfig.baseUrl);
  const requestBody = buildOpenAICompatibleRequestBody(modelId, contents, [], compatibleConfig, 'user', false);
  const requestInit = createRequestInit(
    apiKey,
    requestBody,
    abortSignal,
    providerId,
    compatibleConfig.baseUrl,
    compatibleConfig.extraHeaders,
  );

  const response = await fetch(url, requestInit);
  if (!response.ok) {
    throw await readResponseError(response, 'OpenAI-compatible');
  }

  if (abortSignal.aborted) {
    throw abortError;
  }

  const payload = (await response.json()) as OpenAIResponsePayload;
  const choice = payload.choices?.[0];
  const finishReason = extractOpenAICompatibleFinishReason(payload);
  const rawText = extractOpenAICompatibleMessageText(payload);
  const text = rawText && finishReason === 'length' ? appendTruncationNotice(rawText) : rawText;
  const thoughts = extractOpenAICompatibleReasoningText(payload);
  const usage = mapOpenAICompatibleUsage(payload.usage);

  const toolCalls: FunctionCall[] = (choice?.message?.tool_calls ?? []).map((tc) => {
    let parsedArgs: Record<string, unknown> = {};
    if (tc.function?.arguments) {
      try {
        parsedArgs = JSON.parse(tc.function.arguments);
      } catch {
        parsedArgs = { raw: tc.function.arguments };
      }
    }
    return {
      id: tc.id,
      name: tc.function?.name || '',
      args: parsedArgs,
    };
  });

  if (finishReason === 'content_filter' && !text && toolCalls.length === 0) {
    throw new Error('The model returned no content because generation was filtered (finish_reason: content_filter).');
  }

  const parts: Part[] = [];
  if (text) {
    parts.push({ text });
  }
  for (const call of toolCalls) {
    parts.push({
      functionCall: call,
    });
  }

  if (parts.length === 0 && !thoughts) {
    throw new Error('The model returned an empty response.');
  }

  return {
    modelContent: {
      role: 'model' as const,
      parts,
    },
    parts,
    thoughts,
    usage,
    grounding: undefined,
    urlContext: undefined,
    functionCalls: toolCalls,
  };
};

export const generateOpenAICompatibleTurnStreamApi = async (
  apiKey: string,
  modelId: string,
  contents: ChatHistoryItem[],
  config: unknown,
  abortSignal: AbortSignal,
  providerId?: string | null,
  streamCallbacks?: TurnStreamCallbacks,
) => {
  const abortError = new Error('aborted');
  abortError.name = 'AbortError';

  if (abortSignal.aborted) {
    throw abortError;
  }

  const compatibleConfig = asOpenAICompatibleConfig(config);
  const url = buildOpenAICompatibleChatCompletionsUrl(compatibleConfig.baseUrl);
  const requestBody = buildOpenAICompatibleRequestBody(modelId, contents, [], compatibleConfig, 'user', true);
  const requestInit = createRequestInit(
    apiKey,
    requestBody,
    abortSignal,
    providerId,
    compatibleConfig.baseUrl,
    compatibleConfig.extraHeaders,
  );

  const response = await fetch(url, requestInit);
  if (!response.ok) {
    throw await readResponseError(response, 'OpenAI-compatible');
  }

  if (abortSignal.aborted) {
    throw abortError;
  }

  let text = '';
  let thoughts = '';
  let finishReason: string | undefined;
  let contentFiltered = false;
  let streamErrorMessage: string | null = null;
  let finalUsage: UsageMetadata | undefined;
  const accumulatedToolCalls: Record<number, { id?: string; name?: string; arguments: string }> = {};

  await readOpenAICompatibleStreamEvents(response, abortSignal, (payload) => {
    if (!streamErrorMessage && payload.error?.message) {
      streamErrorMessage = payload.error.message;
    }

    const chunkFinishReason = extractOpenAICompatibleFinishReason(payload);
    if (chunkFinishReason) {
      finishReason = chunkFinishReason;
    }
    if (finishReason === 'content_filter') {
      contentFiltered = true;
    }

    const reasoningContent = extractOpenAICompatibleReasoningDelta(payload);
    if (reasoningContent) {
      thoughts += reasoningContent;
      streamCallbacks?.onThoughtChunk?.(reasoningContent);
    }

    const content = payload.choices?.[0]?.delta?.content;
    if (content) {
      text += content;
      streamCallbacks?.onPart?.({ text: content });
    }

    const toolCalls = payload.choices?.[0]?.delta?.tool_calls;
    if (toolCalls && Array.isArray(toolCalls)) {
      for (const tc of toolCalls) {
        const index = tc.index ?? 0;
        if (!accumulatedToolCalls[index]) {
          accumulatedToolCalls[index] = { arguments: '' };
        }
        const entry = accumulatedToolCalls[index];
        if (tc.id) {
          entry.id = (entry.id ?? '') + tc.id;
        }
        if (tc.function?.name) {
          entry.name = (entry.name ?? '') + tc.function.name;
        }
        if (tc.function?.arguments) {
          entry.arguments += tc.function.arguments;
        }
      }
    }

    const choice = payload.choices?.[0];
    const messageToolCalls = choice?.message?.tool_calls;
    if (messageToolCalls && Array.isArray(messageToolCalls)) {
      messageToolCalls.forEach((toolCall, toolCallIndex) => {
        if (!accumulatedToolCalls[toolCallIndex]) {
          accumulatedToolCalls[toolCallIndex] = {
            id: toolCall.id,
            name: toolCall.function?.name,
            arguments: toolCall.function?.arguments || '',
          };
        }
      });
    }

    const usage = mapOpenAICompatibleUsage(payload.usage);
    if (usage) {
      finalUsage = usage;
    }
  });

  if (streamErrorMessage) {
    throw new Error(streamErrorMessage);
  }

  const toolCalls: FunctionCall[] = Object.keys(accumulatedToolCalls)
    .map(Number)
    .sort((indexA, indexB) => indexA - indexB)
    .map((callIndex) => {
      const toolCall = accumulatedToolCalls[callIndex];
      let parsedArgs: Record<string, unknown> = {};
      if (toolCall.arguments) {
        try {
          parsedArgs = JSON.parse(toolCall.arguments);
        } catch {
          parsedArgs = { raw: toolCall.arguments };
        }
      }
      return {
        id: toolCall.id || `call_${callIndex}`,
        name: toolCall.name || '',
        args: parsedArgs,
      };
    });

  if (contentFiltered && !text && toolCalls.length === 0) {
    throw new Error('The model returned no content because generation was filtered (finish_reason: content_filter).');
  }

  if (finishReason === 'length' && text) {
    text = appendTruncationNotice(text);
    streamCallbacks?.onPart?.({ text: TRUNCATION_NOTICE });
  }

  const parts: Part[] = [];
  if (text) {
    parts.push({ text });
  }
  for (const call of toolCalls) {
    parts.push({
      functionCall: call,
    });
  }

  if (parts.length === 0 && !thoughts) {
    throw new Error('The model returned an empty response.');
  }

  return {
    modelContent: {
      role: 'model' as const,
      parts,
    },
    parts,
    thoughts: thoughts || undefined,
    usage: finalUsage,
    grounding: undefined,
    urlContext: undefined,
    functionCalls: toolCalls,
  };
};
