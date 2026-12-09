import type { FunctionCall, Part, UsageMetadata } from '@google/genai';
import type { ChatHistoryItem, ModelOption, NonStreamMessageSender, StreamMessageSender } from '@/types';
import type { TurnStreamCallbacks } from '@/features/standard-chat/standardToolLoop';
import { readResponseErrorMessage } from '@/utils/errorMessage';
import { buildAnthropicRequestBody } from './anthropicMessages';
import { extractAnthropicMessageText, extractAnthropicMessageThoughts } from './anthropicResponses';
import { readAnthropicStreamEvents } from './anthropicStream';
import {
  asAnthropicChatConfig,
  mapAnthropicUsage,
  type AnthropicResponsePayload,
  type AnthropicStreamEvent,
} from './anthropicTypes';
import { buildAnthropicMessagesUrl, buildAnthropicModelsUrl } from './anthropicUrls';
import { isAuthOptionalApiKey } from '../../../../../shared/serverManagedApiKey';
import {
  createApiRequestInitFactory,
  executeNonStreamChatRequest,
  executeStreamChatRequest,
  fetchProviderModelPage,
} from '@/services/api/requestFactory';
import { deduplicateModelsById } from '@/utils/model/modelSorting';

const ANTHROPIC_VERSION = '2023-06-01';
const MAX_MODEL_CATALOG_PAGES = 100;

const anthropicAuthHeaders = (apiKey: string): Record<string, string> => ({
  // `anthropic-version` is a protocol header, not a credential, so it is always
  // sent. The key header is omitted for the authOptional sentinel — otherwise
  // the literal string "auth-optional" would be sent upstream as the key.
  ...(isAuthOptionalApiKey(apiKey) ? {} : { 'x-api-key': apiKey }),
  'anthropic-version': ANTHROPIC_VERSION,
});

const { createRequestInit, createGetRequestInit } = createApiRequestInitFactory(anthropicAuthHeaders);

export const fetchAnthropicModels = async (
  apiKey: string,
  baseUrl: string | null | undefined,
  abortSignal: AbortSignal,
  providerId?: string | null,
  extraHeaders?: Record<string, string> | null,
): Promise<ModelOption[]> => {
  const url = buildAnthropicModelsUrl(baseUrl);
  const requestInit = createGetRequestInit(apiKey, abortSignal, providerId, baseUrl, extraHeaders);
  const models: ModelOption[] = [];
  const seenCursors = new Set<string>();
  let pageUrl = url;

  for (let page = 0; page < MAX_MODEL_CATALOG_PAGES; page++) {
    abortSignal.throwIfAborted();
    const result = await fetchProviderModelPage({ url: pageUrl, requestInit, errorContextLabel: 'Anthropic' });
    abortSignal.throwIfAborted();

    const hasMore = result.catalog?.has_more;
    const cursor = result.catalog?.last_id;
    models.push(...result.models);
    if (hasMore === false || hasMore == null) return deduplicateModelsById(models);

    if (
      hasMore !== true ||
      result.models.length === 0 ||
      typeof cursor !== 'string' ||
      !cursor.trim() ||
      seenCursors.has(cursor)
    ) {
      throw new Error('Anthropic returned an invalid model catalog cursor');
    }
    seenCursors.add(cursor);
    pageUrl = `${url}?${new URLSearchParams({ after_id: cursor })}`;
  }

  throw new Error('Anthropic model catalog exceeded the pagination limit');
};

export const sendAnthropicMessageNonStream: NonStreamMessageSender = async (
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
  const anthropicConfig = asAnthropicChatConfig(config);
  await executeNonStreamChatRequest<AnthropicResponsePayload>({
    requestUrl: () => buildAnthropicMessagesUrl(anthropicConfig.baseUrl),
    requestInit: () =>
      createRequestInit(
        apiKey,
        buildAnthropicRequestBody(modelId, history, parts, anthropicConfig, role, false),
        abortSignal,
        providerId,
        anthropicConfig.baseUrl,
        anthropicConfig.extraHeaders,
      ),
    errorContextLabel: 'Anthropic',
    failureLogLabel: 'Anthropic non-stream request failed:',
    abortSignal,
    onError,
    onComplete,
    toCompletionArgs: (payload) => {
      const text = extractAnthropicMessageText(payload);
      return [text ? [{ text }] : [], extractAnthropicMessageThoughts(payload), mapAnthropicUsage(payload.usage)];
    },
  });
};

export const sendAnthropicMessageStream: StreamMessageSender = async (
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
  const anthropicConfig = asAnthropicChatConfig(config);
  let finalUsage: UsageMetadata | undefined;
  await executeStreamChatRequest({
    requestUrl: () => buildAnthropicMessagesUrl(anthropicConfig.baseUrl),
    requestInit: () =>
      createRequestInit(
        apiKey,
        buildAnthropicRequestBody(modelId, history, parts, anthropicConfig, role, true),
        abortSignal,
        providerId,
        anthropicConfig.baseUrl,
        anthropicConfig.extraHeaders,
      ),
    errorContextLabel: 'Anthropic',
    failureLogLabel: 'Anthropic stream request failed:',
    abortSignal,
    onError,
    onComplete,
    readStream: async (response) => {
      // Anthropic 把完整 usage 拆在两个事件里：message_start 携带 input_tokens，
      // message_delta 只带累计 output_tokens；必须合并才能得到真实的 token 统计。
      let inputTokens: number | undefined;
      await readAnthropicStreamEvents(response, abortSignal, (event: AnthropicStreamEvent) => {
        if (event.type === 'content_block_delta' && event.delta?.text) {
          onPart({ text: event.delta.text });
        }
        if (event.type === 'content_block_delta' && event.delta?.type === 'thinking_delta' && event.delta.thinking) {
          onThoughtChunk(event.delta.thinking);
        }
        // 流中 error 事件（如 overloaded_error）：不抛出会把截断的回答当成功收尾。
        // 抛出让 executeStreamChatRequest 走 onError，已流出的部分内容由上层保留。
        if (event.type === 'error') {
          throw new Error(event.error?.message || 'Anthropic stream error');
        }
        if (event.type === 'message_start' && event.message?.usage) {
          inputTokens = event.message.usage.input_tokens;
          const startUsage = mapAnthropicUsage(event.message.usage);
          if (startUsage) finalUsage = startUsage;
        }
        if (event.usage) {
          const usage = mapAnthropicUsage({
            input_tokens: event.usage.input_tokens ?? inputTokens,
            output_tokens: event.usage.output_tokens,
          });
          if (usage) finalUsage = usage;
        }
      });
      return finalUsage;
    },
  });
};

export const generateAnthropicTurnApi = async (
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

  const anthropicConfig = asAnthropicChatConfig(config);
  const url = buildAnthropicMessagesUrl(anthropicConfig.baseUrl);
  const requestBody = buildAnthropicRequestBody(modelId, contents, [], anthropicConfig, 'user', false);
  const requestInit = createRequestInit(
    apiKey,
    requestBody,
    abortSignal,
    providerId,
    anthropicConfig.baseUrl,
    anthropicConfig.extraHeaders,
  );

  const response = await fetch(url, requestInit);
  if (!response.ok) {
    throw new Error(await readResponseErrorMessage(response, 'Anthropic'));
  }

  if (abortSignal.aborted) {
    throw abortError;
  }

  const payload = (await response.json()) as AnthropicResponsePayload;
  const rawText = extractAnthropicMessageText(payload);
  const thoughts = extractAnthropicMessageThoughts(payload);
  const usage = mapAnthropicUsage(payload.usage);

  const toolCalls: FunctionCall[] = (payload.content ?? [])
    .filter((block) => block.type === 'tool_use')
    .map((block) => ({
      id: block.id || 'toolu_0',
      name: block.name || '',
      args: (block.input as Record<string, unknown>) ?? {},
    }));

  const parts: Part[] = [];
  if (rawText) {
    parts.push({ text: rawText });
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

export const generateAnthropicTurnStreamApi = async (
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

  const anthropicConfig = asAnthropicChatConfig(config);
  const url = buildAnthropicMessagesUrl(anthropicConfig.baseUrl);
  const requestBody = buildAnthropicRequestBody(modelId, contents, [], anthropicConfig, 'user', true);
  const requestInit = createRequestInit(
    apiKey,
    requestBody,
    abortSignal,
    providerId,
    anthropicConfig.baseUrl,
    anthropicConfig.extraHeaders,
  );

  const response = await fetch(url, requestInit);
  if (!response.ok) {
    throw new Error(await readResponseErrorMessage(response, 'Anthropic'));
  }

  if (abortSignal.aborted) {
    throw abortError;
  }

  let text = '';
  let thoughts = '';
  let inputTokens: number | undefined;
  let finalUsage: UsageMetadata | undefined;
  const toolUseBlocks: Record<number, { id: string; name: string; inputJson: string }> = {};

  await readAnthropicStreamEvents(response, abortSignal, (event: AnthropicStreamEvent) => {
    if (event.type === 'content_block_start' && typeof event.index === 'number') {
      const block = event.content_block;
      if (block?.type === 'tool_use') {
        toolUseBlocks[event.index] = {
          id: block.id || 'toolu_0',
          name: block.name || '',
          inputJson: '',
        };
      }
    }

    if (event.type === 'content_block_delta') {
      const delta = event.delta;
      if (delta?.text) {
        text += delta.text;
        streamCallbacks?.onPart?.({ text: delta.text });
      }
      if (delta?.type === 'thinking_delta' && delta.thinking) {
        thoughts += delta.thinking;
        streamCallbacks?.onThoughtChunk?.(delta.thinking);
      }
      if (delta?.type === 'input_json_delta' && typeof event.index === 'number') {
        const block = toolUseBlocks[event.index];
        if (block && delta.partial_json) {
          block.inputJson += delta.partial_json;
        }
      }
    }

    if (event.type === 'error') {
      throw new Error(event.error?.message || 'Anthropic stream error');
    }

    if (event.type === 'message_start' && event.message?.usage) {
      inputTokens = event.message.usage.input_tokens;
      const startUsage = mapAnthropicUsage(event.message.usage);
      if (startUsage) finalUsage = startUsage;
    }

    if (event.usage) {
      const usage = mapAnthropicUsage({
        input_tokens: event.usage.input_tokens ?? inputTokens,
        output_tokens: event.usage.output_tokens,
      });
      if (usage) finalUsage = usage;
    }
  });

  const toolCalls: FunctionCall[] = Object.keys(toolUseBlocks)
    .map(Number)
    .sort((indexA, indexB) => indexA - indexB)
    .map((blockIndex) => {
      const block = toolUseBlocks[blockIndex];
      let parsedArgs: Record<string, unknown> = {};
      if (block.inputJson) {
        try {
          parsedArgs = JSON.parse(block.inputJson);
        } catch {
          parsedArgs = { raw: block.inputJson };
        }
      }
      return {
        id: block.id,
        name: block.name,
        args: parsedArgs,
      };
    });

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
