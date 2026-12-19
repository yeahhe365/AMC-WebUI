import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  type MediaResolution,
  type ModelOption,
  type ThinkingLevel,
  normalizeModelApiModeTag,
  THINKING_LEVELS,
} from '@/types';
import { readPersistentStorageItem } from './persistentStorage';
import { createSyncedPersist, type PersistedStoreApi } from './syncedPersist';
import { safeJsonParse } from '@/utils/safeJsonParse';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
import { sortModels } from '@/utils/model/modelSorting';
import { normalizeLegacyModelDisplayName, normalizeModelId } from '@/utils/model/modelId';
import { DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID, DEFAULT_TRANSCRIPTION_MODEL_ID } from '@/constants/modelConfiguration';

const MODEL_PREFERENCES_STORE_STORAGE_KEY = 'all_model_chat_model_preferences_v1';
const { storage: modelPreferencesSyncedStorage, sync: syncModelPreferences } = createSyncedPersist(
  MODEL_PREFERENCES_STORE_STORAGE_KEY,
);

const LEGACY_CUSTOM_MODELS_KEY = 'custom_model_list_v1';
const LEGACY_MODEL_SETTINGS_CACHE_KEY = 'model_settings_cache';
const TRANSCRIPTION_DEFAULT_REPLACEMENTS = {
  'gemini-3.5-transcribe': DEFAULT_TRANSCRIPTION_MODEL_ID,
  'gemini-3.5-transcribe-live': DEFAULT_LIVE_TRANSCRIPTION_MODEL_ID,
};

export interface CachedModelSettings {
  mediaResolution?: MediaResolution;
  thinkingBudget?: number;
  thinkingLevel?: ThinkingLevel;
}

export interface ModelPreferencesBackup {
  customModels: ModelOption[] | null;
  knownDefaultModelIds: string[] | null;
  modelSettingsCache: Record<string, CachedModelSettings>;
}

interface ModelPreferencesState extends ModelPreferencesBackup {
  legacyModelPreferencesHydrated: boolean;
}

interface ModelPreferencesActions {
  hydrateLegacyModelPreferences: () => void;
  reconcileDefaultModels: () => void;
  setCustomModels: (models: ModelOption[]) => void;
  restoreModelPreferences: (preferences: ModelPreferencesBackup) => void;
  getCachedModelSettings: (modelId: string) => CachedModelSettings | undefined;
  cacheModelSettings: (modelId: string, settings: CachedModelSettings) => void;
}

const parseJson = (rawValue: string | null): unknown => safeJsonParse(rawValue, undefined);

const normalizeModelOptions = (value: unknown): ModelOption[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }

  const seenIds = new Set<string>();
  const models: ModelOption[] = [];

  value.forEach((candidate) => {
    if (!candidate || typeof candidate !== 'object') {
      return;
    }

    const model = candidate as Partial<ModelOption>;
    if (typeof model.id !== 'string' || !model.id || seenIds.has(model.id)) {
      return;
    }

    const apiModeTag = normalizeModelApiModeTag(model.apiMode);

    seenIds.add(model.id);
    const modelName = typeof model.name === 'string' && model.name ? model.name : model.id;
    models.push({
      id: model.id,
      name: normalizeLegacyModelDisplayName(model.id, modelName),
      ...(typeof model.isPinned === 'boolean' ? { isPinned: model.isPinned } : {}),
      ...(apiModeTag ? { apiMode: apiModeTag } : {}),
    });
  });

  return models;
};

const isThinkingLevel = (value: unknown): value is ThinkingLevel =>
  typeof value === 'string' && (THINKING_LEVELS as readonly string[]).includes(value);

const normalizeModelSettingsCache = (value: unknown): Record<string, CachedModelSettings> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([modelId, candidate]) => {
      if (!candidate || typeof candidate !== 'object' || !modelId) {
        return [];
      }

      const settings = candidate as CachedModelSettings;
      const normalizedSettings: CachedModelSettings = {
        ...(typeof settings.mediaResolution === 'string' ? { mediaResolution: settings.mediaResolution } : {}),
        ...(typeof settings.thinkingBudget === 'number' ? { thinkingBudget: settings.thinkingBudget } : {}),
        ...(isThinkingLevel(settings.thinkingLevel) ? { thinkingLevel: settings.thinkingLevel } : {}),
      };

      return Object.keys(normalizedSettings).length > 0 ? [[modelId, normalizedSettings]] : [];
    }),
  );
};

const readLegacyModelPreferences = (): ModelPreferencesState => ({
  customModels: normalizeModelOptions(parseJson(readPersistentStorageItem(LEGACY_CUSTOM_MODELS_KEY))),
  knownDefaultModelIds: null,
  modelSettingsCache: normalizeModelSettingsCache(
    parseJson(readPersistentStorageItem(LEGACY_MODEL_SETTINGS_CACHE_KEY)),
  ),
  legacyModelPreferencesHydrated: false,
});

const modelIdKey = (id: string): string => id.trim().toLowerCase();

const reconcileModelDefaults = (preferences: ModelPreferencesBackup): ModelPreferencesBackup => {
  const migratedPreferences = {
    ...preferences,
    customModels:
      preferences.customModels?.map((model) => {
        const name = normalizeLegacyModelDisplayName(model.id, model.name);
        return name === model.name ? model : { ...model, name };
      }) ?? null,
  };
  const { customModels, knownDefaultModelIds } = migratedPreferences;
  const defaults = getDefaultModelOptions();
  const knownIds = new Set(knownDefaultModelIds);
  const newDefaults = defaults.filter((model) => !knownIds.has(modelIdKey(model.id)));

  if (knownDefaultModelIds !== null && newDefaults.length === 0) return migratedPreferences;

  // Record the catalog at the time of editing. An absent model from that
  // catalog was removed by the user, while a new ID can be added on upgrade.
  const nextKnownIds = [...knownIds, ...newDefaults.map((model) => modelIdKey(model.id))];
  if (!customModels || (customModels.length === 0 && knownDefaultModelIds === null)) {
    return { ...migratedPreferences, customModels: null, knownDefaultModelIds: nextKnownIds };
  }

  // Remove the previous defaults only when their replacements first enter the catalog.
  const replacedIds = new Set(
    Object.entries(TRANSCRIPTION_DEFAULT_REPLACEMENTS)
      .filter(([oldId, newId]) => !knownIds.has(newId) && (knownDefaultModelIds === null || knownIds.has(oldId)))
      .map(([oldId]) => oldId),
  );
  const retainedModels = customModels.filter(
    (model) => model.apiMode === 'third-party' || !replacedIds.has(normalizeModelId(model.id.trim())),
  );
  const existingIds = new Set(retainedModels.map((model) => modelIdKey(model.id)));
  const additions = newDefaults.filter((model) => !existingIds.has(modelIdKey(model.id)));
  const legacyPinnedIds = new Set(defaults.filter((model) => model.isPinned).map((model) => modelIdKey(model.id)));
  const models =
    knownDefaultModelIds === null
      ? retainedModels.map((model) =>
          legacyPinnedIds.has(modelIdKey(model.id)) && !model.isPinned ? { ...model, isPinned: true } : model,
        )
      : retainedModels;

  return {
    ...migratedPreferences,
    customModels: sortModels([...models, ...additions]),
    knownDefaultModelIds: nextKnownIds,
  };
};

export const useModelPreferencesStore = create<ModelPreferencesState & ModelPreferencesActions>()(
  persist(
    (set, get) => ({
      ...readLegacyModelPreferences(),

      hydrateLegacyModelPreferences: () =>
        set((state) => {
          if (state.legacyModelPreferencesHydrated) {
            return state;
          }
          if (state.knownDefaultModelIds !== null) {
            return { legacyModelPreferencesHydrated: true };
          }

          const legacyPreferences = readLegacyModelPreferences();
          return {
            customModels: state.customModels ?? legacyPreferences.customModels,
            modelSettingsCache:
              Object.keys(state.modelSettingsCache).length > 0
                ? state.modelSettingsCache
                : legacyPreferences.modelSettingsCache,
            legacyModelPreferencesHydrated: true,
          };
        }),

      reconcileDefaultModels: () => set(reconcileModelDefaults),

      setCustomModels: (models) =>
        set((state) => ({
          customModels: models,
          knownDefaultModelIds: [
            ...new Set([
              ...(state.knownDefaultModelIds ?? []),
              ...getDefaultModelOptions().map(({ id }) => modelIdKey(id)),
            ]),
          ],
        })),

      restoreModelPreferences: (preferences) =>
        set({ ...reconcileModelDefaults(preferences), legacyModelPreferencesHydrated: true }),

      getCachedModelSettings: (modelId) => get().modelSettingsCache[modelId],

      cacheModelSettings: (modelId, settings) => {
        if (!modelId) {
          return;
        }

        set((state) => ({
          modelSettingsCache: {
            ...state.modelSettingsCache,
            [modelId]: {
              ...state.modelSettingsCache[modelId],
              ...settings,
            },
          },
        }));
      },
    }),
    {
      name: MODEL_PREFERENCES_STORE_STORAGE_KEY,
      storage: createJSONStorage(() => modelPreferencesSyncedStorage),
      partialize: (state) => ({
        customModels: state.customModels,
        knownDefaultModelIds: state.knownDefaultModelIds,
        modelSettingsCache: state.modelSettingsCache,
      }),
    },
  ),
);

syncModelPreferences(useModelPreferencesStore as PersistedStoreApi);
