/**
 * Strips the Gemini API `models/` prefix and lowercases the model ID.
 * For general multi-provider catalog normalization, see `knownModelsCatalog.ts`.
 */
export const normalizeModelId = (modelId: string): string => modelId.toLowerCase().replace(/^models\//, '');

const LEGACY_MODEL_DISPLAY_NAMES: Record<string, Record<string, string>> = {
  'gemini-helium': {
    'Gemini Helium': 'Gemini 4 Helium',
  },
};

export const normalizeLegacyModelDisplayName = (modelId: string, modelName: string): string => {
  const normalizedName = modelName.trim();
  return LEGACY_MODEL_DISPLAY_NAMES[normalizeModelId(modelId.trim())]?.[normalizedName] ?? modelName;
};
