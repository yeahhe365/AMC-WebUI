import { DEFAULT_THOUGHT_TRANSLATION_MODEL_ID } from '@/constants/modelConfiguration';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import type { ModelOption } from '@/types';
import { getGeminiSpecializedMode } from './geminiSpecializedMode';
import { isOmniVideoModel } from './modelCapabilities';
import { getCatalogModelId } from './modelSorting';

export const getGeminiTranslationModels = (models: ModelOption[]): ModelOption[] =>
  models.filter(({ id, capabilities }) => {
    const model = getCachedModelCapabilities(id);
    return (
      !model.isTtsModel &&
      !model.isTranscribeModel &&
      !model.isNativeAudioModel &&
      !model.isLiveTranscribe &&
      !model.isLiveTranslate &&
      !model.isMusicGenerationModel &&
      !model.isImageGenerationModel &&
      !capabilities?.embedding &&
      !isOmniVideoModel(id) &&
      !getGeminiSpecializedMode(id)
    );
  });

export const resolveGeminiTranslationModelId = (
  modelId: string | undefined,
  customModels: ModelOption[] | null,
): string => {
  const selected = modelId ?? DEFAULT_THOUGHT_TRANSLATION_MODEL_ID;
  if (customModels === null || selected === DEFAULT_THOUGHT_TRANSLATION_MODEL_ID || selected === '') return selected;
  return getCatalogModelId(getGeminiTranslationModels(customModels), selected) ?? '';
};
