import { useState, useMemo, useCallback } from 'react';
import type { ModelOption } from '@/types';
import { getOrInferModelCapabilities } from '@/utils/model/knownModelsCatalog';
import { isMusicGenerationModel } from '@/utils/model/modelCapabilities';
import { useProviderUiStore } from '@/stores/providerUiStore';
import type { ModelCapabilityTab } from './ProviderModelToolbar';

const EMPTY_GROUPS_COLLAPSED: Record<string, boolean> = {};

const getCapabilityMatches = (model: ModelOption): Record<ModelCapabilityTab, boolean> => {
  const { vision, thinking, image, embedding, audio, free } = getOrInferModelCapabilities(model);
  const music = isMusicGenerationModel(model.id);
  return {
    all: true,
    text: !(image || embedding || audio || music),
    vision: Boolean(vision),
    thinking: Boolean(thinking || model.enableThinking),
    image: Boolean(image),
    embedding: Boolean(embedding),
    audio: Boolean(audio) && !music,
    music,
    free: Boolean(free),
  };
};

interface UseProviderModelFilterProps {
  providerId: string;
  providerName: string;
  models: ModelOption[];
}

export const useProviderModelFilter = ({ providerId, providerName, models }: UseProviderModelFilterProps) => {
  const modelSearch = useProviderUiStore((state) => state.modelSearchByConnection[providerId] ?? '');
  const setModelSearch = useCallback(
    (search: string) => useProviderUiStore.getState().setModelSearch(providerId, search),
    [providerId],
  );

  const isModelSearchOpenStored = useProviderUiStore(
    (state) => state.isModelSearchOpenByConnection[providerId] ?? false,
  );
  const setIsModelSearchOpen = useCallback(
    (isOpen: boolean) => useProviderUiStore.getState().setIsModelSearchOpen(providerId, isOpen),
    [providerId],
  );
  const isModelSearchOpen = isModelSearchOpenStored || Boolean(modelSearch);

  const [activeCapabilityTab, setActiveCapabilityTab] = useState<ModelCapabilityTab>('all');

  const groupsCollapsed = useProviderUiStore(
    (state) => state.groupsCollapsedByConnection[providerId] ?? EMPTY_GROUPS_COLLAPSED,
  );

  const modelsWithCapabilities = useMemo(
    () => models.map((model) => ({ model, matches: getCapabilityMatches(model) })),
    [models],
  );

  const capabilityCounts = useMemo(() => {
    const counts: Record<ModelCapabilityTab, number> = {
      all: 0,
      text: 0,
      vision: 0,
      thinking: 0,
      image: 0,
      embedding: 0,
      audio: 0,
      music: 0,
      free: 0,
    };
    const tabs = Object.keys(counts) as ModelCapabilityTab[];
    for (const { matches } of modelsWithCapabilities) {
      for (const tab of tabs) counts[tab] += Number(matches[tab]);
    }
    return counts;
  }, [modelsWithCapabilities]);

  const filteredModels = useMemo(() => {
    const query = modelSearch.trim().toLowerCase();
    return modelsWithCapabilities
      .filter(
        ({ model, matches }) =>
          matches[activeCapabilityTab] &&
          (model.id.toLowerCase().includes(query) || model.name.toLowerCase().includes(query)),
      )
      .map(({ model }) => model);
  }, [modelsWithCapabilities, activeCapabilityTab, modelSearch]);

  const groupedModels = useMemo(() => {
    const groups: Record<string, ModelOption[]> = {};
    filteredModels.forEach((model) => {
      let groupKey = providerName.toLowerCase();
      if (model.id.includes('/')) {
        groupKey = model.id.split('/')[0];
      } else if (model.id.includes(':')) {
        groupKey = model.id.split(':')[0];
      } else if (model.id.startsWith('gpt-')) {
        groupKey = 'openai';
      } else if (model.id.startsWith('claude-')) {
        groupKey = 'anthropic';
      } else if (model.id.startsWith('deepseek-')) {
        groupKey = 'deepseek';
      } else if (model.id.startsWith('qwen')) {
        groupKey = 'qwen';
      }

      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(model);
    });

    return groups;
  }, [providerName, filteredModels]);

  const toggleGroupCollapse = useCallback(
    (key: string) => {
      useProviderUiStore.getState().toggleGroupCollapse(providerId, key);
    },
    [providerId],
  );

  const toggleAllGroups = useCallback(() => {
    const groupKeys = Object.keys(groupedModels);
    const hasAnyOpen = groupKeys.some((key) => !groupsCollapsed[key]);
    const nextState: Record<string, boolean> = {};
    groupKeys.forEach((key) => {
      nextState[key] = hasAnyOpen;
    });
    useProviderUiStore.getState().setAllGroupsCollapsed(providerId, nextState);
  }, [groupedModels, groupsCollapsed, providerId]);

  return {
    modelSearch,
    setModelSearch,
    isModelSearchOpen,
    setIsModelSearchOpen,
    activeCapabilityTab,
    setActiveCapabilityTab,
    capabilityCounts,
    filteredModels,
    groupedModels,
    groupsCollapsed,
    toggleGroupCollapse,
    toggleAllGroups,
  };
};
