import type { AppSettings } from '@/types';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { bansModelTurnPrefill } from './modelCapabilities';

export const getGenerationSettingsVisibility = (
  modelId: string,
  isThirdPartyMode: boolean,
  mediaResolution: AppSettings['mediaResolution'],
) => {
  const capabilities = getCachedModelCapabilities(modelId);
  const isTranscribe = capabilities.isTranscribeModel || capabilities.isLiveTranscribe;
  const supportsAdvancedGeminiControls =
    !isThirdPartyMode &&
    !isTranscribe &&
    !capabilities.isTtsModel &&
    !capabilities.isLiveTranslate &&
    !capabilities.isImageGenerationModel;

  return {
    showGeneration: !isTranscribe,
    showMediaResolution: supportsAdvancedGeminiControls && Boolean(mediaResolution),
    showRawMode: !isThirdPartyMode && capabilities.supportsRawReasoningPrefill && !bansModelTurnPrefill(modelId),
    showThinkingContext: supportsAdvancedGeminiControls && capabilities.supportsThinkingLevel,
    isNativeAudio: capabilities.isNativeAudioModel,
  };
};
