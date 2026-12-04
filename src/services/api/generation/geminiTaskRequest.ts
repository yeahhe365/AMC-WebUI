import type { AppSettings, UploadedFile } from '@/types';
import { getServerAuthHeaders } from '@/services/api/apiAuthHeaders';
import {
  getGeminiApiBaseUrlForSettings,
  getNormalizedUpstreamBaseUrl,
  isGeminiProxyRelativePath,
  shouldAttachGeminiUpstreamHeader,
} from '@/services/api/geminiApiBaseUrl';
import { buildContentParts } from '@/utils/chat/builder';
import { readResponseErrorMessage } from '@/utils/errorMessage';
import { isAudioMimeType, isImageMimeType, isVideoMimeType } from '@/utils/file/fileTypeClassification';

export interface GeminiTaskCredentials {
  apiKey: string;
  appSettings: AppSettings;
}

export interface GeminiTaskInput extends GeminiTaskCredentials {
  modelId: string;
  text: string;
  files: UploadedFile[];
  signal: AbortSignal;
}

export class GeminiTaskHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const getGeminiTaskRouting = (settings: AppSettings) => ({
  base: getGeminiApiBaseUrlForSettings(settings),
  upstream: shouldAttachGeminiUpstreamHeader(settings) ? getNormalizedUpstreamBaseUrl(settings) : null,
});

const getGeminiTaskError = (error: unknown): string | undefined => {
  if (typeof error === 'string') return error || undefined;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message || undefined;
  }
  return undefined;
};

export const requestGeminiTask = async <T extends { error?: unknown }>(
  { appSettings, apiKey }: GeminiTaskCredentials,
  path: string,
  signal: AbortSignal,
  method: 'GET' | 'POST',
  body?: object,
): Promise<T> => {
  const { base, upstream } = getGeminiTaskRouting(appSettings);
  const response = await fetch(`${base}/v1beta/${path}`, {
    method,
    headers: {
      'x-goog-api-key': apiKey,
      ...(body && { 'content-type': 'application/json' }),
      ...(isGeminiProxyRelativePath(appSettings) && getServerAuthHeaders(appSettings.serverAccessPassword ?? null)),
      ...(upstream && { 'x-gemini-upstream-base-url': upstream }),
    },
    body: body && JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    throw new GeminiTaskHttpError(await readResponseErrorMessage(response, 'Gemini'), response.status);
  }
  const result = (await response.json()) as T;
  if (result?.error) throw new Error(getGeminiTaskError(result.error) || 'Gemini returned an error.');
  if (!result || typeof result !== 'object') throw new Error('Gemini returned an invalid response.');
  return result;
};

export const buildGeminiTaskInput = async (text: string, files: UploadedFile[]) => {
  if (files.length === 0) return text;

  const { contentParts } = await buildContentParts(text, files);
  return contentParts.map((part) => {
    if (part.text !== undefined) return { type: 'text', text: part.text };

    const mimeType = part.inlineData?.mimeType ?? part.fileData?.mimeType;
    const type = isImageMimeType(mimeType)
      ? 'image'
      : isAudioMimeType(mimeType)
        ? 'audio'
        : isVideoMimeType(mimeType)
          ? 'video'
          : 'document';
    const name = type === 'document' ? (part.inlineData?.displayName ?? part.fileData?.displayName) : undefined;
    return {
      type,
      mime_type: mimeType,
      name,
      ...(part.fileData ? { uri: part.fileData.fileUri } : { data: part.inlineData?.data }),
    };
  });
};
