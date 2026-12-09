import { useState, useCallback, useEffect } from 'react';
import { type ModelOption } from '@/types';
import { sanitizeModelOptions } from '@/utils/model/modelSorting';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';

export const useModels = () => {
  const customModels = useModelPreferencesStore((state) => state.customModels);
  const setCustomModels = useModelPreferencesStore((state) => state.setCustomModels);
  const [defaultModels] = useState<ModelOption[]>(() => getDefaultModelOptions());
  const [modelsLoadingError, setModelsLoadingError] = useState<string | null>(null);

  useEffect(() => {
    useModelPreferencesStore.getState().hydrateLegacyModelPreferences();
  }, []);

  useEffect(() => {
    useModelPreferencesStore.getState().reconcileDefaultModels();
  }, []);

  const setApiModels = useCallback(
    (models: ModelOption[]) => {
      const sanitizedModels = sanitizeModelOptions(models);
      setModelsLoadingError(null);
      setCustomModels(sanitizedModels);
    },
    [setCustomModels],
  );

  return {
    apiModels: customModels ?? defaultModels,
    setApiModels,
    isModelsLoading: false,
    modelsLoadingError,
  };
};
