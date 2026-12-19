import { describe, expect, it } from 'vitest';
import { getModelSpecification, formatThinkingLevelSpec } from './modelSpecifications';
import type { ModelOption } from '@/types';
import { getTranslator } from '@/i18n/coreTranslations';

describe('modelSpecifications', () => {
  it('describes Gemini 4 Hydrogen capabilities and thinking levels', () => {
    const spec = getModelSpecification({ id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' });
    expect(spec.contextWindow).toContain('1M');
    expect(spec.maxOutput).toContain('65,536');
    expect(spec.thinkingLevelSpec).toMatchObject({ min: 'LOW', max: 'XHIGH', defaultLevel: 'HIGH' });
    expect(spec.modalities.map((modality) => modality.id)).toEqual(
      expect.arrayContaining(['vision', 'audio', 'video']),
    );
  });

  it('describes Gemini 4 Helium capabilities and all five thinking levels', () => {
    const spec = getModelSpecification({ id: 'gemini-helium', name: 'Gemini 4 Helium' });
    expect(spec.contextWindow).toContain('1M');
    expect(spec.maxOutput).toContain('65,536');
    expect(spec.thinkingLevelSpec).toMatchObject({ min: 'MINIMAL', max: 'XHIGH', defaultLevel: 'HIGH' });
    expect(spec.descriptionKey).toBe('modelDescGeminiHelium');
    expect(spec.modalities.map((modality) => modality.id)).toEqual(
      expect.arrayContaining(['vision', 'audio', 'video']),
    );
  });

  it('describes Gemini Live 1 as a modern Live model without PDF support', () => {
    const spec = getModelSpecification({ id: 'gemini-live-1', name: 'Gemini Live 1' });
    expect(spec.contextWindow).toBe('131,072 (128K)');
    expect(spec.maxOutput).toBe('65,536 (64K)');
    expect(spec.thinkingLevelSpec).toMatchObject({ min: 'MINIMAL', max: 'HIGH', defaultLevel: 'MINIMAL' });
    expect(spec.modalities.map((modality) => modality.id)).toEqual(
      expect.arrayContaining(['vision', 'audio', 'video']),
    );
    expect(spec.capabilities.some((capability) => capability.id === 'pdf')).toBe(false);
  });

  it('describes Gemini Decision 2 multimodal input and context window', () => {
    const spec = getModelSpecification({ id: 'gemini-decision-2', name: 'Gemini Decision 2' });
    expect(spec.contextWindow).toContain('262,144');
    expect(spec.modalities.map((modality) => modality.id)).toEqual(
      expect.arrayContaining(['vision', 'audio', 'video']),
    );
    expect(spec.capabilities.some((capability) => capability.id === 'pdf')).toBe(true);
    expect(spec.thinkingLevelSpec).toBeUndefined();
  });

  it('resolves specifications for Gemini 3.1 Pro text model', () => {
    const model: ModelOption = {
      id: 'gemini-3.1-pro-preview',
      name: 'Gemini 3.1 Pro Preview',
    };

    const spec = getModelSpecification(model);
    expect(spec.providerDisplayName).toBe('Google Gemini');
    expect(spec.contextWindow).toContain('1M');
    expect(spec.maxOutput).toContain('64K');
    expect(spec.isReasoning).toBe(true);
    expect(spec.isMultimodalVision).toBe(true);
    expect(spec.isToolSupported).toBe(true);
    expect(spec.thinkingLevelRange).toBe('Low ~ High (默认 High)');
    expect(spec.thinkingBudgetRange).toBeUndefined();
    expect(spec.capabilities.some((c) => c.id === 'reasoning')).toBe(true);
    expect(spec.capabilities.some((c) => c.id === 'vision')).toBe(true);
    expect(spec.capabilities.some((c) => c.id === 'tools')).toBe(true);
  });

  it('resolves specifications for Gemini 3.8 Flash', () => {
    const model: ModelOption = {
      id: 'gemini-3.8-flash',
      name: 'Gemini 3.8 Flash',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('1M');
    expect(spec.maxOutput).toContain('64K');
    expect(spec.isReasoning).toBe(true);
    expect(spec.thinkingLevelRange).toBe('Low ~ High (默认 Medium)');
    expect(spec.thinkingBudgetRange).toBeUndefined();
    expect(spec.capabilities.some((c) => c.id === 'reasoning')).toBe(true);
  });

  it('resolves specifications for Gemini 3.5 Flash-Lite', () => {
    const model: ModelOption = {
      id: 'gemini-3.5-flash-lite',
      name: 'Gemini 3.5 Flash-Lite',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('1M');
    expect(spec.maxOutput).toContain('64K');
    expect(spec.thinkingLevelRange).toBe('Minimal ~ High (默认 Minimal)');
    expect(spec.thinkingBudgetRange).toBeUndefined();
  });

  it('resolves specifications for Gemini Robotics-ER 2', () => {
    const model: ModelOption = {
      id: 'gemini-robotics-er-2-preview',
      name: 'Gemini Robotics-ER 2',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('128K');
    expect(spec.maxOutput).toContain('64K');
    expect(spec.thinkingLevelRange).toBe('Minimal ~ High (推荐 Medium)');
    expect(spec.thinkingLevelSpec).toMatchObject({ min: 'MINIMAL', max: 'HIGH', defaultLevel: 'MEDIUM' });
    expect(spec.thinkingBudgetRange).toBeUndefined();
  });

  it('resolves specifications for both Live Translate models at 16K context / 32K output', () => {
    for (const modelId of ['gemini-4-live-translate', 'gemini-3.5-live-translate-preview']) {
      const spec = getModelSpecification({ id: modelId, name: modelId });
      expect(spec.contextWindow, modelId).toBe('16,384 (16K)');
      expect(spec.maxOutput, modelId).toBe('32,768 (32K)');
      expect(spec.thinkingLevelRange, modelId).toBeUndefined();
      expect(spec.thinkingLevelSpec, modelId).toBeUndefined();
    }
  });

  it('shows only the text streaming capabilities available in the Robotics chat integration', () => {
    const spec = getModelSpecification({
      id: 'gemini-robotics-er-2-streaming-preview',
      name: 'Gemini Robotics-ER 2 Streaming',
    });
    expect(spec.descriptionKey).toBe('modelDescGeminiRoboticsStreaming');
    expect(spec.modalities).toEqual([]);
    expect(spec.thinkingLevelSpec).toBeUndefined();
    expect(spec.thinkingLevelRange).toBeUndefined();
    expect(spec.isToolSupported).toBe(false);
  });

  it('resolves specifications for Gemini 3.8 Live', () => {
    const model: ModelOption = {
      id: 'gemini-3.8-live',
      name: 'Gemini 3.8 Live',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('128K');
    expect(spec.maxOutput).toContain('64K');
    expect(spec.thinkingLevelRange).toBeUndefined();
    expect(spec.thinkingBudgetRange).toBeUndefined();
  });

  it('resolves specifications for Gemini 3.8 Flash TTS (no thinking)', () => {
    const model: ModelOption = {
      id: 'gemini-3.8-flash-tts',
      name: 'Gemini 3.8 Flash TTS',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('8K');
    expect(spec.maxOutput).toContain('16K');
    expect(spec.thinkingLevelRange).toBeUndefined();
    expect(spec.thinkingBudgetRange).toBeUndefined();
    expect(spec.capabilities.some((c) => c.id === 'reasoning')).toBe(false);
  });

  it('resolves specifications for Image models (Nano Banana series)', () => {
    const flashImage = getModelSpecification({ id: 'gemini-3.1-flash-image', name: 'Nano Banana 2' });
    expect(flashImage.contextWindow).toBe('65,536 (64K)');
    expect(flashImage.maxOutput).toBe('65,536 (64K)');
    expect(flashImage.thinkingLevelRange).toBe('Minimal / High (默认 Minimal)');
    expect(flashImage.thinkingBudgetRange).toBeUndefined();

    const liteImage = getModelSpecification({ id: 'gemini-3.1-flash-lite-image', name: 'Nano Banana 2 Lite' });
    expect(liteImage.contextWindow).toBe('65,536 (64K)');
    expect(liteImage.maxOutput).toBe('65,536 (64K)');
    expect(liteImage.thinkingLevelRange).toBe('Minimal / High (默认 Minimal)');
    expect(liteImage.thinkingBudgetRange).toBeUndefined();

    const proImage = getModelSpecification({ id: 'gemini-3-pro-image', name: 'Nano Banana Pro' });
    expect(proImage.contextWindow).toBe('131,072 (128K)');
    expect(proImage.maxOutput).toBe('32,768 (32K)');
    expect(proImage.thinkingLevelRange).toBe('内置思考（不可调节）');
    expect(proImage.thinkingBudgetRange).toBeUndefined();
  });

  it('advertises video input for the image models whose cards document it', () => {
    const modalityIds = (modelId: string) =>
      getModelSpecification({ id: modelId, name: modelId }).modalities.map((modality) => modality.id);

    // Text, image, video and PDF in; Gemini 3 Pro Image takes image and text only.
    for (const modelId of ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-nano-banana-2.1']) {
      expect(modalityIds(modelId), modelId).toEqual(['vision', 'video']);
    }

    expect(modalityIds('gemini-3-pro-image')).toEqual(['vision']);
  });

  it('resolves specifications for Nano Banana 2.1, whose id no longer says "image"', () => {
    const spec = getModelSpecification({ id: 'gemini-nano-banana-2.1', name: 'Nano Banana 2.1' });

    expect(spec.contextWindow).toBe('65,536 (64K)');
    expect(spec.maxOutput).toBe('65,536 (64K)');
    // minimal / medium (default) / high, unlike the two-level 3.1 image models.
    expect(spec.thinkingLevelRange).toContain('Minimal');
    expect(spec.thinkingLevelRange).toContain('Medium');
    expect(spec.thinkingLevelRange).toContain('High');
    expect(spec.thinkingBudgetRange).toBeUndefined();
    // Nano Banana 2.1 takes PDF input.
    expect(spec.capabilities.some((c) => c.id === 'pdf')).toBe(true);
  });

  it('shows Nano Banana 3 output limits and supported reference media', () => {
    const spec = getModelSpecification({ id: 'models/gemini-nano-banana-3', name: 'Nano Banana 3' });

    expect(spec.contextWindow).toContain((131_072).toLocaleString());
    expect(spec.maxOutput).toContain((65_536).toLocaleString());
    expect(spec.modalities.map(({ id }) => id)).toEqual(['vision', 'video']);
    expect(spec.capabilities.some(({ id }) => id === 'pdf')).toBe(false);
    expect(spec.isReasoning).toBe(true);
    expect(spec.isToolSupported).toBe(false);
  });

  it('resolves input modalities (vision, audio, video) and pdf capability for multimodal models', () => {
    const flashModel = getModelSpecification({ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' });
    expect(flashModel.modalities.map((m) => m.id)).toEqual(['vision', 'audio', 'video']);
    expect(flashModel.capabilities.some((c) => c.id === 'pdf')).toBe(true);

    const deepseekModel = getModelSpecification({ id: 'deepseek-reasoner', name: 'DeepSeek R1' });
    expect(deepseekModel.modalities).toEqual([]);
    expect(deepseekModel.capabilities.some((c) => c.id === 'pdf')).toBe(false);
  });

  it('resolves specifications for Gemma 4 models with reasoning', () => {
    const model: ModelOption = {
      id: 'gemma-4-31b-it',
      name: 'Gemma 4 31B IT',
    };

    const spec = getModelSpecification(model);
    expect(spec.contextWindow).toContain('256K');
    expect(spec.maxOutput).toContain('8K');
    expect(spec.isReasoning).toBe(true);
    expect(spec.thinkingLevelRange).toBe('Minimal / High (默认 Minimal)');
    expect(spec.thinkingBudgetRange).toBeUndefined();
    expect(spec.capabilities.some((c) => c.id === 'reasoning')).toBe(true);
  });

  it('resolves specifications for Claude 3.7 Sonnet with budget range', () => {
    const model: ModelOption = {
      id: 'claude-3-7-sonnet-20250219',
      name: 'Claude 3.7 Sonnet',
      templateId: 'anthropic',
    };

    const spec = getModelSpecification(model);
    expect(spec.providerDisplayName).toBe('Anthropic');
    expect(spec.contextWindow).toContain('200K');
    expect(spec.isReasoning).toBe(true);
    expect(spec.isMultimodalVision).toBe(true);
    expect(spec.thinkingBudgetRange).toBe('1,024 ~ 64,000');
    expect(spec.thinkingLevelRange).toBeUndefined();
  });

  it('resolves specifications for DeepSeek R1', () => {
    const model: ModelOption = {
      id: 'deepseek-reasoner',
      name: 'DeepSeek R1',
      templateId: 'deepseek',
    };

    const spec = getModelSpecification(model);
    expect(spec.providerDisplayName).toBe('DeepSeek');
    expect(spec.isReasoning).toBe(true);
    expect(spec.capabilities.some((c) => c.id === 'reasoning')).toBe(true);
  });

  it('resolves specifications for latest OpenAI GPT-5 and o4 models', () => {
    const gpt5Model: ModelOption = {
      id: 'gpt-5.6-sol',
      name: 'GPT-5.6 Sol',
    };
    const gpt5Spec = getModelSpecification(gpt5Model);
    expect(gpt5Spec.providerDisplayName).toBe('OpenAI');
    expect(gpt5Spec.contextWindow).toContain('200K');
    expect(gpt5Spec.maxOutput).toContain('100K');
    expect(gpt5Spec.isReasoning).toBe(true);
    expect(gpt5Spec.isMultimodalVision).toBe(true);

    const o4Model: ModelOption = {
      id: 'o4-mini',
      name: 'o4-mini',
    };
    const o4Spec = getModelSpecification(o4Model);
    expect(o4Spec.providerDisplayName).toBe('OpenAI');
    expect(o4Spec.contextWindow).toContain('200K');
    expect(o4Spec.maxOutput).toContain('100K');
    expect(o4Spec.isReasoning).toBe(true);
    expect(o4Spec.isMultimodalVision).toBe(true);
    expect(o4Spec.description).toContain('next-generation reasoning model');
  });

  it('resolves custom provider connection names', () => {
    const model: ModelOption = {
      id: 'custom-gpt-4o',
      name: 'Company GPT-4o',
      connectionName: 'Enterprise Gateway',
    };

    const spec = getModelSpecification(model);
    expect(spec.providerDisplayName).toBe('Enterprise Gateway');
  });

  it('resolves localized description keys and thinking level specs for Gemini and fixed models', () => {
    const tZh = getTranslator('zh');
    const tEn = getTranslator('en');

    const geminiProSpec = getModelSpecification({ id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro' });
    expect(geminiProSpec.descriptionKey).toBe('modelDescGemini31Pro');
    expect(formatThinkingLevelSpec(geminiProSpec.thinkingLevelSpec, tZh)).toBe('低 ~ 高 (默认 高)');
    expect(formatThinkingLevelSpec(geminiProSpec.thinkingLevelSpec, tEn)).toBe('Low ~ High (Default High)');

    const carbonSpec = getModelSpecification({ id: 'gemini-4-carbon', name: 'Gemini 4 Carbon' });
    expect(carbonSpec.descriptionKey).toBe('modelDescGemini4Carbon');
    expect(formatThinkingLevelSpec(carbonSpec.thinkingLevelSpec, tZh)).toBe('低 ~ 高 (默认 中)');
    expect(formatThinkingLevelSpec(carbonSpec.thinkingLevelSpec, tEn)).toBe('Low ~ High (Default Medium)');

    const argonSpec = getModelSpecification({ id: 'gemini-4-argon', name: 'Gemini 4 Argon' });
    expect(argonSpec.descriptionKey).toBe('modelDescGemini4Argon');

    const flashSpec = getModelSpecification({ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' });
    expect(flashSpec.descriptionKey).toBe('modelDescGemini3Flash');
    expect(formatThinkingLevelSpec(flashSpec.thinkingLevelSpec, tZh)).toBe('低 ~ 高 (默认 中)');
    expect(formatThinkingLevelSpec(flashSpec.thinkingLevelSpec, tEn)).toBe('Low ~ High (Default Medium)');

    const flashLiteSpec = getModelSpecification({ id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' });
    expect(flashLiteSpec.descriptionKey).toBe('modelDescGemini35FlashLite');
    expect(formatThinkingLevelSpec(flashLiteSpec.thinkingLevelSpec, tZh)).toBe('极简 ~ 高 (默认 极简)');
    expect(formatThinkingLevelSpec(flashLiteSpec.thinkingLevelSpec, tEn)).toBe('Minimal ~ High (Default Minimal)');

    const roboticsSpec = getModelSpecification({ id: 'gemini-robotics-er-2-preview', name: 'Gemini Robotics ER-2' });
    expect(roboticsSpec.descriptionKey).toBe('modelDescGeminiRobotics');
    expect(formatThinkingLevelSpec(roboticsSpec.thinkingLevelSpec, tZh)).toBe('极简 ~ 高 (推荐 中)');
    expect(formatThinkingLevelSpec(roboticsSpec.thinkingLevelSpec, tEn)).toBe('Minimal ~ High (Recommended Medium)');

    const fixedImageSpec = getModelSpecification({ id: 'gemini-3-pro-image', name: 'Nano Banana Pro' });
    expect(fixedImageSpec.descriptionKey).toBe('modelDescGeminiImage');
    expect(formatThinkingLevelSpec(fixedImageSpec.thinkingLevelSpec, tZh)).toBe('内置思考（不可调节）');
    expect(formatThinkingLevelSpec(fixedImageSpec.thinkingLevelSpec, tEn)).toBe('Built-in (Fixed)');

    const liveExtendedThinkingSpec = getModelSpecification({
      id: 'gemini-3.8-live-extended-thinking',
      name: 'Gemini 3.8 Live Extended Thinking',
    });
    expect(liveExtendedThinkingSpec.descriptionKey).toBe('modelDescGeminiLiveExtendedThinking');
    expect(formatThinkingLevelSpec(liveExtendedThinkingSpec.thinkingLevelSpec, tZh)).toBe('低 ~ 高 (默认 低)');
    expect(formatThinkingLevelSpec(liveExtendedThinkingSpec.thinkingLevelSpec, tEn)).toBe('Low ~ High (Default Low)');
  });

  it('resolves specifications for Grok 4.6 and Grok reasoning models', () => {
    const grokSpec = getModelSpecification({ id: 'grok-4.6', name: 'Grok 4.6' });
    expect(grokSpec.providerDisplayName).toBe('xAI Grok');
    expect(grokSpec.contextWindow).toContain('500K');
    expect(grokSpec.isReasoning).toBe(true);
    expect(grokSpec.isMultimodalVision).toBe(true);
    expect(grokSpec.descriptionKey).toBe('modelDescGrok');

    const grok4Spec = getModelSpecification({ id: 'grok-4', name: 'Grok 4' });
    expect(grok4Spec.providerDisplayName).toBe('xAI Grok');
    expect(grok4Spec.contextWindow).toContain('1M');
    expect(grok4Spec.isMultimodalVision).toBe(true);
  });

  it('resolves specifications for o1 and o3 models as OpenAI with 200K context', () => {
    const o3Spec = getModelSpecification({ id: 'o3-mini', name: 'o3-mini' });
    expect(o3Spec.providerDisplayName).toBe('OpenAI');
    expect(o3Spec.contextWindow).toContain('200K');
    expect(o3Spec.maxOutput).toContain('100K');
    expect(o3Spec.descriptionKey).toBe('modelDescOpenAIReasoning');

    const o1Spec = getModelSpecification({ id: 'o1-preview', name: 'o1-preview' });
    expect(o1Spec.providerDisplayName).toBe('OpenAI');
    expect(o1Spec.contextWindow).toContain('200K');
  });
});
