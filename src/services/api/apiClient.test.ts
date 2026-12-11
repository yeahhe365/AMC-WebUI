import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleGenAI } from '@google/genai';
import { getClient, getConfiguredApiClient, getConfiguredApiClientContext } from './apiClient';
import { dbService } from '@/services/db/dbService';

type MockGoogleGenAIConfig = {
  apiKey: string;
  httpOptions?: {
    apiVersion?: 'v1alpha' | 'v1beta';
    baseUrl?: string;
  };
};

type StoredAppSettings = NonNullable<
  Awaited<ReturnType<typeof import('@/services/db/dbService').dbService.getAppSettings>>
>;

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn(function (this: { config: MockGoogleGenAIConfig }, config: MockGoogleGenAIConfig) {
    this.config = config;
  }),
}));

afterEach(() => {
  delete window.__AMC_RUNTIME_CONFIG__;
});

// ── getClient ──

describe('getClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a GoogleGenAI client with API key', async () => {
    await getClient('test-key');
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'test-key',
      httpOptions: { apiVersion: 'v1beta' },
    });
  });

  it('sanitizes smart quotes and dashes in API key', async () => {
    await getClient('test\u2019s-key\u2014value');
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: "test's-key-value",
      httpOptions: { apiVersion: 'v1beta' },
    });
  });

  it('passes proxy baseUrl via httpOptions when provided', async () => {
    await getClient('key', 'https://proxy.example.com/');
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: { apiVersion: 'v1beta', baseUrl: 'https://proxy.example.com' },
    });
  });

  it('strips trailing slash from proxy baseUrl', async () => {
    await getClient('key', 'https://proxy.example.com/');
    expect(GoogleGenAI).toHaveBeenCalledWith(
      expect.objectContaining({
        httpOptions: { apiVersion: 'v1beta', baseUrl: 'https://proxy.example.com' },
      }),
    );
  });

  it('normalizes version-suffixed proxy baseUrls before passing them to the SDK', async () => {
    await getClient('key', 'https://proxy.example.com/gemini/v1beta/');
    expect(GoogleGenAI).toHaveBeenCalledWith(
      expect.objectContaining({
        httpOptions: { apiVersion: 'v1beta', baseUrl: 'https://proxy.example.com/gemini' },
      }),
    );
  });

  it('merges proxy baseUrl into existing httpOptions', async () => {
    await getClient('key', 'https://proxy.example.com/', { apiVersion: 'v1alpha' });
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: {
        apiVersion: 'v1alpha',
        baseUrl: 'https://proxy.example.com',
      },
    });
  });

  it('throws on invalid initialization', async () => {
    vi.mocked(GoogleGenAI).mockImplementationOnce(() => {
      throw new Error('bad');
    });
    await expect(getClient('key')).rejects.toThrow('bad');
  });
});

// ── getConfiguredApiClient ──

describe('getConfiguredApiClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses proxy when both useCustomApiConfig and useApiProxy are true', async () => {
    vi.mocked(dbService.getAppSettings).mockResolvedValue({
      useCustomApiConfig: true,
      useApiProxy: true,
      apiProxyUrl: 'https://proxy.example.com',
    } as StoredAppSettings);
    await getConfiguredApiClient('key');
    expect(GoogleGenAI).toHaveBeenCalledWith(
      expect.objectContaining({
        httpOptions: { apiVersion: 'v1beta', baseUrl: 'https://proxy.example.com' },
      }),
    );
  });

  it('uses the Docker proxy on a fresh profile with no saved settings', async () => {
    window.__AMC_RUNTIME_CONFIG__ = { useApiProxy: true, apiProxyUrl: '/api/gemini' };
    vi.mocked(dbService.getAppSettings).mockResolvedValue(undefined);

    await getConfiguredApiClient('key');

    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: { apiVersion: 'v1beta', baseUrl: 'http://localhost/api/gemini' },
    });
  });

  it('authenticates the Docker proxy with the settings currently shown in the form', async () => {
    window.__AMC_RUNTIME_CONFIG__ = { useApiProxy: true, apiProxyUrl: '/api/gemini' };

    await getConfiguredApiClient('key', undefined, {
      settings: {
        useCustomApiConfig: true,
        useApiProxy: true,
        apiProxyUrl: 'https://upstream.example.com/v1beta',
        serverAccessPassword: ' fixture-token ',
      },
    });

    expect(dbService.getAppSettings).not.toHaveBeenCalled();
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: {
        apiVersion: 'v1beta',
        baseUrl: 'http://localhost/api/gemini',
        headers: {
          'x-gemini-upstream-base-url': 'https://upstream.example.com',
          'x-access-token': 'fixture-token',
        },
      },
    });
  });

  it('skips proxy when useApiProxy is false', async () => {
    vi.mocked(dbService.getAppSettings).mockResolvedValue({
      useCustomApiConfig: true,
      useApiProxy: false,
      apiProxyUrl: 'https://proxy.example.com',
    } as StoredAppSettings);
    await getConfiguredApiClient('key');
    expect(GoogleGenAI).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'key',
      }),
    );
    // baseUrl should not be in the config
    const callArgs = vi.mocked(GoogleGenAI).mock.calls[0][0] as MockGoogleGenAIConfig;
    expect(callArgs.httpOptions?.baseUrl).toBeUndefined();
  });

  it('bypasses custom proxy and upstream header when directGoogleApi routingOverride is true', async () => {
    window.__AMC_RUNTIME_CONFIG__ = { useApiProxy: true, apiProxyUrl: '/api/gemini' };
    vi.mocked(dbService.getAppSettings).mockResolvedValue({
      useCustomApiConfig: true,
      useApiProxy: true,
      apiProxyUrl: 'https://proxy.example.com',
      serverAccessPassword: 'fixture-token',
    } as StoredAppSettings);
    await getConfiguredApiClient('key', undefined, { directGoogleApi: true });
    expect(GoogleGenAI).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'key',
      }),
    );
    const callArgs = vi.mocked(GoogleGenAI).mock.calls[0][0] as MockGoogleGenAIConfig;
    expect(callArgs.httpOptions?.baseUrl).toBeUndefined();
    expect(callArgs.httpOptions).toEqual({ apiVersion: 'v1beta' });
  });
});

describe('getConfiguredApiClientContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('builds the client and routing URLs from one settings read', async () => {
    vi.mocked(dbService.getAppSettings).mockResolvedValue({
      useCustomApiConfig: true,
      useApiProxy: true,
      apiProxyUrl: 'https://proxy.example.com/gemini/v1beta/',
    } as StoredAppSettings);

    const context = await getConfiguredApiClientContext('key');

    expect(dbService.getAppSettings).toHaveBeenCalledTimes(1);
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: { apiVersion: 'v1beta', baseUrl: 'https://proxy.example.com/gemini' },
    });
    expect(context).toMatchObject({
      apiBaseUrl: 'https://proxy.example.com/gemini',
      proxyBaseUrl: 'https://proxy.example.com/gemini',
    });
  });

  it('keeps both stages of a resumable upload on the Docker proxy', async () => {
    window.__AMC_RUNTIME_CONFIG__ = { useApiProxy: true, apiProxyUrl: '/api/gemini' };
    vi.mocked(dbService.getAppSettings).mockResolvedValue({
      useCustomApiConfig: true,
      useApiProxy: false,
      apiProxyUrl: 'https://proxy.example.com',
    } as StoredAppSettings);

    const context = await getConfiguredApiClientContext('key');

    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'key',
      httpOptions: { apiVersion: 'v1beta', baseUrl: 'http://localhost/api/gemini' },
    });
    expect(context).toMatchObject({
      apiBaseUrl: 'http://localhost/api/gemini',
      proxyBaseUrl: '/api/gemini',
    });
  });
});
