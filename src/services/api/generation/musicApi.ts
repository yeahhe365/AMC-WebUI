import type { GenerateContentResponse } from '@google/genai';
import type { AppSettings, UploadedFile } from '@/types';
import { getServerAuthHeaders } from '@/services/api/apiAuthHeaders';
import { getClient } from '@/services/api/apiClient';
import {
  getGeminiApiBaseUrlForSettings,
  getNormalizedUpstreamBaseUrl,
  isGeminiProxyRelativePath,
  shouldAttachGeminiUpstreamHeader,
} from '@/services/api/geminiApiBaseUrl';
import { buildGeminiRequestPreviewUrl, DEFAULT_GEMINI_API_BASE_URL } from '@/utils/api/apiProxyUrl';
import { blobToBase64 } from '@/utils/file/fileEncoding';
import { isAudioMimeType, normalizeMimeType } from '@/utils/file/fileTypeClassification';
import { normalizeModelId } from '@/utils/model/modelId';
import { isLyria4Model } from '@/utils/model/modelCapabilities';

interface GenerateMusicParams {
  apiKey: string;
  appSettings: AppSettings;
  modelId: string;
  text: string;
  files: UploadedFile[];
  signal: AbortSignal;
}

interface MusicOutput {
  data: string;
  mimeType: string;
  text?: string;
}

type MusicProxyResponse = GenerateContentResponse & { error?: { message?: string } };

export const generateMusic = async ({
  apiKey,
  appSettings,
  modelId,
  text,
  files,
  signal,
}: GenerateMusicParams): Promise<MusicOutput> => {
  signal.throwIfAborted();
  const model = normalizeModelId(modelId);
  const isLyria4 = isLyria4Model(model);
  const references = await Promise.all(
    files.map(async (file) => {
      if (!(file.rawFile instanceof Blob)) {
        throw new Error(`Reference data for "${file.name}" is unavailable. Please attach it again.`);
      }
      return { data: await blobToBase64(file.rawFile), mimeType: file.type };
    }),
  );
  signal.throwIfAborted();

  const referenceParts = references.map((reference) => ({ inlineData: reference }));
  const baseUrl = getGeminiApiBaseUrlForSettings(appSettings);
  const upstream = shouldAttachGeminiUpstreamHeader(appSettings) ? getNormalizedUpstreamBaseUrl(appSettings) : null;
  const headers = {
    ...(isGeminiProxyRelativePath(appSettings) ? getServerAuthHeaders(appSettings.serverAccessPassword ?? null) : {}),
    ...(upstream ? { 'x-gemini-upstream-base-url': upstream } : {}),
  };

  if (baseUrl !== DEFAULT_GEMINI_API_BASE_URL && upstream !== DEFAULT_GEMINI_API_BASE_URL) {
    const response = await fetch(buildGeminiRequestPreviewUrl(baseUrl, encodeURIComponent(model), 'generateContent'), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [...(text ? [{ text }] : []), ...referenceParts],
          },
        ],
        generationConfig: { responseModalities: ['AUDIO'] },
      }),
      signal,
    });

    // Gemini behind a deployment proxy may still require the Interactions API.
    // Only try it when the first endpoint explicitly rejects the model or method.
    if (response.status !== 404 && response.status !== 405 && response.status !== 501) {
      const result = response.headers.get('content-type')?.includes('application/json')
        ? ((await response.json()) as MusicProxyResponse)
        : undefined;
      if (!response.ok || result?.error) {
        throw new Error(result?.error?.message || `Music request failed (HTTP ${response.status}).`);
      }

      const candidate = result?.candidates?.[0];
      const parts = candidate?.content?.parts ?? [];
      const audio = parts.find(
        (part) => part.inlineData?.data && isAudioMimeType(part.inlineData.mimeType),
      )?.inlineData;
      if (!audio?.data || !audio.mimeType) {
        const reason = result?.promptFeedback?.blockReason || candidate?.finishReason;
        throw new Error(
          reason && reason !== 'STOP' ? `Music generation ended with ${reason}.` : 'No music was returned.',
        );
      }
      return {
        data: audio.data,
        mimeType: normalizeMimeType(audio.mimeType),
        text: parts.flatMap((part) => (part.text ? [part.text] : [])).join('\n'),
      };
    }
    await response.body?.cancel();
  }

  const client = await getClient(apiKey, baseUrl, { baseUrl, headers });
  signal.throwIfAborted();
  const interaction = await client.interactions.create(
    {
      model,
      input: references.length
        ? [
            ...(text ? [{ type: 'text' as const, text }] : []),
            ...references.map(({ data, mimeType }) => ({
              type: isLyria4 ? ('audio' as const) : ('image' as const),
              data,
              mime_type: mimeType,
            })),
          ]
        : text,
    },
    { signal, retries: { strategy: 'none' } },
  );
  signal.throwIfAborted();
  if (interaction.status !== 'completed') {
    throw new Error(`Music generation did not complete (status: ${interaction.status ?? 'unknown'}).`);
  }

  const audio = interaction.output_audio;
  const mimeType = normalizeMimeType(audio?.mime_type || 'audio/mpeg');
  if (!audio?.data || !isAudioMimeType(mimeType)) {
    throw new Error('No music was returned.');
  }
  return { data: audio.data, mimeType, text: interaction.output_text || undefined };
};
