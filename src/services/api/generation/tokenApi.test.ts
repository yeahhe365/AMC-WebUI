import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleGenAI, type CountTokensConfig, type Part } from '@google/genai';
import type { ContentPart } from '@/types';

const { mockGetConfiguredApiClient, mockCountTokens } = vi.hoisted(() => ({
  mockGetConfiguredApiClient: vi.fn(),
  mockCountTokens: vi.fn(),
}));

vi.mock('@/services/api/apiClient', async () => {
  const actual = await vi.importActual<typeof import('@/services/api/apiClient')>('@/services/api/apiClient');
  return {
    ...actual,
    getConfiguredApiClient: mockGetConfiguredApiClient,
  };
});

import { countTokensApi } from './tokenApi';

describe('countTokensApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetConfiguredApiClient.mockResolvedValue({
      models: {
        countTokens: mockCountTokens,
      },
    });
    mockCountTokens.mockResolvedValue({ totalTokens: 42 });
  });

  it('preserves mediaResolution without overriding apiVersion when counting tokens for per-part media inputs', async () => {
    await countTokensApi('key', 'gemini-3.1-pro-preview', [
      {
        inlineData: {
          mimeType: 'image/png',
          data: 'base64',
        },
        mediaResolution: { level: 'MEDIA_RESOLUTION_HIGH' },
        thoughtSignature: 'sig-1',
      } as unknown as Part,
    ]);

    expect(mockGetConfiguredApiClient).toHaveBeenCalledWith('key', { apiVersion: 'v1beta' });

    expect(mockCountTokens).toHaveBeenCalledWith({
      model: 'gemini-3.1-pro-preview',
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: 'image/png',
                data: 'base64',
              },
              mediaResolution: { level: 'MEDIA_RESOLUTION_HIGH' },
            },
          ],
        },
      ],
    });
  });

  it('omits generationConfig from countTokens requests for the Gemini Developer API', async () => {
    const config: CountTokensConfig = {
      systemInstruction: 'You are concise.',
      tools: [{ googleSearch: {} }],
      generationConfig: {
        thinkingConfig: {
          includeThoughts: true,
          thinkingBudget: 256,
        },
      },
    };

    await countTokensApi('key', 'gemini-3.1-pro-preview', [{ text: 'How many tokens?' } as Part], config);

    expect(mockCountTokens).toHaveBeenCalledWith({
      model: 'gemini-3.1-pro-preview',
      contents: [
        {
          parts: [{ text: 'How many tokens?' }],
        },
      ],
      config: {
        systemInstruction: 'You are concise.',
        tools: [{ googleSearch: {} }],
      },
    });
  });

  it('sends PDF pages, spreadsheet cells, and audio offsets through the real SDK serialization', async () => {
    const parts: ContentPart[] = [
      {
        inlineData: { mimeType: 'application/pdf', data: 'eA==' },
        documentMetadata: { startPage: 2, endPage: 4 },
        thoughtSignature: 'drop-me',
      },
      {
        inlineData: { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: 'eA==' },
        spreadsheetMetadata: { sheetIndex: 2, visibleCells: 'A1:B5' },
      },
      {
        inlineData: { mimeType: 'audio/wav', data: 'eA==' },
        audioMetadata: { startOffset: '10s', endOffset: '20s' },
      },
    ];
    const capture = vi.fn<typeof fetch>(async (input, init) => {
      const request = new Request(input, init);
      expect(new URL(request.url).pathname).toBe('/v1beta/models/gemini-4-pro:countTokens');
      const body = await request.json();
      expect(body.contents[0].parts).toMatchObject([
        { documentMetadata: { startPage: 2, endPage: 4 } },
        { spreadsheetMetadata: { sheetIndex: 2, visibleCells: 'A1:B5' } },
        { audioMetadata: { startOffset: '10s', endOffset: '20s' } },
      ]);
      expect(body.contents[0].parts[0]).not.toHaveProperty('thoughtSignature');
      return Response.json({ totalTokens: 42 });
    });
    const client = new GoogleGenAI({
      apiKey: 'local-test',
      httpOptions: { apiVersion: 'v1beta', fetch: capture },
    });
    mockGetConfiguredApiClient.mockResolvedValue(client);

    // The first SDK call rejects config unsupported by the Developer API.
    // The retry must retain the range metadata at the HTTP boundary.
    await expect(countTokensApi('key', 'gemini-4-pro', parts, { tools: [{ googleSearch: {} }] })).resolves.toBe(42);
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it('retries without config when Gemini Developer API rejects unsupported token-count parameters', async () => {
    mockCountTokens
      .mockRejectedValueOnce(new Error('tools parameter is not supported in Gemini API.'))
      .mockResolvedValueOnce({ totalTokens: 17 });

    await expect(
      countTokensApi('key', 'gemini-3.1-pro-preview', [{ text: 'How many tokens?' } as Part], {
        systemInstruction: 'You are concise.',
        tools: [{ googleSearch: {} }],
      }),
    ).resolves.toBe(17);

    expect(mockCountTokens).toHaveBeenNthCalledWith(1, {
      model: 'gemini-3.1-pro-preview',
      contents: [
        {
          parts: [{ text: 'How many tokens?' }],
        },
      ],
      config: {
        systemInstruction: 'You are concise.',
        tools: [{ googleSearch: {} }],
      },
    });

    expect(mockCountTokens).toHaveBeenNthCalledWith(2, {
      model: 'gemini-3.1-pro-preview',
      contents: [
        {
          parts: [{ text: 'How many tokens?' }],
        },
      ],
    });
  });

  it('falls back to plain-text contents when structured text counting returns INVALID_ARGUMENT', async () => {
    mockCountTokens
      .mockRejectedValueOnce(new Error('Request contains an invalid argument.'))
      .mockResolvedValueOnce({ totalTokens: 9 });

    await expect(countTokensApi('key', 'gemini-3-flash-preview', [{ text: 'screenshot' } as Part])).resolves.toBe(9);

    expect(mockCountTokens).toHaveBeenNthCalledWith(1, {
      model: 'gemini-3-flash-preview',
      contents: [
        {
          parts: [{ text: 'screenshot' }],
        },
      ],
    });

    expect(mockCountTokens).toHaveBeenNthCalledWith(2, {
      model: 'gemini-3-flash-preview',
      contents: 'screenshot',
    });
  });

  it('routes to direct Google API baseUrl when directGoogleApi option is enabled', async () => {
    await countTokensApi('key', 'gemini-3.7-flash', [{ text: 'count me' } as Part], undefined, {
      directGoogleApi: true,
    });

    expect(mockGetConfiguredApiClient).toHaveBeenCalledWith(
      'key',
      { apiVersion: 'v1beta' },
      {
        directGoogleApi: true,
      },
    );
  });
});
