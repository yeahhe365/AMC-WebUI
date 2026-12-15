import type { ApiMode, ModelOption } from '@/types';
import { getModelCapabilities, isGeminiRoboticsModel, isOmniVideoModel } from './modelCapabilities';
import { getGeminiSpecializedMode } from './geminiSpecializedMode';
import { sortModels } from './modelSorting';
import { THIRD_PARTY_PROVIDER_LABELS, THIRD_PARTY_TEMPLATE_LABELS } from '@/utils/third-party/thirdPartyApiProviders';

type ModelCatalogGroup = 'pinned' | 'standard';
type ModelCatalogCategory = 'text' | 'live' | 'tts' | 'transcribe' | 'music' | 'image' | 'video' | 'robotics' | 'other';
type ModelBadgeKey = 'pinned' | 'live' | 'tts' | 'image' | 'robotics' | 'gemma' | 'flash' | 'pro';
type ModelCatalogProviderKey = ApiMode;

export interface ModelCatalogSection {
  entries: ModelCatalogEntry[];
  duplicateNames?: ReadonlySet<string>;
  key: string;
  providerKey?: ModelCatalogProviderKey;
  label?: string;
  unavailable?: boolean;
  missingApiKey?: boolean;
  labelKey?: string;
}

export interface ModelCatalogEntry {
  badgeKeys: ModelBadgeKey[];
  category: ModelCatalogCategory;
  group: ModelCatalogGroup;
  id: string;
  model: ModelOption;
  name: string;
  searchText: string;
}

export const getSettingsModelOptionId = (prefix: string, entry: ModelCatalogEntry) =>
  `${prefix}-${entry.model.apiMode ?? 'gemini-native'}:${entry.model.providerId ?? 'gemini-native'}:${entry.id}`;

const getCategory = (model: ModelOption): ModelCatalogCategory => {
  const { id } = model;
  const capabilities = getModelCapabilities(id);

  if (isGeminiRoboticsModel(id)) {
    return 'robotics';
  }

  if (capabilities.isNativeAudioModel) {
    return 'live';
  }

  if (capabilities.isTtsModel) {
    return 'tts';
  }

  if (capabilities.isTranscribeModel) {
    return 'transcribe';
  }

  if (capabilities.isMusicGenerationModel) {
    return 'music';
  }

  if (capabilities.isImageGenerationModel) {
    return 'image';
  }

  if (isOmniVideoModel(id)) {
    return 'video';
  }

  if (capabilities.isGemmaModel || id.toLowerCase().includes('gemini') || getGeminiSpecializedMode(id) === 'research') {
    return 'text';
  }

  return 'other';
};

const getBadgeKeys = (model: ModelOption): ModelBadgeKey[] => {
  const { id, isPinned } = model;
  const lowerId = id.toLowerCase();
  const capabilities = getModelCapabilities(id);
  const badges: ModelBadgeKey[] = [];

  if (isPinned) {
    badges.push('pinned');
  }
  if (capabilities.isNativeAudioModel) {
    badges.push('live');
  }
  if (capabilities.isTtsModel) {
    badges.push('tts');
  }
  if (isGeminiRoboticsModel(id)) {
    badges.push('robotics');
  }
  if (capabilities.isImageGenerationModel) {
    badges.push('image');
  }
  if (capabilities.isGemmaModel) {
    badges.push('gemma');
  }
  if (lowerId.includes('flash')) {
    badges.push('flash');
  }
  if (lowerId.includes('pro')) {
    badges.push('pro');
  }

  return badges;
};

const buildSearchText = (model: ModelOption, category: ModelCatalogCategory, badgeKeys: ModelBadgeKey[]) =>
  [model.name, model.id, model.connectionName, category, ...badgeKeys].join(' ').toLowerCase();

export const buildModelCatalog = (models: ModelOption[], translate?: (key: string) => string): ModelCatalogEntry[] => {
  const labels = new Map<ModelCatalogCategory, string>();
  if (translate) {
    for (const { categories, labelKey } of PICKER_CATEGORIES) {
      const label = translate(labelKey).toLowerCase();
      for (const category of categories) labels.set(category, label);
    }
  }
  return sortModels(models).map((model) => {
    const category = getCategory(model);
    const badgeKeys = getBadgeKeys(model);
    const categoryLabel = labels.get(category);
    const searchText = buildSearchText(model, category, badgeKeys);

    return {
      badgeKeys,
      category,
      group: model.isPinned ? 'pinned' : 'standard',
      id: model.id,
      model,
      name: model.name,
      searchText: categoryLabel ? `${searchText} ${categoryLabel}` : searchText,
    };
  });
};

export const filterModelCatalog = (entries: ModelCatalogEntry[], query: string): ModelCatalogEntry[] => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return entries;
  const words = normalized.split(/\s+/);
  return entries.filter((entry) => words.every((word) => entry.searchText.includes(word)));
};

export const buildModelCatalogSections = (entries: ModelCatalogEntry[]): ModelCatalogSection[] => {
  const hasProviderSections = entries.some((entry) => entry.model.apiMode);
  if (hasProviderSections) {
    const sections: ModelCatalogSection[] = [];
    const baseProviderOrder: ModelCatalogProviderKey[] = ['gemini-native'];

    baseProviderOrder.forEach((providerKey) => {
      const providerEntries = entries.filter((entry) => entry.model.apiMode === providerKey);
      if (providerEntries.length > 0) {
        sections.push({ key: providerKey, providerKey, entries: providerEntries });
      }
    });

    // Split third-party models into per-provider subsections so OpenAI / Anthropic /
    // Qwen ... stay distinguishable instead of collapsing into one merged bucket.
    const connections = new Map<string, ModelCatalogEntry[]>();
    const orphanEntries: ModelCatalogEntry[] = [];
    for (const entry of entries) {
      if (entry.model.apiMode !== 'third-party') continue;
      const connectionId = entry.model.providerId;
      if (!connectionId) {
        orphanEntries.push(entry);
        continue;
      }
      const group = connections.get(connectionId);
      if (group) group.push(entry);
      else connections.set(connectionId, [entry]);
    }
    for (const [connectionId, providerEntries] of connections) {
      const label =
        providerEntries[0]?.model.connectionName ||
        THIRD_PARTY_PROVIDER_LABELS[connectionId as keyof typeof THIRD_PARTY_PROVIDER_LABELS] ||
        THIRD_PARTY_TEMPLATE_LABELS[connectionId as keyof typeof THIRD_PARTY_TEMPLATE_LABELS] ||
        connectionId;
      sections.push({
        key: `third-party:${connectionId}`,
        providerKey: 'third-party',
        label,
        unavailable: providerEntries.every((candidate) => candidate.model.unavailable),
        missingApiKey: providerEntries.some((candidate) => candidate.model.missingApiKey),
        entries: providerEntries,
      });
    }

    if (orphanEntries.length > 0) {
      sections.push({ key: 'third-party', providerKey: 'third-party', entries: orphanEntries });
    }

    return sections;
  }

  const pinned = entries.filter((entry) => entry.group === 'pinned');
  const standard = entries.filter((entry) => entry.group === 'standard');
  const categories: ModelCatalogCategory[] = [
    'text',
    'live',
    'tts',
    'transcribe',
    'music',
    'image',
    'video',
    'robotics',
    'other',
  ];
  const sections: ModelCatalogSection[] = [];

  if (pinned.length > 0) {
    sections.push({ key: 'pinned', entries: pinned });
  }

  categories.forEach((category) => {
    const categoryEntries = standard.filter((entry) => entry.category === category);
    if (categoryEntries.length > 0) {
      sections.push({ key: category, entries: categoryEntries });
    }
  });

  return sections;
};

const PICKER_CATEGORIES: { labelKey: string; categories: ModelCatalogCategory[] }[] = [
  { labelKey: 'modelPickerCategoryChat', categories: ['text'] },
  { labelKey: 'modelPickerCategoryImage', categories: ['image'] },
  { labelKey: 'modelPickerCategoryVoice', categories: ['live', 'tts', 'transcribe'] },
  { labelKey: 'modelPickerCategoryMusic', categories: ['music'] },
  { labelKey: 'modelPickerCategoryVideo', categories: ['video'] },
  { labelKey: 'modelPickerCategoryRobotics', categories: ['robotics'] },
  { labelKey: 'modelPickerCategoryOther', categories: ['other'] },
];

export const buildChatModelPickerSections = (entries: ModelCatalogEntry[]): ModelCatalogSection[] => {
  const nativeEntries = entries.filter((entry) => entry.model.apiMode !== 'third-party');
  const nativeSections = PICKER_CATEGORIES.flatMap(({ labelKey, categories }) => {
    const categoryEntries = nativeEntries.filter((entry) => categories.includes(entry.category));
    return categoryEntries.length ? [{ key: labelKey, labelKey, entries: categoryEntries }] : [];
  });
  const providerSections = buildModelCatalogSections(entries.filter((entry) => entry.model.apiMode === 'third-party'));
  // Keep version IDs visible even when a search narrows two matching names to one result.
  return [...nativeSections, ...providerSections].map((section) => {
    const names = new Set<string>();
    const duplicateNames = new Set<string>();
    for (const { name } of section.entries) {
      if (names.has(name)) duplicateNames.add(name);
      names.add(name);
    }
    return { ...section, duplicateNames };
  });
};

export const getModelProviderSectionLabelKey = (providerKey: ModelCatalogProviderKey): string => {
  if (providerKey === 'third-party') {
    return 'modelPickerProviderThirdParty';
  }

  return 'modelPickerProviderGemini';
};

/**
 * Model ids for the Tab-cycle quick switch. Deduplicated by bare id keeping the
 * first occurrence (Gemini models come first in the merged list, then providers
 * in fixed order), matching the route-inference order. Known limitation: two
 * providers exposing the same model id cannot be told apart in the Tab cycle —
 * the cycle only reaches the first one. Point-to-point picks in the header
 * carry an explicit providerId and are not affected.
 */
export const getQuickSwitchModelIds = (models: ModelOption[]): string[] => [
  ...new Set(buildModelCatalog(models).map((entry) => entry.id)),
];

// Pro + the current fast flagship, both in the built-in lineup. 3.8 Flash used to
// hold the Flash slot before it stopped being a default picker entry.
const DEFAULT_TAB_CYCLE_MODEL_IDS = ['gemini-3.1-pro-preview', 'gemini-4-carbon'] as const;

export const getTabCycleModelIds = (models: ModelOption[], configuredIds?: string[]): string[] => {
  const orderedIds = getQuickSwitchModelIds(models);
  const defaultIds = orderedIds.filter((id) =>
    DEFAULT_TAB_CYCLE_MODEL_IDS.includes(id as (typeof DEFAULT_TAB_CYCLE_MODEL_IDS)[number]),
  );

  if (!configuredIds || configuredIds.length === 0) {
    return defaultIds.length > 0 ? defaultIds : orderedIds;
  }

  const configuredSet = new Set(configuredIds);
  const filteredIds = orderedIds.filter((id) => configuredSet.has(id));

  if (filteredIds.length > 0) return filteredIds;
  if (defaultIds.length > 0) return defaultIds;
  return orderedIds;
};
