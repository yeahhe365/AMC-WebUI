import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { buildProviderAwareModelList } from '@/utils/third-party/thirdPartyApiProviders';

type SelectionAskSettings = Pick<AppSettings, 'selectionAskModelId' | 'selectionAskProviderId' | 'thirdPartyApi'>;

export const getSelectionAskModels = (settings: SelectionAskSettings, geminiModels: ModelOption[]): ModelOption[] =>
  buildProviderAwareModelList(settings, geminiModels, {
    modelId: settings.selectionAskModelId ?? '',
    providerId: settings.selectionAskProviderId,
  }).filter((model) => {
    const caps = getCachedModelCapabilities(model.id);
    return (
      !model.unavailable &&
      !caps.isImageGenerationModel &&
      !caps.isMusicGenerationModel &&
      !caps.isTtsModel &&
      !caps.isTranscribeModel &&
      !caps.isLiveTranscribe &&
      !caps.isLiveTranslate
    );
  });

export const findSelectionAskModel = (settings: SelectionAskSettings, models: ModelOption[]): ModelOption | undefined =>
  models.find(
    (model) =>
      model.id === settings.selectionAskModelId &&
      (!settings.selectionAskProviderId ||
        (model.providerId ?? GEMINI_PROVIDER_ID) === settings.selectionAskProviderId),
  );
