import type { AppSettings } from '@/types';
import {
  isServerManagedApiEnabledForProxyRequests,
  parseApiKeys,
  SERVER_MANAGED_API_KEY,
} from '@/utils/api/apiKeySelection';
import { getConfiguredApiClient } from './apiClient';

type GeminiProbeRouting = Pick<
  AppSettings,
  'useCustomApiConfig' | 'useApiProxy' | 'apiProxyUrl' | 'serverAccessPassword'
>;

export const getGeminiProbeCredentials = (
  settings: GeminiProbeRouting & Pick<AppSettings, 'apiKey' | 'serverManagedApi'>,
) => {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY || null;
  const configuredKeys = parseApiKeys(settings.useCustomApiConfig ? settings.apiKey : envKey);
  const canUseServerManagedKey = isServerManagedApiEnabledForProxyRequests(settings);
  return {
    keys: configuredKeys.length > 0 || !canUseServerManagedKey ? configuredKeys : [SERVER_MANAGED_API_KEY],
    hasEnvKey: Boolean(envKey),
    hasCustomKey: settings.useCustomApiConfig && configuredKeys.length > 0,
    canUseServerManagedKey,
  };
};

export async function probeGeminiTextModel(
  apiKey: string,
  modelId: string,
  settings: GeminiProbeRouting,
  signal: AbortSignal,
): Promise<void> {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(20_000)]);
  try {
    requestSignal.throwIfAborted();
    const ai = await getConfiguredApiClient(apiKey, undefined, { settings });
    requestSignal.throwIfAborted();
    await ai.models.generateContent({ model: modelId, contents: 'Hello', config: { abortSignal: requestSignal } });
    requestSignal.throwIfAborted();
  } catch (error) {
    requestSignal.throwIfAborted();
    throw error;
  }
}

export async function probeGeminiTextModelWithFallback(
  keys: string[],
  modelId: string,
  settings: GeminiProbeRouting,
  signal: AbortSignal,
): Promise<{ latencyMs: number; keyNumber?: number }> {
  let lastError: unknown;
  for (const [index, key] of keys.entries()) {
    const startTime = performance.now();
    try {
      await probeGeminiTextModel(key, modelId, settings, signal);
      return {
        latencyMs: Math.round(performance.now() - startTime),
        keyNumber: keys.length > 1 ? index + 1 : undefined,
      };
    } catch (error) {
      signal.throwIfAborted();
      lastError = error;
    }
  }
  throw lastError;
}

export const redactGeminiProbeMessage = (message: string, keys: string[], accessPassword?: string | null): string => {
  const secrets = [...keys, accessPassword?.trim()].filter((secret): secret is string => Boolean(secret));
  secrets.sort((a, b) => b.length - a.length);
  return secrets.reduce((text, secret) => text.replaceAll(secret, '•••'), message);
};
