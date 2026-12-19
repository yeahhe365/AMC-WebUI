import type { ApiUsageExactPricing, ApiUsageModalityTokenCount, ApiUsageRecord } from '@/services/db/dbService';
import { normalizeModelId } from '@/utils/model/modelId';

const TOKENS_PER_MILLION = 1_000_000;
/** Gemini 3.1 Pro applies higher per-token rates once combined prompt+cache tokens exceed this threshold. */
const PRO_MODEL_TIER_THRESHOLD_TOKENS = 200_000;

type ModalityRates = Partial<Record<'TEXT' | 'IMAGE' | 'AUDIO', number>>;

interface ScheduledModalityRates {
  effectiveAt: number;
  prompt: ModalityRates;
  cache?: ModalityRates;
  response: ModalityRates;
  tool?: ModalityRates;
}

interface ModalityPricing {
  prompt: ModalityRates;
  cache?: ModalityRates;
  response: ModalityRates;
  tool?: ModalityRates;
  thresholdTokens?: number;
  promptAboveThreshold?: ModalityRates;
  cacheAboveThreshold?: ModalityRates;
  responseAboveThreshold?: ModalityRates;
  toolAboveThreshold?: ModalityRates;
  scheduledRates?: ScheduledModalityRates[];
}

const MODALITY_TEXT_PRICING: Record<string, ModalityPricing | null> = {
  // Official Gemini 4 Hydrogen standard rates per million tokens.
  'gemini-4-hydrogen': {
    prompt: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
    cache: { TEXT: 0.075, IMAGE: 0.075, AUDIO: 0.075 },
    response: { TEXT: 7.5 },
    tool: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
  },
  // Official Gemini 4 Helium standard rates per million tokens.
  'gemini-helium': {
    prompt: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
    cache: { TEXT: 0.075, IMAGE: 0.075, AUDIO: 0.075 },
    response: { TEXT: 7.5 },
    tool: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
  },
  // Official Gemini Live 1 standard rates per million tokens.
  'gemini-live-1': {
    prompt: { TEXT: 0.75, IMAGE: 1, AUDIO: 3 },
    cache: { TEXT: 0.0375, IMAGE: 0.05, AUDIO: 0.15 },
    response: { TEXT: 4.5, AUDIO: 12 },
    tool: { TEXT: 0.75, IMAGE: 1, AUDIO: 3 },
  },
  'gemini-4-neon': {
    prompt: { TEXT: 3, IMAGE: 3, AUDIO: 3 },
    cache: { TEXT: 0.15, IMAGE: 0.15, AUDIO: 0.15 },
    response: { TEXT: 15 },
    tool: { TEXT: 3, IMAGE: 3, AUDIO: 3 },
  },
  // Official Gemini 4 Carbon pricing matches Argon: $2 input / $10 output /
  // $0.10 cache through 2026-11-30, then $4 / $20 / $0.20 from 2026-12-01.
  'gemini-4-carbon': {
    prompt: { TEXT: 2, IMAGE: 2, AUDIO: 2 },
    cache: { TEXT: 0.1, IMAGE: 0.1, AUDIO: 0.1 },
    response: { TEXT: 10 },
    tool: { TEXT: 2, IMAGE: 2, AUDIO: 2 },
    scheduledRates: [
      {
        effectiveAt: Date.UTC(2026, 11, 1),
        prompt: { TEXT: 4, IMAGE: 4, AUDIO: 4 },
        cache: { TEXT: 0.2, IMAGE: 0.2, AUDIO: 0.2 },
        response: { TEXT: 20 },
        tool: { TEXT: 4, IMAGE: 4, AUDIO: 4 },
      },
    ],
  },
  'gemini-4-argon': {
    prompt: { TEXT: 2, IMAGE: 2, AUDIO: 2 },
    cache: { TEXT: 0.1, IMAGE: 0.1, AUDIO: 0.1 },
    response: { TEXT: 10 },
    tool: { TEXT: 2, IMAGE: 2, AUDIO: 2 },
    scheduledRates: [
      {
        effectiveAt: Date.UTC(2026, 11, 1),
        prompt: { TEXT: 4, IMAGE: 4, AUDIO: 4 },
        cache: { TEXT: 0.2, IMAGE: 0.2, AUDIO: 0.2 },
        response: { TEXT: 20 },
        tool: { TEXT: 4, IMAGE: 4, AUDIO: 4 },
      },
    ],
  },
  'gemini-3-flash-preview': {
    prompt: { TEXT: 0.5, IMAGE: 0.5, AUDIO: 1 },
    cache: { TEXT: 0.05, IMAGE: 0.05, AUDIO: 0.1 },
    response: { TEXT: 3 },
    tool: { TEXT: 0.5, IMAGE: 0.5, AUDIO: 1 },
  },
  // Gemini 3.6 / 3.7 / 3.8 Flash share one published rate card: $0.75 input /
  // $3.75 output / $0.075 cache through 2026-12-31, then $1.50 / $7.50 / $0.15
  // from 2027-01-01. The introductory numbers are the base entry; the raise is
  // a scheduled rate, the same way the Gemini 4 models encode theirs. Billing
  // the future rate early doubles every Flash estimate.
  'gemini-3.6-flash': {
    prompt: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    cache: { TEXT: 0.075, IMAGE: 0.075, AUDIO: 0.075 },
    response: { TEXT: 3.75 },
    tool: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    scheduledRates: [
      {
        effectiveAt: Date.UTC(2027, 0, 1),
        prompt: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
        cache: { TEXT: 0.15, IMAGE: 0.15, AUDIO: 0.15 },
        response: { TEXT: 7.5 },
        tool: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
      },
    ],
  },
  // Mirrors Gemini 3.6 Flash: same published card.
  'gemini-3.7-flash': {
    prompt: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    cache: { TEXT: 0.075, IMAGE: 0.075, AUDIO: 0.075 },
    response: { TEXT: 3.75 },
    tool: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    scheduledRates: [
      {
        effectiveAt: Date.UTC(2027, 0, 1),
        prompt: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
        cache: { TEXT: 0.15, IMAGE: 0.15, AUDIO: 0.15 },
        response: { TEXT: 7.5 },
        tool: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
      },
    ],
  },
  // Mirrors Gemini 3.6 Flash: same published card.
  'gemini-3.8-flash': {
    prompt: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    cache: { TEXT: 0.075, IMAGE: 0.075, AUDIO: 0.075 },
    response: { TEXT: 3.75 },
    tool: { TEXT: 0.75, IMAGE: 0.75, AUDIO: 0.75 },
    scheduledRates: [
      {
        effectiveAt: Date.UTC(2027, 0, 1),
        prompt: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
        cache: { TEXT: 0.15, IMAGE: 0.15, AUDIO: 0.15 },
        response: { TEXT: 7.5 },
        tool: { TEXT: 1.5, IMAGE: 1.5, AUDIO: 1.5 },
      },
    ],
  },
  // Official Gemini API pricing (Standard): $0.30 input (all modalities) / $2.50 output / $0.03 cache.
  'gemini-3.5-flash-lite': {
    prompt: { TEXT: 0.3, IMAGE: 0.3, AUDIO: 0.3 },
    cache: { TEXT: 0.03, IMAGE: 0.03, AUDIO: 0.03 },
    response: { TEXT: 2.5 },
    tool: { TEXT: 0.3, IMAGE: 0.3, AUDIO: 0.3 },
  },
  'gemini-transcribe-1': {
    prompt: { AUDIO: 1.25 },
    response: { TEXT: 7.5 },
  },
  'gemini-transcribe-live-1': {
    prompt: { AUDIO: 2.5 },
    response: { TEXT: 15 },
  },
  // Gemini 3.5 Transcribe: $2.00 input (audio) / $12.00 output (text), or
  // $0.003 and $0.002 per minute. The previous numbers here ($0.30 / $2.50 /
  // $0.03) were Gemini 3.5 Flash-Lite's card, copied across by mistake, which
  // under-reported transcription cost by roughly 6x.
  // The published table has no context-caching row for this model, so `cache`
  // is intentionally absent: a record that carries cached tokens stays
  // unpriced instead of borrowing a rate nobody published.
  'gemini-3.5-transcribe': {
    prompt: { TEXT: 2, AUDIO: 2 },
    response: { TEXT: 12 },
    tool: { TEXT: 2, AUDIO: 2 },
  },
  'gemini-3.1-pro-preview': {
    prompt: { TEXT: 2 },
    cache: { TEXT: 0.2 },
    response: { TEXT: 12 },
    tool: { TEXT: 2 },
    thresholdTokens: PRO_MODEL_TIER_THRESHOLD_TOKENS,
    promptAboveThreshold: { TEXT: 4 },
    cacheAboveThreshold: { TEXT: 0.4 },
    responseAboveThreshold: { TEXT: 18 },
    toolAboveThreshold: { TEXT: 4 },
  },
  // The 2.5 generation is deprecated but still served until 2026-12-01, so
  // users are billed on it today. Without these entries the substring fallback
  // in estimateMessageCostUsd picked a newer model's card: 2.5 Flash was priced
  // as 3.8 Flash (5x high), 2.5 Flash-Lite as 3.5 Flash-Lite (6x high).
  'gemini-2.5-pro': {
    prompt: { TEXT: 1.25 },
    cache: { TEXT: 0.125 },
    response: { TEXT: 10 },
    tool: { TEXT: 1.25 },
    thresholdTokens: PRO_MODEL_TIER_THRESHOLD_TOKENS,
    promptAboveThreshold: { TEXT: 2.5 },
    cacheAboveThreshold: { TEXT: 0.25 },
    responseAboveThreshold: { TEXT: 15 },
    toolAboveThreshold: { TEXT: 2.5 },
  },
  // $0.30 text/image/video, $1.00 audio; output $2.50.
  'gemini-2.5-flash': {
    prompt: { TEXT: 0.3, IMAGE: 0.3, AUDIO: 1 },
    cache: { TEXT: 0.03, IMAGE: 0.03, AUDIO: 0.1 },
    response: { TEXT: 2.5 },
    tool: { TEXT: 0.3, IMAGE: 0.3, AUDIO: 1 },
  },
  // $0.10 text/image/video, $0.30 audio; output $0.40.
  'gemini-2.5-flash-lite': {
    prompt: { TEXT: 0.1, IMAGE: 0.1, AUDIO: 0.3 },
    cache: { TEXT: 0.01, IMAGE: 0.01, AUDIO: 0.03 },
    response: { TEXT: 0.4 },
    tool: { TEXT: 0.1, IMAGE: 0.1, AUDIO: 0.3 },
  },
};

// Usage records do not retain the provider or actual routed model, so a legacy
// ID after Google's cutover is insufficient evidence for an exact rate.
const hasAmbiguousLegacyRoute = (modelId: string, timestamp: number) =>
  timestamp >= Date.UTC(2026, 11, 1) && (modelId === 'gemini-2.5-pro' || modelId === 'gemini-2.5-flash');

const getScheduledRates = (pricing: ModalityPricing, timestamp: number): ScheduledModalityRates | undefined => {
  let effectiveRates: ScheduledModalityRates | undefined;
  for (const candidate of pricing.scheduledRates ?? []) {
    if (candidate.effectiveAt <= timestamp && (!effectiveRates || candidate.effectiveAt > effectiveRates.effectiveAt)) {
      effectiveRates = candidate;
    }
  }
  return effectiveRates;
};

const sumTokensByRate = (
  details: ApiUsageModalityTokenCount[] | undefined,
  rates: Partial<Record<'TEXT' | 'IMAGE' | 'AUDIO', number>> | undefined,
) => {
  if (!details || details.length === 0) {
    return 0;
  }

  if (!rates) {
    return null;
  }

  let total = 0;
  for (const detail of details) {
    const rate = rates[detail.modality];
    if (rate === undefined) {
      return null;
    }
    total += (detail.tokenCount / TOKENS_PER_MILLION) * rate;
  }
  return total;
};

const hasAnyDetails = (details: ApiUsageModalityTokenCount[] | undefined) =>
  Boolean(details && details.some((detail) => detail.tokenCount > 0));

const calculateFromExactPricing = (
  modelId: string,
  exactPricing: ApiUsageExactPricing,
  timestamp = Date.now(),
): number | null => {
  const normalizedModelId = normalizeModelId(modelId);
  if (hasAmbiguousLegacyRoute(normalizedModelId, timestamp)) return null;

  // Per-image Imagen pricing was removed with Imagen model support. Historical
  // image_generate usage records stay unpriced.
  if (exactPricing.requestKind === 'image_generate') {
    return null;
  }

  // 'tts' requestKind intentionally falls through to the modality table, which has
  // no TTS model entries — TTS pricing was removed and stays unavailable (see tests).
  const modalityPricing = MODALITY_TEXT_PRICING[normalizedModelId];
  if (!modalityPricing) {
    return null;
  }

  if (!hasAnyDetails(exactPricing.promptTokensDetails) || !hasAnyDetails(exactPricing.responseTokensDetails)) {
    return null;
  }

  const useAboveThreshold = ((): boolean => {
    if (modalityPricing.thresholdTokens === undefined) {
      return false;
    }

    const promptTokens =
      (exactPricing.promptTokensDetails?.reduce((sum, detail) => sum + detail.tokenCount, 0) ?? 0) +
      (exactPricing.cacheTokensDetails?.reduce((sum, detail) => sum + detail.tokenCount, 0) ?? 0);

    return promptTokens > modalityPricing.thresholdTokens;
  })();
  const scheduledRates = getScheduledRates(modalityPricing, timestamp);

  const promptRates =
    scheduledRates?.prompt ??
    (useAboveThreshold ? (modalityPricing.promptAboveThreshold ?? modalityPricing.prompt) : modalityPricing.prompt);
  const cacheRates =
    scheduledRates?.cache ??
    (useAboveThreshold ? (modalityPricing.cacheAboveThreshold ?? modalityPricing.cache) : modalityPricing.cache);
  const responseRates =
    scheduledRates?.response ??
    (useAboveThreshold
      ? (modalityPricing.responseAboveThreshold ?? modalityPricing.response)
      : modalityPricing.response);
  const toolRates =
    scheduledRates?.tool ??
    scheduledRates?.prompt ??
    (useAboveThreshold
      ? (modalityPricing.toolAboveThreshold ??
        modalityPricing.tool ??
        modalityPricing.promptAboveThreshold ??
        modalityPricing.prompt)
      : (modalityPricing.tool ?? modalityPricing.prompt));

  const promptCost = sumTokensByRate(exactPricing.promptTokensDetails, promptRates);
  const cacheCost = sumTokensByRate(exactPricing.cacheTokensDetails, cacheRates);
  const responseCost = sumTokensByRate(exactPricing.responseTokensDetails, responseRates);
  const toolCost = sumTokensByRate(exactPricing.toolUsePromptTokensDetails, toolRates);

  if (promptCost === null || cacheCost === null || responseCost === null || toolCost === null) {
    return null;
  }

  return promptCost + cacheCost + responseCost + toolCost;
};

export const calculateApiUsageRecordPriceUsd = (record: ApiUsageRecord): number | null => {
  const exactPricing = record.exactPricing;
  if (!exactPricing) {
    return null;
  }

  return calculateFromExactPricing(record.modelId, exactPricing, record.timestamp);
};

export const formatPriceUsd = (amount: number | null): string => {
  if (amount === null) {
    return '—';
  }

  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount >= 0.01 ? 2 : 4,
    maximumFractionDigits: amount >= 0.01 ? 2 : 4,
  });

  return formatter.format(amount);
};

const COST_DISPLAY_FLOOR = 0.0001;

export interface TokenCostStats {
  promptTokens?: number;
  completionTokens?: number;
  cachedPromptTokens?: number;
  toolUsePromptTokens?: number;
}

export const estimateMessageCostUsd = (modelId: string, tokens: TokenCostStats): number | null => {
  const normalized = normalizeModelId(modelId);
  if (hasAmbiguousLegacyRoute(normalized, Date.now())) return null;
  const promptTokens = tokens.promptTokens ?? 0;
  const completionTokens = tokens.completionTokens ?? 0;
  const cachedPromptTokens = tokens.cachedPromptTokens ?? 0;
  const toolUsePromptTokens = tokens.toolUsePromptTokens ?? 0;

  if (promptTokens === 0 && completionTokens === 0) {
    return null;
  }

  let modalityPricing = MODALITY_TEXT_PRICING[normalized];
  if (!modalityPricing) {
    if (normalized.includes('flash-lite')) {
      modalityPricing = MODALITY_TEXT_PRICING['gemini-3.5-flash-lite'];
    } else if (normalized.includes('pro')) {
      modalityPricing = MODALITY_TEXT_PRICING['gemini-3.1-pro-preview'];
    } else if (normalized.includes('flash')) {
      // Anchor the generic fallback on the current Flash generation instead of one
      // specific older id, so the fallback cannot lose its anchor when an older
      // generation goes away. 3.6 / 3.7 / 3.8 Flash share identical rates, so
      // moving the anchor changes no computed cost.
      modalityPricing = MODALITY_TEXT_PRICING['gemini-3.8-flash'];
    }
  }

  if (!modalityPricing) {
    return null;
  }

  const uncachedPrompt = Math.max(0, promptTokens - cachedPromptTokens);
  const useAboveThreshold = Boolean(
    modalityPricing.thresholdTokens !== undefined && promptTokens > modalityPricing.thresholdTokens,
  );
  const scheduledRates = getScheduledRates(modalityPricing, Date.now());

  const promptRates =
    scheduledRates?.prompt ?? (useAboveThreshold ? modalityPricing.promptAboveThreshold : modalityPricing.prompt);
  const promptRate =
    promptRates?.TEXT ?? modalityPricing.prompt.TEXT ?? promptRates?.AUDIO ?? modalityPricing.prompt.AUDIO ?? 1.5;
  const cacheRate =
    (scheduledRates?.cache ?? (useAboveThreshold ? modalityPricing.cacheAboveThreshold : modalityPricing.cache))
      ?.TEXT ??
    modalityPricing.cache?.TEXT ??
    0.15;
  const responseRate =
    (
      scheduledRates?.response ??
      (useAboveThreshold ? modalityPricing.responseAboveThreshold : modalityPricing.response)
    )?.TEXT ??
    modalityPricing.response?.TEXT ??
    7.5;
  const toolRate =
    (
      scheduledRates?.tool ??
      scheduledRates?.prompt ??
      (useAboveThreshold ? modalityPricing.toolAboveThreshold : modalityPricing.tool)
    )?.TEXT ??
    modalityPricing.tool?.TEXT ??
    promptRate;

  const cost =
    (uncachedPrompt / TOKENS_PER_MILLION) * promptRate +
    (cachedPromptTokens / TOKENS_PER_MILLION) * cacheRate +
    (completionTokens / TOKENS_PER_MILLION) * responseRate +
    (toolUsePromptTokens / TOKENS_PER_MILLION) * toolRate;

  return cost;
};

export const formatCostUsd = (amount: number | null): string => {
  if (amount === null || !Number.isFinite(amount)) {
    return '—';
  }

  if (amount > 0 && amount < COST_DISPLAY_FLOOR) {
    return '<$0.0001';
  }

  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount >= 0.01 ? 2 : 4,
    maximumFractionDigits: amount >= 0.01 ? 2 : 4,
  });

  return formatter.format(amount);
};
