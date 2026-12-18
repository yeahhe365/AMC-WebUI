import { REQUIRED_THINKING_MODEL_IDS, MODELS_SUPPORTING_RAW_MODE } from '@/constants/modelConfiguration';
import type { NanoBanana3Mode, ThinkingLevel } from '@/types';
import { normalizeModelId } from './modelId';
import { getGeminiSpecializedMode } from './geminiSpecializedMode';

export const isGeminiHeliumModel = (modelId: string): boolean =>
  normalizeModelId(modelId).toLowerCase() === 'gemini-helium';

export const isGeminiLive1Model = (modelId: string): boolean =>
  normalizeModelId(modelId).toLowerCase() === 'gemini-live-1';

export const isGemini4Model = (modelId: string): boolean =>
  !!modelId && (modelId.toLowerCase().includes('gemini-4') || isGeminiHeliumModel(modelId));

export const isOmniVideoModel = (modelId: string): boolean =>
  normalizeModelId(modelId).toLowerCase() === 'gemini-omni-1.2-flash';

const MUSIC_MODEL_IDS = new Set(['lyria-4', 'lyria-3.5', 'lyria-3-clip-preview', 'lyria-3-pro-preview']);

export const isLyria4Model = (modelId: string): boolean => normalizeModelId(modelId).toLowerCase() === 'lyria-4';

export const isMusicGenerationModel = (modelId: string): boolean =>
  MUSIC_MODEL_IDS.has(normalizeModelId(modelId).toLowerCase());

export const isGemini3Model = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  if (lowerId.includes('transcribe')) return false;
  return (
    REQUIRED_THINKING_MODEL_IDS.some((model) => lowerId.includes(model)) ||
    isGeminiLive1Model(modelId) ||
    lowerId.includes('gemini-3-pro') ||
    lowerId.includes('gemini-3.1-flash') ||
    // 3.5 Flash shares the 3.x thinking surface with 3.5 Flash-Lite, but it is
    // not in REQUIRED_THINKING_MODEL_IDS, so without this it fell through to the
    // 2.5-era branch and was sent `thinkingBudget` instead of `thinkingLevel`.
    lowerId.includes('gemini-3.5-flash') ||
    lowerId.includes('gemini-4')
  );
};

export const isGemmaModel = (modelId: string): boolean => !!modelId && modelId.toLowerCase().includes('gemma');

export const isGeminiRoboticsModel = (modelId: string): boolean =>
  !!modelId && modelId.toLowerCase().includes('gemini-robotics-er');

/**
 * Gemini 3.5 Flash and later models support combining Grounding with Google Maps
 * with other built-in tools like Grounding with Google Search.
 */
export const supportsSearchMapsCombination = (modelId?: string | null): boolean => {
  if (!modelId) return false;
  return isGemini3Model(modelId) || isGeminiRoboticsModel(modelId);
};

/**
 * gemini-3.7-flash and gemini-3.8-flash have thinking levels low/medium/high
 * — minimal is not supported and returns an error per their model cards.
 * 3.5/3.6 Flash and 3.5 Flash-Lite do accept MINIMAL.
 */
const isGemini37Or38FlashModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  return lowerId.includes('gemini-3.7-flash') || lowerId.includes('gemini-3.8-flash');
};

export const isLiveTranslateModel = (modelId: string): boolean =>
  !!modelId && modelId.toLowerCase().includes('live-translate');

export const isLiveTranscribeModel = (modelId: string): boolean =>
  !!modelId && modelId.toLowerCase().includes('transcribe-live');

export const isTranscribeModel = (modelId: string): boolean =>
  !!modelId && modelId.toLowerCase().includes('transcribe') && !modelId.toLowerCase().includes('transcribe-live');

export const bansModelTurnPrefill = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  return (
    /gemini-3\.[6-9]/.test(lowerId) ||
    lowerId.includes('gemini-3.5-flash-lite') ||
    /gemini-[4-9]/.test(lowerId) ||
    isGeminiHeliumModel(modelId)
  );
};

const isNativeAudioModel = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  return (
    lowerId.includes('native-audio') ||
    lowerId.includes('-live') ||
    lowerId.includes('live-translate') ||
    lowerId.includes('transcribe-live')
  );
};

export const isGemini4LiveModel = (modelId: string): boolean =>
  normalizeModelId(modelId).toLowerCase() === 'gemini-4-live';

export const isModernGeminiLiveModel = (modelId: string): boolean =>
  isGemini4LiveModel(modelId) || isGeminiLive1Model(modelId);

export const isGemini4LiveTranslateModel = (modelId: string): boolean =>
  normalizeModelId(modelId).toLowerCase() === 'gemini-4-live-translate';

export const isGemini38LiveModel = (modelId: string): boolean => modelId.toLowerCase().includes('gemini-3.8-live');
const isGemini38LiveExtendedThinkingModel = (modelId: string): boolean =>
  modelId.toLowerCase().includes('live-extended-thinking');

const isGemini31FlashImageModel = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  // Covers both gemini-3.1-flash-image and gemini-3.1-flash-lite-image.
  return lowerId.includes('gemini-3.1-flash-image') || lowerId.includes('gemini-3.1-flash-lite-image');
};

const isGemini31FlashLiteImageModel = (modelId: string): boolean =>
  modelId.toLowerCase().includes('gemini-3.1-flash-lite-image');

/**
 * Google renamed the image family in October 2026: gemini-nano-banana-2.1 no
 * longer contains "image" in its id, so every `includes('image')` test missed it.
 */
export const isNanoBananaImageModel = (modelId: string): boolean => modelId.toLowerCase().includes('nano-banana');

export const isNanoBanana3Model = (modelId: string): boolean => normalizeModelId(modelId) === 'gemini-nano-banana-3';

const FLASH_IMAGE_ASPECT_RATIOS = [
  '1:1',
  '1:4',
  '1:8',
  '16:9',
  '9:16',
  '4:1',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '4:5',
  '5:4',
  '8:1',
  '21:9',
];

const isTtsModel = (modelId: string): boolean => modelId.toLowerCase().includes('tts');

export const isOpenAIGpt5FamilyModel = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  return (
    lowerId.startsWith('gpt-5') ||
    lowerId.includes('/gpt-5') ||
    lowerId.startsWith('gpt-6') ||
    lowerId.includes('/gpt-6')
  );
};

export const isDeepSeekReasoningModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  return (
    lowerId.includes('deepseek-r1') ||
    lowerId.includes('deepseek-reasoner') ||
    lowerId.includes('r1-distill') ||
    lowerId.includes('r1-zero') ||
    // `deepseek-v4` matches the retired v4-flash / v4-pro snapshots; `deepseek-flash`
    // is the renamed flash tier and thinks by default — the catalog says thinking: true
    // for it, so both paths have to agree.
    lowerId.includes('deepseek-v4') ||
    lowerId.includes('deepseek-flash') ||
    lowerId.includes('deepseek/r1') ||
    lowerId.includes('deepseek-ai/deepseek-r1')
  );
};

export const isQwenReasoningModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  return (
    lowerId.includes('qwq') ||
    lowerId.includes('qvq') ||
    (lowerId.includes('qwen') && (lowerId.includes('thinking') || lowerId.includes('reasoning')))
  );
};

export const isOpenAIReasoningModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  if (
    lowerId.startsWith('gpt-4') ||
    lowerId.startsWith('gpt-3') ||
    lowerId.includes('turbo') ||
    lowerId.startsWith('o1') ||
    lowerId.includes('/o1') ||
    lowerId.startsWith('o3') ||
    lowerId.includes('/o3')
  ) {
    return false;
  }
  return (
    lowerId.startsWith('o4') ||
    lowerId.includes('/o4') ||
    lowerId.startsWith('gpt-5') ||
    lowerId.includes('/gpt-5') ||
    lowerId.startsWith('gpt-6') ||
    lowerId.includes('/gpt-6') ||
    lowerId.startsWith('muse-') ||
    lowerId.includes('muse-') ||
    lowerId.includes('reasoner') ||
    lowerId.includes('thinking') ||
    isDeepSeekReasoningModel(modelId) ||
    isQwenReasoningModel(modelId)
  );
};

export const isGrokReasoningModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const lowerId = modelId.toLowerCase();
  return (
    lowerId.includes('grok-4.6') ||
    lowerId.includes('grok-4.7') ||
    lowerId.includes('grok-build') ||
    lowerId.includes('grok-4.20') ||
    lowerId.includes('grok-4.20-0309-reasoning') ||
    lowerId.includes('grok-420-reasoning') ||
    (lowerId.includes('grok') && (lowerId.includes('reasoning') || lowerId.includes('thinking')))
  );
};

export const isReasoningModel = (modelId: string): boolean => {
  if (!modelId) return false;
  return (
    isOpenAIReasoningModel(modelId) ||
    isOpenAIGpt5FamilyModel(modelId) ||
    isDeepSeekReasoningModel(modelId) ||
    isQwenReasoningModel(modelId) ||
    isGlmModel(modelId) ||
    isKimiK3Model(modelId) ||
    isAnthropicEffortModel(modelId) ||
    isAnthropicThinkingModel(modelId) ||
    isGrokReasoningModel(modelId)
  );
};

export const isKimiK3Model = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  return lowerId === 'kimi-k3' || lowerId.startsWith('kimi-k3-') || lowerId.includes('kimi-k3');
};

/**
 * Models that use adaptive thinking + output_config.effort.
 * Manual extended thinking (`thinking: { type: "enabled", budget_tokens }`) is rejected
 * on Claude Sonnet 5 / Opus 5 / Opus 4.8 / Fable 5 — use effort instead.
 */
export const isAnthropicEffortModel = (modelId: string): boolean => {
  const id = modelId.toLowerCase();
  if (/fable|mythos/.test(id)) {
    return true;
  }
  return (
    /claude-opus-5|claude-sonnet-5|claude-opus-4-[678]|claude-sonnet-4-6/.test(id) ||
    /opus-5|sonnet-5|opus-4\.[678]|sonnet-4\.6/.test(id)
  );
};

export const isAnthropicThinkingModel = (modelId: string): boolean => {
  if (!modelId) return false;
  const id = modelId.toLowerCase();
  return isAnthropicEffortModel(id) || /claude-3-7|claude-3\.7/.test(id);
};

/** GLM-5 series models use the OpenAI-compatible thinking parameter. */
export const isGlmModel = (modelId: string): boolean => modelId.toLowerCase().startsWith('glm-');

/**
 * Retired DeepSeek ids that predate thinking mode. DeepSeek's docs draw no
 * per-model split for the current ids — `deepseek-flash` and `deepseek-v4-pro`
 * both accept `thinking` — so the parameter is gated by excluding these legacy
 * names rather than by matching a version string (the flash tier was renamed
 * off `deepseek-v4-flash`, so a `v4` test silently stopped matching).
 */
export const isLegacyDeepSeekModel = (modelId: string): boolean => {
  const id = modelId.toLowerCase();
  return id.includes('deepseek-chat') || id.includes('deepseek-reasoner');
};

const supportsThinkingLevel = (modelId: string): boolean => {
  // GLM-5 series and specialized reasoning models support thinking.
  if (
    isGlmModel(modelId) ||
    isQwenReasoningModel(modelId) ||
    isDeepSeekReasoningModel(modelId) ||
    isGrokReasoningModel(modelId)
  ) {
    return true;
  }
  // Third-party reasoning controls mapped in openaiCompatibleMessages / openaiResponsesMessages / anthropicMessages.
  if (
    isOpenAIReasoningModel(modelId) ||
    isOpenAIGpt5FamilyModel(modelId) ||
    isKimiK3Model(modelId) ||
    isAnthropicEffortModel(modelId) ||
    isAnthropicThinkingModel(modelId)
  ) {
    return true;
  }
  if (isGemini31FlashImageModel(modelId) || isNanoBananaImageModel(modelId)) {
    return true;
  }
  if (isGemmaModel(modelId)) {
    return true;
  }
  return (
    !isTtsModel(modelId) &&
    !isLiveTranslateModel(modelId) &&
    !isTranscribeModel(modelId) &&
    !isImageGenerationModel(modelId) &&
    (isGemini3Model(modelId) || isGeminiRoboticsModel(modelId))
  );
};

/**
 * Checks whether the given model is a Gemini 3 native image-generation model.
 *
 * Only stable ids are listed. The two "-preview" image ids were shut down on
 * 2026-06-25, so a session that still points at one now fails with the
 * provider's own error instead of being handled as a live image model.
 */
export const isGemini3ImageModel = (modelId: string): boolean => {
  const norm = normalizeModelId(modelId);
  return (
    norm === 'gemini-3-pro-image' ||
    norm === 'gemini-3.1-flash-image' ||
    norm === 'gemini-3.1-flash-lite-image' ||
    norm.startsWith('gemini-nano-banana')
  );
};

export const supportsGeminiImageVideoReferences = (modelId: string): boolean =>
  isGemini31FlashImageModel(modelId) || normalizeModelId(modelId).startsWith('gemini-nano-banana');

export const supportsGeminiImageGoogleSearch = (modelId: string, imageMode?: NanoBanana3Mode): boolean =>
  isGemini3ImageModel(modelId) &&
  !isGemini31FlashLiteImageModel(modelId) &&
  !(isNanoBanana3Model(modelId) && imageMode === 'svg');

export const isImageGenerationModel = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  return lowerId.includes('image') || lowerId.includes('nano-banana');
};

export interface ModelInteractionPermissions {
  canAcceptAttachments: boolean;
  canUseTools: boolean;
  canUseGoogleSearch: boolean;
  canUseGoogleMaps: boolean;
  canUseDeepSearch: boolean;
  canUseCodeExecution: boolean;
  canUseLocalPython: boolean;
  canUseUrlContext: boolean;
  canUseTokenCount: boolean;
  canUseYouTubeUrl: boolean;
  canGenerateSuggestions: boolean;
  canUseVoiceInput: boolean;
  canUseLiveControls: boolean;
  requiresTextPrompt: boolean;
}

export interface ModelCapabilities {
  isGemini3: boolean;
  supportsRawReasoningPrefill: boolean;
  supportsThinkingLevel: boolean;
  isGemmaModel: boolean;
  isGemini3FlashModel: boolean;
  isGemini38LiveModel: boolean;
  isGemini38LiveExtendedThinkingModel: boolean;
  isGemini31FlashImageModel: boolean;
  isGeminiRoboticsModel: boolean;
  supportsMinimalThinkingLevel: boolean;
  isGemini3ImageModel: boolean;
  isImageGenerationModel: boolean;
  isMusicGenerationModel: boolean;
  isTtsModel: boolean;
  isTranscribeModel: boolean;
  isNativeAudioModel: boolean;
  isLiveTranslate: boolean;
  isLiveTranscribe: boolean;
  supportsBuiltInCustomToolCombination: boolean;
  supportsSearchMapsCombination: boolean;
  permissions: ModelInteractionPermissions;
  supportedAspectRatios?: string[];
  supportedImageSizes?: string[];
}

export const getModelCapabilities = (modelId: string, imageMode?: NanoBanana3Mode): ModelCapabilities => {
  const lowerId = modelId.toLowerCase();
  const isGemini3 = isGemini3Model(modelId);
  const specializedMode = getGeminiSpecializedMode(modelId);
  const supportsThinkingLevelSelection = !specializedMode && supportsThinkingLevel(modelId);
  const gemini3ImageModel = isGemini3ImageModel(modelId);
  const ttsModel = isTtsModel(modelId);
  const transcribeModel = isTranscribeModel(modelId);
  const nativeAudioModel = isNativeAudioModel(modelId);
  const flashModel = lowerId.includes('flash');
  const gemini3FlashModel = isGemini3 && flashModel;
  const gemini38LiveModel = isGemini38LiveModel(modelId);
  const gemini38LiveExtendedThinkingModel = isGemini38LiveExtendedThinkingModel(modelId);
  const roboticsModel = isGeminiRoboticsModel(modelId);
  const imageGenerationModel = isImageGenerationModel(modelId);
  const musicGenerationModel = isMusicGenerationModel(modelId);
  const omniVideoModel = isOmniVideoModel(modelId);
  const canUseTextChatTools =
    !nativeAudioModel &&
    !imageGenerationModel &&
    !ttsModel &&
    !transcribeModel &&
    !omniVideoModel &&
    !musicGenerationModel &&
    !specializedMode;
  const gemmaModel = isGemmaModel(modelId);
  // Gemma models on the Gemini API support no tools at all (no grounding, no
  // code execution) — tool toggles for them would only produce API 400s.
  const canUseSearchFamily =
    (canUseTextChatTools ||
      (nativeAudioModel && !isLiveTranslateModel(modelId) && !isLiveTranscribeModel(modelId)) ||
      supportsGeminiImageGoogleSearch(modelId, imageMode)) &&
    !gemmaModel;
  const permissions: ModelInteractionPermissions = {
    canAcceptAttachments: !ttsModel && !nativeAudioModel && specializedMode !== 'robotics-streaming',
    canUseTools: canUseTextChatTools || nativeAudioModel || gemini3ImageModel || imageGenerationModel,
    canUseGoogleSearch: canUseSearchFamily,
    // Maps grounding is documented for text Gemini 2.5/3 models only — not for
    // image-generation models, and the Live API never sends it.
    canUseGoogleMaps: canUseTextChatTools && !gemmaModel,
    canUseDeepSearch: canUseTextChatTools && !gemmaModel,
    canUseCodeExecution: canUseTextChatTools && !gemmaModel,
    // Local Python drives a function-declaration round-trip, so it needs the
    // same API function-calling support Gemma lacks. Live (native audio)
    // supports function calling, except for Live Translate and Transcribe Live.
    canUseLocalPython:
      (canUseTextChatTools && !gemmaModel) ||
      (nativeAudioModel && !isLiveTranslateModel(modelId) && !isLiveTranscribeModel(modelId)),
    canUseUrlContext: canUseTextChatTools && !gemmaModel,
    canUseTokenCount: !nativeAudioModel && !omniVideoModel && !specializedMode,
    canUseYouTubeUrl: canUseTextChatTools || supportsGeminiImageVideoReferences(modelId),
    canGenerateSuggestions: canUseTextChatTools,
    canUseVoiceInput: !nativeAudioModel && !imageGenerationModel && !ttsModel && !musicGenerationModel,
    canUseLiveControls: nativeAudioModel,
    requiresTextPrompt: ttsModel || imageGenerationModel || omniVideoModel || !!specializedMode,
  };

  let supportedAspectRatios: string[] | undefined;
  const nanoBanana3 = isNanoBanana3Model(modelId);
  if (nanoBanana3 || (isGemini31FlashImageModel(modelId) && !isGemini31FlashLiteImageModel(modelId))) {
    // Nano Banana 3 can match the reference image when aspectRatio is omitted.
    supportedAspectRatios = ['Auto', ...FLASH_IMAGE_ASPECT_RATIOS];
  } else if (isNanoBananaImageModel(modelId)) {
    supportedAspectRatios = [...FLASH_IMAGE_ASPECT_RATIOS];
  } else if (isGemini31FlashLiteImageModel(modelId)) {
    supportedAspectRatios = ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
  } else if (gemini3ImageModel) {
    supportedAspectRatios = ['Auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '4:5', '5:4', '21:9'];
  }

  let supportedImageSizes: string[] | undefined;
  if (nanoBanana3) {
    supportedImageSizes = ['1K', '2K', '4K', '8K'];
  } else if (isGemini31FlashLiteImageModel(modelId)) {
    // gemini-3.1-flash-lite-image: only 1K resolution
    supportedImageSizes = ['1K'];
  } else if (isGemini31FlashImageModel(modelId)) {
    supportedImageSizes = ['512', '1K', '2K', '4K'];
  } else if (gemini3ImageModel) {
    supportedImageSizes = ['1K', '2K', '4K'];
  }

  return {
    isGemini3,
    supportsRawReasoningPrefill: MODELS_SUPPORTING_RAW_MODE.some((model) => modelId.includes(model)),
    supportsThinkingLevel: supportsThinkingLevelSelection,
    isGemmaModel: isGemmaModel(modelId),
    isGemini3FlashModel: gemini3FlashModel,
    isGemini38LiveModel: gemini38LiveModel,
    isGemini38LiveExtendedThinkingModel: gemini38LiveExtendedThinkingModel,
    isGemini31FlashImageModel: isGemini31FlashImageModel(modelId),
    isGeminiRoboticsModel: roboticsModel,
    supportsMinimalThinkingLevel:
      isModernGeminiLiveModel(modelId) ||
      isGeminiHeliumModel(modelId) ||
      (!isGemini3ProTextModel(modelId) &&
        !isGemini37Or38FlashModel(modelId) &&
        !gemini38LiveExtendedThinkingModel &&
        !isGemini4Model(modelId)),
    isGemini3ImageModel: gemini3ImageModel,
    isImageGenerationModel: imageGenerationModel,
    isMusicGenerationModel: musicGenerationModel,
    isTtsModel: ttsModel,
    isTranscribeModel: transcribeModel,
    isNativeAudioModel: nativeAudioModel,
    isLiveTranslate: isLiveTranslateModel(modelId),
    isLiveTranscribe: isLiveTranscribeModel(modelId),
    supportsBuiltInCustomToolCombination: isGemini3,
    supportsSearchMapsCombination: !specializedMode && (isGemini3 || roboticsModel),
    permissions,
    supportedAspectRatios,
    supportedImageSizes,
  };
};

export const normalizeAspectRatioForModel = (modelId: string, aspectRatio?: string): string | undefined => {
  const supportedAspectRatios = getModelCapabilities(modelId).supportedAspectRatios;

  if (!supportedAspectRatios || supportedAspectRatios.length === 0) {
    return aspectRatio;
  }

  if (aspectRatio && supportedAspectRatios.includes(aspectRatio)) {
    return aspectRatio;
  }

  return supportedAspectRatios[0];
};

export const normalizeImageSizeForModel = (modelId: string, imageSize?: string): string | undefined => {
  const supportedImageSizes = getModelCapabilities(modelId).supportedImageSizes;

  if (!supportedImageSizes || supportedImageSizes.length === 0) {
    return undefined;
  }

  if (imageSize && supportedImageSizes.includes(imageSize)) {
    return imageSize;
  }

  return supportedImageSizes[0];
};

const isGemini3ProTextModel = (modelId: string): boolean => {
  const lowerId = modelId.toLowerCase();
  return lowerId.includes('gemini-3.1-pro') || (lowerId.includes('gemini-3-pro') && !lowerId.includes('image'));
};

export const getDefaultThinkingLevelForModel = (modelId: string, fallback?: ThinkingLevel): ThinkingLevel => {
  const lowerId = (modelId || '').toLowerCase();
  if (isGemini31FlashImageModel(modelId)) {
    return 'MINIMAL';
  }

  // Nano Banana 2.1 documents medium as its default thinking level.
  if (isNanoBananaImageModel(modelId)) {
    return 'MEDIUM';
  }

  if (isModernGeminiLiveModel(modelId)) return 'MINIMAL';

  if (lowerId.includes('gemini-4-hydrogen') || lowerId.includes('gemini-4-neon') || isGeminiHeliumModel(modelId)) {
    return 'HIGH';
  }

  if (isGemini4Model(modelId)) {
    return 'MEDIUM';
  }

  if (fallback !== undefined) {
    return fallback;
  }

  if (lowerId.includes('flash-lite') || isGemmaModel(modelId)) {
    return 'MINIMAL';
  }

  if (
    isGemini37Or38FlashModel(modelId) ||
    lowerId.includes('gemini-3.5-flash') ||
    lowerId.includes('gemini-3.6-flash') ||
    isGeminiRoboticsModel(modelId)
  ) {
    return 'MEDIUM';
  }

  return 'HIGH';
};

export const normalizeThinkingLevelForModel = (
  modelId: string,
  thinkingLevel: ThinkingLevel | undefined,
  fallback?: ThinkingLevel,
): ThinkingLevel => {
  const resolvedLevel =
    thinkingLevel ??
    fallback ??
    (isGemini4Model(modelId) || isModernGeminiLiveModel(modelId) ? getDefaultThinkingLevelForModel(modelId) : 'HIGH');

  if (isModernGeminiLiveModel(modelId)) {
    if (resolvedLevel === 'NONE') return 'MINIMAL';
    if (resolvedLevel === 'XHIGH' || resolvedLevel === 'MAX') return 'HIGH';
    return resolvedLevel;
  }

  // Both families reject MINIMAL with an API error per their model cards.
  if (
    (resolvedLevel === 'MINIMAL' || resolvedLevel === 'NONE') &&
    (isGemini3ProTextModel(modelId) ||
      isGemini37Or38FlashModel(modelId) ||
      (isGemini4Model(modelId) && !isGeminiHeliumModel(modelId)))
  ) {
    return 'LOW';
  }

  // Nano Banana 2.1 accepts minimal / medium / high; NONE is not a valid level.
  if (isNanoBananaImageModel(modelId)) {
    if (resolvedLevel === 'NONE') return 'MINIMAL';
    return resolvedLevel === 'XHIGH' || resolvedLevel === 'MAX' ? 'HIGH' : resolvedLevel;
  }

  // Gemma and Flash Image only accept MINIMAL and HIGH in the Gemini API.
  if (isGemmaModel(modelId) || isGemini31FlashImageModel(modelId)) {
    if (resolvedLevel === 'NONE' || resolvedLevel === 'MINIMAL') {
      return 'MINIMAL';
    }
    return 'HIGH';
  }

  if (isGemini3Model(modelId) || isGeminiRoboticsModel(modelId)) {
    if (resolvedLevel === 'NONE') {
      return 'MINIMAL';
    }
    if (
      (modelId.toLowerCase().includes('gemini-4-hydrogen') ||
        modelId.toLowerCase().includes('gemini-4-neon') ||
        isGeminiHeliumModel(modelId)) &&
      (resolvedLevel === 'XHIGH' || resolvedLevel === 'MAX')
    ) {
      return 'XHIGH';
    }
    if (resolvedLevel === 'XHIGH' || resolvedLevel === 'MAX') {
      return 'HIGH';
    }
  }

  return resolvedLevel;
};

export const shouldStripThinkingFromContext = (
  modelId: string,
  hideThinkingInContext?: boolean,
  alwaysKeepThinkingInContext?: boolean,
): boolean => {
  // "Always keep" wins outright — it must override both the hide toggle and the
  // Gemma default so the full thinking text can be injected back into context.
  if (alwaysKeepThinkingInContext) {
    return false;
  }

  if (hideThinkingInContext) {
    return true;
  }

  return isGemmaModel(modelId);
};
