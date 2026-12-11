import type { HttpOptions, Part } from '@google/genai';
import { isNanoBanana3Model } from '@/utils/model/modelCapabilities';

export type GeminiClientHttpOptions = Pick<HttpOptions, 'apiVersion' | 'baseUrl' | 'headers' | 'timeout'>;

// SDK 3.x defaults the Gemini Developer API to v1. AMC relies on v1beta-only
// surfaces such as Live, Files, Lyria and preview Gemini 4 models, so every SDK
// client keeps the previous API version unless a caller explicitly overrides it.
const GEMINI_API_VERSION = 'v1beta' as const;

export const withGeminiApiVersion = (httpOptions?: GeminiClientHttpOptions): GeminiClientHttpOptions => ({
  ...(httpOptions ?? {}),
  apiVersion: httpOptions?.apiVersion ?? GEMINI_API_VERSION,
});

// Gemini 4 long-decode / agentic turns can legitimately run far past the SDK's
// default timeout, so the whole Gemini 4 family gets the extended budget.
const GEMINI_4_REQUEST_TIMEOUT_MS = 20 * 60 * 1000;
const NANO_BANANA_3_REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

export const getModelRequestTimeoutMs = (modelId: string): number | undefined => {
  if (isNanoBanana3Model(modelId)) return NANO_BANANA_3_REQUEST_TIMEOUT_MS;
  return modelId.toLowerCase().includes('gemini-4-') ? GEMINI_4_REQUEST_TIMEOUT_MS : undefined;
};

// Per-part media resolution is supported in the standard v1beta API version used
// by the @google/genai SDK by default. No v1alpha override is needed.
export const getHttpOptionsForContents = (
  _contents: Array<{ parts?: Part[] }>,
): GeminiClientHttpOptions | undefined => {
  return withGeminiApiVersion();
};

// Merge an arbitrary set of extra HTTP headers (e.g. the stream-journal
// x-amc-job-id / x-amc-last-seq) into an existing httpOptions object without
// clobbering the apiVersion / baseUrl that media-resolution routing depends on.
export const withHttpOptionHeaders = (
  httpOptions: GeminiClientHttpOptions | undefined,
  headers?: Record<string, string>,
): GeminiClientHttpOptions | undefined => {
  if (!headers || Object.keys(headers).length === 0) {
    return httpOptions;
  }
  return {
    ...(httpOptions ?? {}),
    headers: { ...(httpOptions?.headers ?? {}), ...headers },
  };
};
