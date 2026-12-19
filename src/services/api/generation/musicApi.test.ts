import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppSettings } from '@/test/data/factories';
import type { UploadedFile } from '@/types';
import { getClient } from '@/services/api/apiClient';
import { generateMusic } from './musicApi';

vi.mock('@/services/api/apiClient', () => ({ getClient: vi.fn() }));

const fetchMock = vi.fn<typeof fetch>();
const createInteraction = vi.fn();
const proxyBaseUrl = 'https://music-proxy.example.com';
const appSettings = createAppSettings({
  useCustomApiConfig: true,
  useApiProxy: true,
  apiProxyUrl: `${proxyBaseUrl}/v1beta`,
});

const generate = (settings = appSettings) =>
  generateMusic({
    apiKey: 'test-key',
    appSettings: settings,
    modelId: 'models/lyria-3-clip-preview',
    text: 'A short instrumental melody.',
    files: [],
    signal: new AbortController().signal,
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  vi.mocked(getClient).mockResolvedValue({ interactions: { create: createInteraction } } as unknown as Awaited<
    ReturnType<typeof getClient>
  >);
});

afterEach(() => vi.unstubAllGlobals());

describe('generateMusic', () => {
  it('requests audio from a Gemini proxy and finds the audio after the lyric part', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        candidates: [
          { content: { parts: [{ text: 'Lyrics' }, { inlineData: { data: 'AQID', mimeType: 'audio/mpeg' } }] } },
        ],
      }),
    );

    await expect(generate()).resolves.toEqual({ data: 'AQID', mimeType: 'audio/mpeg', text: 'Lyrics' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`${proxyBaseUrl}/v1beta/models/lyria-3-clip-preview:generateContent`);
    expect(JSON.parse(String(options?.body))).toEqual({
      contents: [{ role: 'user', parts: [{ text: 'A short instrumental melody.' }] }],
      generationConfig: { responseModalities: ['AUDIO'] },
    });
    expect(getClient).not.toHaveBeenCalled();
  });

  it('reports an upstream error returned inside an HTTP 200 response', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: { code: 502, message: 'RECITATION: prompt was filtered' } }),
    );

    await expect(generate()).rejects.toThrow('RECITATION: prompt was filtered');
    expect(getClient).not.toHaveBeenCalled();
  });

  it('uses Interactions directly with the Google Gemini endpoint', async () => {
    createInteraction.mockResolvedValueOnce({ status: 'completed', output_audio: { data: 'AQID' } });

    await expect(generate(createAppSettings())).resolves.toMatchObject({ data: 'AQID', mimeType: 'audio/mpeg' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(createInteraction).toHaveBeenCalledWith(
      { model: 'lyria-3-clip-preview', input: 'A short instrumental melody.' },
      expect.objectContaining({ retries: { strategy: 'none' } }),
    );
  });

  it('sends Lyria 4 audio references as audio input', async () => {
    createInteraction.mockResolvedValueOnce({ status: 'completed', output_audio: { data: 'AQID' } });
    const audioReference: UploadedFile = {
      id: 'audio-reference',
      name: 'instrumental-loop.wav',
      type: 'audio/wav',
      size: 3,
      rawFile: new Blob(['WAV'], { type: 'audio/wav' }),
    };

    await generateMusic({
      apiKey: 'test-key',
      appSettings: createAppSettings(),
      modelId: 'lyria-4',
      text: 'Build a full arrangement around this loop.',
      files: [audioReference],
      signal: new AbortController().signal,
    });

    expect(createInteraction).toHaveBeenCalledWith(
      {
        model: 'lyria-4',
        input: [
          { type: 'text', text: 'Build a full arrangement around this loop.' },
          { type: 'audio', data: 'V0FW', mime_type: 'audio/wav' },
        ],
      },
      expect.objectContaining({ retries: { strategy: 'none' } }),
    );
  });

  it('falls back to Interactions when a proxy rejects generateContent', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    createInteraction.mockResolvedValueOnce({
      status: 'completed',
      output_audio: { data: 'AQID', mime_type: 'audio/wav' },
      output_text: 'Lyrics',
    });

    await expect(generate()).resolves.toEqual({ data: 'AQID', mimeType: 'audio/wav', text: 'Lyrics' });
    expect(getClient).toHaveBeenCalledWith('test-key', proxyBaseUrl, { baseUrl: proxyBaseUrl, headers: {} });
  });
});
