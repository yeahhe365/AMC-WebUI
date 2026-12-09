import { create } from 'zustand';
import type { NanoBanana3Mode } from '@/types';
import { getModelCapabilities, isNanoBanana3Model, type ModelCapabilities } from '@/utils/model/modelCapabilities';

interface ModelCapabilitiesState {
  capabilitiesByModelId: Record<string, ModelCapabilities>;
}

interface ModelCapabilitiesActions {
  getCapabilities: (modelId: string | null | undefined, imageMode?: NanoBanana3Mode) => ModelCapabilities;
}

const getCapabilityCacheKey = (modelId: string | null | undefined): string => {
  const normalized = modelId?.trim();
  return normalized || '__empty__';
};

const useModelCapabilitiesStore = create<ModelCapabilitiesState & ModelCapabilitiesActions>((set, get) => ({
  capabilitiesByModelId: {},

  getCapabilities: (modelId, imageMode) => {
    const isSvgTask = imageMode === 'svg' && isNanoBanana3Model(modelId ?? '');
    const modelKey = getCapabilityCacheKey(modelId);
    const cacheKey = isSvgTask ? `${modelKey}\0svg` : modelKey;
    const cached = get().capabilitiesByModelId[cacheKey];

    if (cached) {
      return cached;
    }

    const capabilities = getModelCapabilities(modelId ?? '', imageMode);
    set((state) => ({
      capabilitiesByModelId: {
        ...state.capabilitiesByModelId,
        [cacheKey]: capabilities,
      },
    }));

    return capabilities;
  },
}));

export const getCachedModelCapabilities = (
  modelId: string | null | undefined,
  imageMode?: NanoBanana3Mode,
): ModelCapabilities => useModelCapabilitiesStore.getState().getCapabilities(modelId, imageMode);
