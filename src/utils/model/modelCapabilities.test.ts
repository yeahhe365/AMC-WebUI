import { describe, expect, it } from 'vitest';
import { MODELS_SUPPORTING_RAW_MODE } from '@/constants/modelConfiguration';
import {
  bansModelTurnPrefill,
  getDefaultThinkingLevelForModel,
  getModelCapabilities,
  isDeepSeekReasoningModel,
  isGemini3Model,
  isGemini3ImageModel,
  isGemini4Model,
  isGeminiLive1Model,
  isImageGenerationModel,
  isLiveTranslateModel,
  isLiveTranscribeModel,
  isModernGeminiLiveModel,
  isQwenReasoningModel,
  isReasoningModel,
  isTranscribeModel,
  normalizeThinkingLevelForModel,
  shouldStripThinkingFromContext,
  supportsSearchMapsCombination,
} from './modelCapabilities';

describe('raw mode support', () => {
  it('includes Gemini Robotics-ER 2 and both Gemini 4 flagships', () => {
    expect(MODELS_SUPPORTING_RAW_MODE).toContain('gemini-robotics-er-2-preview');
    expect(MODELS_SUPPORTING_RAW_MODE).toContain('gemini-4-carbon');
    expect(MODELS_SUPPORTING_RAW_MODE).not.toContain('gemini-4-argon');
  });
});

describe('isGemini3Model', () => {
  it('returns false for empty string', () => {
    expect(isGemini3Model('')).toBe(false);
  });

  it('returns true for gemini-3-flash-preview', () => {
    expect(isGemini3Model('gemini-3-flash-preview')).toBe(true);
  });

  it('returns true for gemini-3.6-flash, gemini-3.7-flash, gemini-3.8-flash and gemini-3.5-flash-lite', () => {
    expect(isGemini3Model('gemini-3.6-flash')).toBe(true);
    expect(isGemini3Model('models/gemini-3.6-flash')).toBe(true);
    expect(isGemini3Model('gemini-3.7-flash')).toBe(true);
    expect(isGemini3Model('models/gemini-3.7-flash')).toBe(true);
    expect(isGemini3Model('gemini-3.8-flash')).toBe(true);
    expect(isGemini3Model('models/gemini-3.8-flash')).toBe(true);
    expect(isGemini3Model('gemini-3.5-flash-lite')).toBe(true);
    expect(isGemini3Model('models/gemini-3.5-flash-lite')).toBe(true);
    expect(isGemini3Model('gemini-4-argon')).toBe(true);
    expect(isGemini3Model('models/gemini-4-argon')).toBe(true);
    expect(isGemini4Model('gemini-4-argon')).toBe(true);
    expect(isGemini4Model('models/gemini-4-argon')).toBe(true);
    expect(isGemini4Model('gemini-3.8-flash')).toBe(false);
  });

  it('treats Gemini 4 Helium and Gemini Live 1 as current Gemini thinking models', () => {
    expect(isGemini3Model('gemini-helium')).toBe(true);
    expect(isGemini4Model('gemini-helium')).toBe(true);
    expect(isGemini3Model('gemini-live-1')).toBe(true);
    expect(isGeminiLive1Model('gemini-live-1')).toBe(true);
    expect(isModernGeminiLiveModel('gemini-live-1')).toBe(true);
    expect(bansModelTurnPrefill('gemini-helium')).toBe(true);
  });

  it('treats gemini-3.5-flash as a Gemini 3 model', () => {
    // Not in REQUIRED_THINKING_MODEL_IDS, so it used to fall through to the
    // 2.5-era branch and receive `thinkingBudget` instead of `thinkingLevel`.
    expect(isGemini3Model('gemini-3.5-flash')).toBe(true);
    expect(isGemini3Model('models/gemini-3.5-flash')).toBe(true);
  });

  it('returns false for the retired bare gemini-3-flash ID', () => {
    // Only gemini-3-flash-preview exists upstream; the bare stable ID is no
    // longer special-cased.
    expect(isGemini3Model('gemini-3-flash')).toBe(false);
    expect(isGemini3Model('models/gemini-3-flash')).toBe(false);
  });

  it('returns true for gemini-3-pro', () => {
    expect(isGemini3Model('gemini-3-pro-image')).toBe(true);
  });

  it('returns true for gemini-3.1-flash family ids', () => {
    expect(isGemini3Model('gemini-3.1-flash-image')).toBe(true);
    expect(isGemini3Model('gemini-3.5-flash-lite')).toBe(true);
  });

  it('returns true for models/ prefixed IDs', () => {
    expect(isGemini3Model('models/gemini-3-flash-preview')).toBe(true);
  });

  it('returns false for gemini-2.5-flash', () => {
    expect(isGemini3Model('gemini-2.5-flash')).toBe(false);
  });

  it('is case insensitive', () => {
    expect(isGemini3Model('Gemini-3-Flash-Preview')).toBe(true);
  });
});

describe('supportsSearchMapsCombination', () => {
  it('returns true for Gemini 3 models', () => {
    expect(supportsSearchMapsCombination('gemini-3.8-flash')).toBe(true);
    expect(supportsSearchMapsCombination('gemini-3.7-flash')).toBe(true);
    expect(supportsSearchMapsCombination('gemini-3.6-flash')).toBe(true);
    expect(supportsSearchMapsCombination('gemini-3.5-flash-lite')).toBe(true);
    expect(supportsSearchMapsCombination('gemini-3.1-pro-preview')).toBe(true);
    expect(supportsSearchMapsCombination('gemini-3-flash-preview')).toBe(true);
  });

  it('returns true for Gemini Robotics models', () => {
    expect(supportsSearchMapsCombination('gemini-robotics-er-2-preview')).toBe(true);
  });

  it('returns false for Gemini 2.5 and older models', () => {
    expect(supportsSearchMapsCombination('gemini-2.5-flash')).toBe(false);
    expect(supportsSearchMapsCombination('gemini-2.5-pro')).toBe(false);
  });

  it('returns false for Gemma and empty model IDs', () => {
    expect(supportsSearchMapsCombination('gemma-3-27b-it')).toBe(false);
    expect(supportsSearchMapsCombination('')).toBe(false);
    expect(supportsSearchMapsCombination(null)).toBe(false);
  });
});

describe('getModelCapabilities', () => {
  it('treats live models as live audio models', () => {
    expect(getModelCapabilities('gemini-3.8-live').isNativeAudioModel).toBe(true);
    expect(getModelCapabilities('gemini-3.8-live').isGemini38LiveModel).toBe(true);
    expect(getModelCapabilities('gemini-3.8-live-extended-thinking').isNativeAudioModel).toBe(true);
    expect(getModelCapabilities('gemini-3.8-live-extended-thinking').isGemini38LiveModel).toBe(true);
    expect(getModelCapabilities('gemini-3.8-live-extended-thinking').isGemini38LiveExtendedThinkingModel).toBe(true);
    expect(getModelCapabilities('gemini-3.8-live-extended-thinking').supportsMinimalThinkingLevel).toBe(false);
  });

  it('does not mark Gemini 3.8 Flash TTS as supporting thinking', () => {
    const capabilities = getModelCapabilities('gemini-3.8-flash-tts');

    expect(capabilities.isTtsModel).toBe(true);
    expect(capabilities.supportsThinkingLevel).toBe(false);
  });

  it('marks Gemini Robotics-ER 2 as supporting thinking levels', () => {
    const capabilities = getModelCapabilities('gemini-robotics-er-2-preview');

    expect(capabilities.supportsThinkingLevel).toBe(true);
    expect(capabilities.isGemini3).toBe(false);
  });

  it('marks Gemini 3 Flash Preview as supporting thinking levels', () => {
    const capabilities = getModelCapabilities('gemini-3-flash-preview');

    expect(capabilities.isGemini3).toBe(true);
    expect(capabilities.supportsThinkingLevel).toBe(true);
  });

  it('marks third-party reasoning models as supporting thinking levels', () => {
    expect(getModelCapabilities('gpt-5.6-sol').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('gpt-6.2-sol').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('gpt-6.2-astra').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('o4').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('o4-mini').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('o1').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('o3-mini').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('muse-spark-1.3-contributor').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('kimi-k3').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('claude-sonnet-5').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('claude-opus-5').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('claude-fable-5').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('glm-5.2').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('qwq-32b').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('qvq-72b-preview').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('deepseek-reasoner').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('deepseek-ai/DeepSeek-R1').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('deepseek-r1-distill-qwen-32b').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('r1-distill-llama-70b').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('deepseek-v4-pro').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('gpt-4o-mini').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('claude-haiku-4-5').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('qwen2.5-72b-instruct').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('gemma-4-31b-it').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('gemma-4-26b-a4b-it').supportsThinkingLevel).toBe(true);
  });

  describe('reasoning model identification', () => {
    it('identifies DeepSeek reasoning model families', () => {
      expect(isDeepSeekReasoningModel('deepseek-reasoner')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-r1')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-ai/DeepSeek-R1')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-r1-distill-qwen-32b')).toBe(true);
      expect(isDeepSeekReasoningModel('r1-distill-llama-70b')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-flash')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-v4-pro')).toBe(true);
      expect(isDeepSeekReasoningModel('deepseek-chat')).toBe(false);
      expect(isDeepSeekReasoningModel('deepseek-coder')).toBe(false);
    });

    it('identifies Qwen reasoning models', () => {
      expect(isQwenReasoningModel('qwq-32b')).toBe(true);
      expect(isQwenReasoningModel('qwq-32b-preview')).toBe(true);
      expect(isQwenReasoningModel('qwen/qwq-32b')).toBe(true);
      expect(isQwenReasoningModel('qvq-72b-preview')).toBe(true);
      expect(isQwenReasoningModel('qwen-qwq-32b')).toBe(true);
      expect(isQwenReasoningModel('qwen2.5-72b-thinking')).toBe(true);
      expect(isQwenReasoningModel('qwen2.5-72b-instruct')).toBe(false);
      expect(isQwenReasoningModel('qwen-plus')).toBe(false);
    });

    it('unifies reasoning model detection with isReasoningModel', () => {
      expect(isReasoningModel('o4')).toBe(true);
      expect(isReasoningModel('o4-mini')).toBe(true);
      expect(isReasoningModel('o1')).toBe(false);
      expect(isReasoningModel('o3-mini')).toBe(false);
      expect(isReasoningModel('gpt-5.6-sol')).toBe(true);
      expect(isReasoningModel('gpt-6.2-sol')).toBe(true);
      expect(isReasoningModel('openai/gpt-6.2-astra')).toBe(true);
      expect(isReasoningModel('deepseek-reasoner')).toBe(true);
      expect(isReasoningModel('qwq-32b')).toBe(true);
      expect(isReasoningModel('glm-5.2')).toBe(true);
      expect(isReasoningModel('kimi-k3')).toBe(true);
      expect(isReasoningModel('claude-sonnet-5')).toBe(true);
      expect(isReasoningModel('gpt-4o-mini')).toBe(false);
    });
  });

  it('exposes raw reasoning prefill support as a model capability', () => {
    expect(getModelCapabilities('gemini-3-flash-preview').supportsRawReasoningPrefill).toBe(true);
    expect(getModelCapabilities('gemini-3.6-flash').supportsRawReasoningPrefill).toBe(true);
    expect(getModelCapabilities('gemini-3.7-flash').supportsRawReasoningPrefill).toBe(true);
    expect(getModelCapabilities('gemini-3.8-flash').supportsRawReasoningPrefill).toBe(true);
    expect(getModelCapabilities('gemini-3.5-flash-lite').supportsRawReasoningPrefill).toBe(true);
    expect(getModelCapabilities('gemini-2.5-flash').supportsRawReasoningPrefill).toBe(false);
  });

  it('exposes interaction permissions so UI code does not branch on model families', () => {
    const textCapabilities = getModelCapabilities('gemini-3.1-pro-preview');
    const ttsCapabilities = getModelCapabilities('gemini-3.8-flash-tts');
    const liveCapabilities = getModelCapabilities('gemini-3.8-live');
    const geminiImageCapabilities = getModelCapabilities('gemini-3.1-flash-image');

    expect(textCapabilities.permissions).toMatchObject({
      canAcceptAttachments: true,
      canUseCodeExecution: true,
      canUseUrlContext: true,
      canGenerateSuggestions: true,
      requiresTextPrompt: false,
    });
    expect(ttsCapabilities.permissions).toMatchObject({
      canAcceptAttachments: false,
      canUseTools: false,
      canGenerateSuggestions: false,
      requiresTextPrompt: true,
    });
    expect(liveCapabilities.permissions).toMatchObject({
      canAcceptAttachments: false,
      canUseGoogleSearch: true,
      canUseLocalPython: true,
      canUseCodeExecution: false,
      canGenerateSuggestions: false,
      requiresTextPrompt: false,
    });
    expect(geminiImageCapabilities.permissions).toMatchObject({
      canAcceptAttachments: true,
      canUseGoogleSearch: true,
      canUseCodeExecution: false,
      canGenerateSuggestions: false,
      requiresTextPrompt: true,
    });
  });

  it('exposes the latest Gemini 3.1 Flash Image ratios and sizes', () => {
    const capabilities = getModelCapabilities('gemini-3.1-flash-image');

    expect(capabilities.isImageGenerationModel).toBe(true);
    expect(capabilities).not.toHaveProperty('isRealImagenModel');
    expect(capabilities).not.toHaveProperty('isImagenModel');
    expect(capabilities.supportedAspectRatios).toEqual(expect.arrayContaining(['1:4', '4:1', '1:8', '8:1']));
    expect(capabilities.supportedImageSizes).toEqual(expect.arrayContaining(['512', '1K', '2K', '4K']));
  });

  it('recognizes gemini-nano-banana-2.1 as an image model despite the renamed id', () => {
    // Google dropped "image" from the id in October 2026, which every
    // includes('image') check used to rely on.
    expect(isImageGenerationModel('gemini-nano-banana-2.1')).toBe(true);
    expect(isGemini3ImageModel('gemini-nano-banana-2.1')).toBe(true);

    const capabilities = getModelCapabilities('gemini-nano-banana-2.1');
    expect(capabilities.isImageGenerationModel).toBe(true);
    expect(capabilities.isGemini3ImageModel).toBe(true);
    expect(capabilities.supportsThinkingLevel).toBe(true);
    expect(capabilities.permissions).toMatchObject({
      canAcceptAttachments: true,
      canUseGoogleSearch: true,
      canUseCodeExecution: false,
      canGenerateSuggestions: false,
      requiresTextPrompt: true,
    });
  });

  it('gives gemini-nano-banana-2.1 its 14 documented ratios and 1K/2K/4K sizes', () => {
    const capabilities = getModelCapabilities('gemini-nano-banana-2.1');

    expect(capabilities.supportedAspectRatios).toEqual(expect.arrayContaining(['1:4', '4:1', '1:8', '8:1', '21:9']));
    expect(capabilities.supportedAspectRatios).not.toContain('Auto');
    expect(capabilities.supportedImageSizes).toEqual(['1K', '2K', '4K']);
  });
});

describe('getDefaultThinkingLevelForModel', () => {
  it('does not configure thinking levels for Gemini 3.8 Live', () => {
    expect(getModelCapabilities('gemini-3.8-live').supportsThinkingLevel).toBe(false);
  });

  it('defaults Gemini 3.1 Flash Image to MINIMAL', () => {
    expect(getDefaultThinkingLevelForModel('gemini-3.1-flash-image')).toBe('MINIMAL');
  });

  it('defaults gemini-nano-banana-2.1 to MEDIUM and keeps all three levels', () => {
    expect(getDefaultThinkingLevelForModel('gemini-nano-banana-2.1')).toBe('MEDIUM');
    // Unlike the 3.1 image models it is not clamped to the MINIMAL/HIGH pair.
    expect(normalizeThinkingLevelForModel('gemini-nano-banana-2.1', 'MEDIUM')).toBe('MEDIUM');
    expect(normalizeThinkingLevelForModel('gemini-nano-banana-2.1', 'HIGH')).toBe('HIGH');
    expect(normalizeThinkingLevelForModel('gemini-nano-banana-2.1', 'NONE')).toBe('MINIMAL');
  });

  it('defaults Gemini 3.8 Flash, 3.7 Flash and Robotics to MEDIUM per official API', () => {
    expect(getDefaultThinkingLevelForModel('gemini-3.8-flash')).toBe('MEDIUM');
    expect(getDefaultThinkingLevelForModel('gemini-3.7-flash')).toBe('MEDIUM');
    expect(getDefaultThinkingLevelForModel('gemini-robotics-er-2-preview')).toBe('MEDIUM');
  });

  it('keeps Gemini 4 compatibility ids at MEDIUM and rejects minimal thinking level', () => {
    for (const modelId of ['gemini-4-carbon', 'gemini-4-argon']) {
      expect(getDefaultThinkingLevelForModel(modelId)).toBe('MEDIUM');
      expect(getModelCapabilities(modelId).supportsMinimalThinkingLevel).toBe(false);
    }
  });

  it('defaults Gemini 3.5 Flash-Lite and Gemma 4 to MINIMAL per official API', () => {
    expect(getDefaultThinkingLevelForModel('gemini-3.5-flash-lite')).toBe('MINIMAL');
    expect(getDefaultThinkingLevelForModel('gemma-4-31b-it')).toBe('MINIMAL');
  });

  it('defaults Gemini 3.1 Pro to HIGH per official API', () => {
    expect(getDefaultThinkingLevelForModel('gemini-3.1-pro-preview')).toBe('HIGH');
  });

  it('keeps fallback thinking level for non-special models', () => {
    expect(getDefaultThinkingLevelForModel('gemini-2.5-flash', 'HIGH')).toBe('HIGH');
  });
});

describe('normalizeThinkingLevelForModel', () => {
  it('preserves Hydrogen extra-high thinking and defaults to high', () => {
    expect(normalizeThinkingLevelForModel('gemini-4-hydrogen', 'XHIGH')).toBe('XHIGH');
    expect(getDefaultThinkingLevelForModel('gemini-4-hydrogen')).toBe('HIGH');
  });

  it('keeps Helium minimal and extra-high thinking levels and defaults to high', () => {
    expect(getDefaultThinkingLevelForModel('gemini-helium')).toBe('HIGH');
    expect(getModelCapabilities('gemini-helium').supportsMinimalThinkingLevel).toBe(true);
    expect(normalizeThinkingLevelForModel('gemini-helium', 'MINIMAL')).toBe('MINIMAL');
    expect(normalizeThinkingLevelForModel('gemini-helium', 'XHIGH')).toBe('XHIGH');
    expect(normalizeThinkingLevelForModel('gemini-helium', 'NONE')).toBe('MINIMAL');
  });

  it('uses the modern live thinking range for Gemini Live 1', () => {
    const capabilities = getModelCapabilities('gemini-live-1');
    expect(capabilities.isNativeAudioModel).toBe(true);
    expect(capabilities.supportsThinkingLevel).toBe(true);
    expect(capabilities.supportsMinimalThinkingLevel).toBe(true);
    expect(getDefaultThinkingLevelForModel('gemini-live-1')).toBe('MINIMAL');
    expect(normalizeThinkingLevelForModel('gemini-live-1', 'XHIGH')).toBe('HIGH');
  });

  it('maps MINIMAL to LOW for Gemini 3 Pro text models', () => {
    expect(normalizeThinkingLevelForModel('gemini-3.1-pro-preview', 'MINIMAL')).toBe('LOW');
    expect(normalizeThinkingLevelForModel('models/gemini-3-pro-preview', 'MINIMAL')).toBe('LOW');
  });

  it('maps MINIMAL to LOW for gemini-3.7-flash, gemini-3.8-flash and gemini-4-argon, whose model cards reject minimal', () => {
    expect(normalizeThinkingLevelForModel('gemini-3.7-flash', 'MINIMAL')).toBe('LOW');
    expect(normalizeThinkingLevelForModel('gemini-3.8-flash', 'MINIMAL')).toBe('LOW');
    expect(normalizeThinkingLevelForModel('gemini-4-argon', 'MINIMAL')).toBe('LOW');
    expect(normalizeThinkingLevelForModel('models/gemini-4-argon', 'MINIMAL')).toBe('LOW');
  });

  it('normalizes unsupported levels to HIGH for Gemma 4 and Flash Image models', () => {
    expect(normalizeThinkingLevelForModel('gemma-4-31b-it', 'LOW')).toBe('HIGH');
    expect(normalizeThinkingLevelForModel('gemma-4-31b-it', 'MEDIUM')).toBe('HIGH');
    expect(normalizeThinkingLevelForModel('gemma-4-31b-it', 'NONE')).toBe('MINIMAL');
    expect(normalizeThinkingLevelForModel('gemini-3.1-flash-lite-image', 'LOW')).toBe('HIGH');
    expect(normalizeThinkingLevelForModel('gemini-3.1-flash-lite-image', 'MINIMAL')).toBe('MINIMAL');
  });

  it('keeps MINIMAL for Gemini 3 Flash models that support minimal', () => {
    expect(normalizeThinkingLevelForModel('gemini-3-flash-preview', 'MINIMAL')).toBe('MINIMAL');
    expect(normalizeThinkingLevelForModel('gemini-3.5-flash-lite', 'MINIMAL')).toBe('MINIMAL');
    expect(normalizeThinkingLevelForModel('gemini-3.6-flash', 'MINIMAL')).toBe('MINIMAL');
  });
});

describe('shouldStripThinkingFromContext', () => {
  it('defaults Gemma conversations to stripping thoughts from follow-up context', () => {
    expect(shouldStripThinkingFromContext('gemma-4-31b-it', false)).toBe(true);
  });

  it('keeps non-Gemma models unchanged when the user has not enabled stripping', () => {
    expect(shouldStripThinkingFromContext('gemini-3-flash-preview', false)).toBe(false);
  });

  it('honors the explicit strip toggle for non-Gemma models', () => {
    expect(shouldStripThinkingFromContext('gemini-3-flash-preview', true)).toBe(true);
  });

  it('forces no stripping when alwaysKeepThinkingInContext is true (overrides Gemma default)', () => {
    expect(shouldStripThinkingFromContext('gemma-4-31b-it', false, true)).toBe(false);
  });

  it('alwaysKeep wins over hideThinkingInContext', () => {
    expect(shouldStripThinkingFromContext('gemini-3-flash-preview', true, true)).toBe(false);
  });

  it('falls back to hide behavior when alwaysKeep is false', () => {
    expect(shouldStripThinkingFromContext('gemini-3-flash-preview', true, false)).toBe(true);
  });

  it('falls back to Gemma default when alwaysKeep is undefined', () => {
    expect(shouldStripThinkingFromContext('gemma-4-31b-it', false, undefined)).toBe(true);
  });
});

describe('isLiveTranslateModel', () => {
  it('returns false for empty string', () => {
    expect(isLiveTranslateModel('')).toBe(false);
  });

  it('returns true for the preview model id', () => {
    expect(isLiveTranslateModel('gemini-3.5-live-translate-preview')).toBe(true);
    expect(isLiveTranslateModel('models/gemini-3.5-live-translate-preview')).toBe(true);
  });

  it('returns false for unrelated models', () => {
    expect(isLiveTranslateModel('gemini-3.8-live')).toBe(false);
    expect(isLiveTranslateModel('gemini-3.6-flash')).toBe(false);
  });
});

describe('Live Translate model capabilities', () => {
  const capabilities = getModelCapabilities('gemini-3.5-live-translate-preview');

  it('is classified as a native audio model so it reuses the live infra', () => {
    expect(capabilities.isNativeAudioModel).toBe(true);
    expect(capabilities.permissions.canUseLiveControls).toBe(true);
    expect(capabilities.isLiveTranslate).toBe(true);
  });

  it('does not require a text prompt (audio-first)', () => {
    expect(capabilities.permissions.requiresTextPrompt).toBe(false);
  });
});

describe('isTranscribeModel', () => {
  it('returns false for empty string or general chat models', () => {
    expect(isTranscribeModel('')).toBe(false);
    expect(isTranscribeModel('gemini-3.8-flash')).toBe(false);
    expect(isTranscribeModel('gemini-3.7-flash')).toBe(false);
    expect(isTranscribeModel('gemini-3.5-flash-lite')).toBe(false);
  });

  it('returns true for dedicated transcribe models', () => {
    expect(isTranscribeModel('gemini-3.5-transcribe')).toBe(true);
    expect(isTranscribeModel('models/gemini-3.5-transcribe')).toBe(true);
    expect(isTranscribeModel('gemini-3.5-transcribe-live')).toBe(false);
  });

  it('identifies live transcribe models specifically', () => {
    expect(isLiveTranscribeModel('gemini-3.5-transcribe-live')).toBe(true);
    expect(isLiveTranscribeModel('gemini-3.5-transcribe')).toBe(false);
  });
});

describe('Gemini 3.5 Transcribe model capabilities', () => {
  const capabilities = getModelCapabilities('gemini-3.5-transcribe');

  it('is classified as a dedicated transcribe model', () => {
    expect(capabilities.isTranscribeModel).toBe(true);
    expect(capabilities.supportsThinkingLevel).toBe(false);
  });

  it('does not allow general text chat tools but allows attachments and marks as specialized', () => {
    expect(capabilities.permissions.canUseTools).toBe(false);
    expect(capabilities.permissions.canAcceptAttachments).toBe(true);
    expect(capabilities.permissions.canUseTokenCount).toBe(true);
    expect(capabilities.permissions.requiresTextPrompt).toBe(false);
  });
});

describe('specialized audio and image model capability constraints', () => {
  it('does not support thinking levels for gemini-3-pro-image but supports them for flash image', () => {
    expect(getModelCapabilities('gemini-3-pro-image').supportsThinkingLevel).toBe(false);
    expect(getModelCapabilities('gemini-3.1-flash-image').supportsThinkingLevel).toBe(true);
    expect(getModelCapabilities('gemini-3.1-flash-lite-image').supportsThinkingLevel).toBe(true);
  });

  it('restricts local python to live models that support function calling', () => {
    expect(getModelCapabilities('gemini-3.8-live').permissions.canUseLocalPython).toBe(true);
    expect(getModelCapabilities('gemini-3.5-live-translate-preview').permissions.canUseLocalPython).toBe(false);
    expect(getModelCapabilities('gemini-3.5-transcribe-live').permissions.canUseLocalPython).toBe(false);
  });

  it('restricts Google search to live models that support search grounding', () => {
    expect(getModelCapabilities('gemini-3.8-live').permissions.canUseGoogleSearch).toBe(true);
    expect(getModelCapabilities('gemini-3.5-live-translate-preview').permissions.canUseGoogleSearch).toBe(false);
    expect(getModelCapabilities('gemini-3.5-transcribe-live').permissions.canUseGoogleSearch).toBe(false);
  });
});
