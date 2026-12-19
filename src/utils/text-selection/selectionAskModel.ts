import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { getRegisteredModelName } from '@/constants/modelRegistry';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { buildProviderAwareModelList } from '@/utils/third-party/thirdPartyApiProviders';

type SelectionAskSettings = Pick<AppSettings, 'selectionAskModelId' | 'selectionAskProviderId' | 'thirdPartyApi'>;

const getSelectedRegisteredModel = (
  settings: SelectionAskSettings,
  geminiModels: ModelOption[],
): ModelOption | undefined => {
  const selectedId = settings.selectionAskModelId;
  if (!selectedId?.trim() || geminiModels.some((model) => model.id === selectedId)) {
    return undefined;
  }

  const name = getRegisteredModelName(selectedId.trim());
  return name ? { id: selectedId, name, visibleInSelector: false } : undefined;
};

export const getSelectionAskModels = (settings: SelectionAskSettings, geminiModels: ModelOption[]): ModelOption[] => {
  const selectedRegisteredModel = getSelectedRegisteredModel(settings, geminiModels);
  const baseModels = selectedRegisteredModel ? [...geminiModels, selectedRegisteredModel] : geminiModels;

  return buildProviderAwareModelList(settings, baseModels, {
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
};

export const findSelectionAskModel = (settings: SelectionAskSettings, models: ModelOption[]): ModelOption | undefined =>
  models.find(
    (model) =>
      model.id === settings.selectionAskModelId &&
      (!settings.selectionAskProviderId ||
        (model.providerId ?? GEMINI_PROVIDER_ID) === settings.selectionAskProviderId),
  );
