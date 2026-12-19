import type { ModelOption } from '@/types';
import { getRegisteredModelName } from '@/constants/modelRegistry';
import { KNOWN_MODELS_CATALOG, normalizeCanonicalModelId } from './knownModelsCatalog';
import { normalizeLegacyModelDisplayName } from './modelId';

export const resolveRegisteredModelOption = (
  modelId: string,
  models: readonly ModelOption[] = [],
): ModelOption | undefined => {
  const availableModel = models.find((model) => model.id === modelId);
  if (availableModel) {
    return availableModel;
  }

  const name = getRegisteredModelName(modelId.trim());
  return name ? { id: modelId, name, visibleInSelector: false } : undefined;
};

export const getModelDisplayName = (modelId: string, models: readonly ModelOption[] = []): string => {
  const availableName = models.find((model) => model.id === modelId)?.name.trim();
  if (availableName) {
    return normalizeLegacyModelDisplayName(modelId, availableName);
  }

  const registeredName = resolveRegisteredModelOption(modelId, models)?.name;
  if (registeredName) {
    return registeredName;
  }

  const catalogName = KNOWN_MODELS_CATALOG[normalizeCanonicalModelId(modelId)]?.name;
  return catalogName || modelId;
};
