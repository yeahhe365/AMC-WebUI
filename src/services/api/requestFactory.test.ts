import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Part, UsageMetadata } from '@google/genai';
import { logService } from '@/services/logService';
import { useSettingsStore } from '@/stores/settingsStore';
import {
  appendSamplingParameters,
  createApiRequestInitFactory,
  executeNonStreamChatRequest,
  executeStreamChatRequest,
  fetchProviderModelOptions,
} from './requestFactory';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  vi.spyOn(logService, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createApiRequestInitFactory', () => {
  it('builds POST init with auth headers first, then content-type, then third-party forward headers', () => {
    const factory = createApiRequestInitFactory((apiKey) => ({
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    }));
    const signal = new AbortController().signal;
    const init = factory.createRequestInit('sk-key', { model: 'm' }, signal, 'provider-1', 'https://base.example', {
      'X-Title': 'AMC',
    });

    expect(init.method).toBe('POST');
    expect(init.signal).toBe(signal);
    expect(init.body).toBe(JSON.stringify({ model: 'm' }));
    const headers = init.headers as Record<string, string>;
    // 头部插入顺序必须稳定:认证头 → content-type → 第三方转发头。
    expect(Object.keys(headers)).toEqual([
      'x-api-key',
      'anthropic-version',
      'content-type',
      'x-third-party-provider',
      'x-third-party-base-url',
      'X-Title',
      'x-third-party-extra-headers',
    ]);
    expect(headers['content-type']).toBe('application/json');
    expect(headers['x-api-key']).toBe('sk-key');
    expect(JSON.parse(headers['x-third-party-extra-headers'])).toEqual({ 'X-Title': 'AMC' });
  });

  it('builds GET init without content-type or body', () => {
    const factory = createApiRequestInitFactory((apiKey) => ({ authorization: `Bearer ${apiKey}` }));
    const signal = new AbortController().signal;
    const init = factory.createGetRequestInit('key', signal);

    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(Object.keys(init.headers as Record<string, string>)).toEqual(['authorization']);
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer key');
  });
});

describe('createApiRequestInitFactory 在部署访问口令下的头部组合', () => {
  // 回归护栏（P0-1）:部署口令必须只走 x-access-token。一旦再次写入
  // authorization,OpenAI 兼容线路的 provider key 会被覆盖成部署口令,
  // 既导致"开了口令就全挂",也会把口令泄露给上游厂商。
  const setPassword = (password: string | null) =>
    useSettingsStore.setState((state) => ({ appSettings: { ...state.appSettings, serverAccessPassword: password } }));

  afterEach(() => setPassword(null));

  it('keeps the provider authorization and adds only x-access-token', () => {
    setPassword('deploy-pwd');
    const factory = createApiRequestInitFactory((apiKey) => ({ authorization: `Bearer ${apiKey}` }));
    const signal = new AbortController().signal;
    const headers = factory.createRequestInit('sk-provider', {}, signal).headers as Record<string, string>;

    expect(headers.authorization).toBe('Bearer sk-provider');
    expect(headers['x-access-token']).toBe('deploy-pwd');
    expect(Object.keys(headers)).toEqual(['authorization', 'x-access-token', 'content-type']);
  });

  it('does the same for GET inits and for Anthropic-style auth headers', () => {
    setPassword('deploy-pwd');
    const factory = createApiRequestInitFactory((apiKey) => ({
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    }));
    const signal = new AbortController().signal;
    const getHeaders = factory.createGetRequestInit('sk-ant', signal).headers as Record<string, string>;
    expect(getHeaders['x-api-key']).toBe('sk-ant');
    expect(getHeaders['x-access-token']).toBe('deploy-pwd');
    expect(getHeaders.authorization).toBeUndefined();

    const postHeaders = factory.createRequestInit('sk-ant', {}, signal).headers as Record<string, string>;
    expect(postHeaders.authorization).toBeUndefined();
    expect(postHeaders['x-access-token']).toBe('deploy-pwd');
  });

  it('adds nothing when no access password is configured', () => {
    setPassword(null);
    const factory = createApiRequestInitFactory((apiKey) => ({ authorization: `Bearer ${apiKey}` }));
    const headers = factory.createRequestInit('sk-provider', {}, new AbortController().signal).headers as Record<
      string,
      string
    >;
    expect(headers).toEqual({ authorization: 'Bearer sk-provider', 'content-type': 'application/json' });
  });
});

describe('appendSamplingParameters', () => {
  it('writes temperature before top_p only for number values', () => {
    const temperatureOnly: Record<string, unknown> = {};
    appendSamplingParameters(temperatureOnly, { temperature: 0.4 });
    expect(temperatureOnly).toEqual({ temperature: 0.4 });

    const both: Record<string, unknown> = {};
    appendSamplingParameters(both, { temperature: 0.2, topP: 0.9 });
    expect(Object.keys(both)).toEqual(['temperature', 'top_p']);
    expect(both.top_p).toBe(0.9);

    const skipped: Record<string, unknown> = {};
    appendSamplingParameters(skipped, {});
    expect(skipped).toEqual({});
  });
});

describe('fetchProviderModelOptions', () => {
  it('maps and dedupes model ids from the data payload', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ data: [{ id: ' a ' }, { id: 'a' }, { id: '' }, { object: 'model' }] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const models = await fetchProviderModelOptions({
      url: 'https://example.com/models',
      requestInit: { method: 'GET' },
      errorContextLabel: 'Test',
    });

    expect(models).toEqual([{ id: 'a', name: 'a' }]);
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/models', { method: 'GET' });
  });

  it('throws the provider error message on non-ok responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ error: { message: 'invalid key' } }, 401)),
    );

    await expect(
      fetchProviderModelOptions({ url: 'https://example.com/models', requestInit: {}, errorContextLabel: 'Test' }),
    ).rejects.toThrow('invalid key');
  });

  it.each([
    { payload: { error: { message: 'Invalid API key' }, data: [] }, message: 'Invalid API key' },
    {
      payload: { success: false, message: 'Model catalog unavailable', models: [] },
      message: 'Model catalog unavailable',
    },
    { payload: { result: [] }, message: 'invalid model catalog' },
    { payload: { data: [{ object: 'model' }] }, message: 'invalid model catalog' },
  ])('rejects an HTTP 200 response with $message', async ({ payload, message }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => jsonResponse(payload)),
    );
    await expect(
      fetchProviderModelOptions({ url: 'https://example.com/models', requestInit: {}, errorContextLabel: 'Test' }),
    ).rejects.toThrow(message);
  });

  it.each([{ payload: [] }, { payload: { data: [], error: null } }, { payload: { models: [] } }])(
    'accepts an explicitly empty catalog in $payload',
    async ({ payload }) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(async () => jsonResponse(payload)),
      );
      await expect(
        fetchProviderModelOptions({ url: 'https://example.com/models', requestInit: {}, errorContextLabel: 'Test' }),
      ).resolves.toEqual([]);
    },
  );

  it('supports Ollama style { models: [{ name }] } and raw array payloads with ownedBy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          models: [{ name: 'llama3:latest' }, { name: 'qwen2.5:7b' }],
        }),
      ),
    );

    const ollamaModels = await fetchProviderModelOptions({
      url: 'http://localhost:11434/api/tags',
      requestInit: {},
      errorContextLabel: 'Ollama',
    });

    expect(ollamaModels).toEqual([
      { id: 'llama3:latest', name: 'llama3:latest' },
      { id: 'qwen2.5:7b', name: 'qwen2.5:7b' },
    ]);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse([{ id: 'deepseek-chat', name: 'DeepSeek Chat', owned_by: 'deepseek' }])),
    );

    const arrayModels = await fetchProviderModelOptions({
      url: 'https://api.deepseek.com/models',
      requestInit: {},
      errorContextLabel: 'DeepSeek',
    });

    expect(arrayModels).toEqual([{ id: 'deepseek-chat', name: 'DeepSeek Chat', ownedBy: 'deepseek' }]);
  });
});

describe('executeNonStreamChatRequest', () => {
  it('completes with empty parts before any work when already aborted', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const requestUrl = vi.fn(() => 'https://example.com');
    const requestInit = vi.fn(() => ({}));
    const onComplete = vi.fn();

    await executeNonStreamChatRequest({
      requestUrl,
      requestInit,
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: AbortSignal.abort(),
      onError: vi.fn(),
      onComplete,
      toCompletionArgs: vi.fn((): [Part[], string | undefined, UsageMetadata | undefined] => [
        [{ text: 'never' }],
        undefined,
        undefined,
      ]),
    });

    expect(requestUrl).not.toHaveBeenCalled();
    expect(requestInit).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith([], undefined, undefined, undefined, undefined);
  });

  it('routes body-construction failures through onError without calling fetch or onComplete', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const bodyError = new Error('body builder exploded');
    const onError = vi.fn();
    const onComplete = vi.fn();

    await executeNonStreamChatRequest({
      requestUrl: () => 'https://example.com',
      requestInit: () => {
        throw bodyError;
      },
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: new AbortController().signal,
      onError,
      onComplete,
      toCompletionArgs: () => [[], undefined, undefined],
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBe(bodyError);
  });

  it('reports non-ok responses through onError using the provider error payload', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: { message: 'bad key' } }, 401));
    vi.stubGlobal('fetch', fetchMock);
    const onError = vi.fn();
    const onComplete = vi.fn();

    await executeNonStreamChatRequest<{ value: string }>({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({}),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: new AbortController().signal,
      onError,
      onComplete,
      toCompletionArgs: () => [[{ text: 'never' }], undefined, undefined],
    });

    expect(onComplete).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toMatchObject({ message: 'bad key', status: 401 });
  });

  it('parses the payload once and forwards parts, thoughts, and usage to onComplete', async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn(async () => jsonResponse({ value: 'payload' }));
    vi.stubGlobal('fetch', fetchMock);
    const toCompletionArgs = vi.fn((): [Part[], string | undefined, UsageMetadata | undefined] => [
      [{ text: 'hello' }] as unknown as Part[],
      'thoughts',
      { totalTokenCount: 3 } as unknown as UsageMetadata,
    ]);
    const onComplete = vi.fn();

    await executeNonStreamChatRequest<{ value: string }>({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({ method: 'POST' }),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: signal,
      onError: vi.fn(),
      onComplete,
      toCompletionArgs,
    });

    expect(fetchMock).toHaveBeenCalledWith('https://example.com/chat', { method: 'POST' });
    expect(toCompletionArgs).toHaveBeenCalledWith({ value: 'payload' });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(
      [{ text: 'hello' }],
      'thoughts',
      { totalTokenCount: 3 },
      undefined,
      undefined,
    );
  });

  it('re-checks abort after parsing and completes empty instead of emitting payload parts', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(async () => {
      controller.abort();
      return jsonResponse({ value: 'payload' });
    });
    vi.stubGlobal('fetch', fetchMock);
    const onComplete = vi.fn();

    await executeNonStreamChatRequest({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({}),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: controller.signal,
      onError: vi.fn(),
      onComplete,
      toCompletionArgs: () => [[{ text: 'dropped' }], undefined, undefined],
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith([], undefined, undefined, undefined, undefined);
  });
});

describe('executeStreamChatRequest', () => {
  it('completes with no usage when already aborted', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const readStream = vi.fn();
    const onComplete = vi.fn();

    await executeStreamChatRequest({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({}),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: AbortSignal.abort(),
      onError: vi.fn(),
      onComplete,
      readStream: readStream as never,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(readStream).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledWith(undefined, undefined, undefined);
  });

  it.each([
    { status: 500, message: 'stream refused' },
    { status: 429, message: 'Request rejected' },
  ])('reports HTTP $status and the provider message through onError', async ({ status, message }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ error: { message } }, status)),
    );
    const onError = vi.fn();
    const onComplete = vi.fn();

    await executeStreamChatRequest({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({}),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: new AbortController().signal,
      onError,
      onComplete,
      readStream: vi.fn(),
    });

    expect(onComplete).not.toHaveBeenCalled();
    expect(onError.mock.calls[0][0]).toMatchObject({ message, status });
  });

  it('passes the response to readStream and completes with its final usage', async () => {
    const response = jsonResponse({});
    const fetchMock = vi.fn(async () => response);
    vi.stubGlobal('fetch', fetchMock);
    const readStream = vi.fn(async () => ({ totalTokenCount: 9 }) as never);
    const onComplete = vi.fn();

    await executeStreamChatRequest({
      requestUrl: () => 'https://example.com/chat',
      requestInit: () => ({ method: 'POST' }),
      errorContextLabel: 'Test',
      failureLogLabel: 'test failed:',
      abortSignal: new AbortController().signal,
      onError: vi.fn(),
      onComplete,
      readStream,
    });

    expect(readStream).toHaveBeenCalledWith(response);
    expect(onComplete).toHaveBeenCalledWith({ totalTokenCount: 9 }, undefined, undefined);
  });
});
