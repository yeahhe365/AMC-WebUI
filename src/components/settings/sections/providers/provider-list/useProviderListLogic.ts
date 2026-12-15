import { useMemo, useCallback } from 'react';
import { KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { ModelOption, ThirdPartyConnection } from '@/types';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { TEMPLATE_PRESETS } from '@/utils/third-party/thirdPartyApiProviders';
import { TEMPLATE_DEFAULTS } from '@/utils/third-party/presets';

const matchesModel = (models: ModelOption[], query: string) =>
  models.some((model) => model.id.toLowerCase().includes(query) || model.name?.toLowerCase().includes(query));

interface UseProviderListLogicOptions {
  connections: ThirdPartyConnection[];
  onReorder: (orderedIds: string[]) => void;
}

export const useProviderListLogic = ({ connections, onReorder }: UseProviderListLogicOptions) => {
  const search = useProviderUiStore((state) => state.listSearchQuery);
  const setSearch = useProviderUiStore((state) => state.setListSearchQuery);
  const filterMode = useProviderUiStore((state) => state.listFilterMode);
  const setFilterMode = useProviderUiStore((state) => state.setListFilterMode);
  const healthResults = useProviderUiStore((state) => state.healthResultByConnection);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const configuredTemplateIds = useMemo(() => new Set(connections.map((conn) => conn.templateId)), [connections]);

  const query = search.trim().toLowerCase();
  const matchingConnections = useMemo(() => {
    if (!query) return connections;
    return connections.filter(
      (conn) =>
        conn.name.toLowerCase().includes(query) ||
        conn.notes?.toLowerCase().includes(query) ||
        conn.baseUrl?.toLowerCase().includes(query) ||
        conn.templateId.toLowerCase().includes(query) ||
        matchesModel(conn.models, query),
    );
  }, [connections, query]);

  const matchingPresets = useMemo(() => {
    return TEMPLATE_PRESETS.filter((preset) => {
      if (configuredTemplateIds.has(preset.id)) return false;
      if (!query) return true;
      const defaults = TEMPLATE_DEFAULTS[preset.id];
      return (
        preset.name.toLowerCase().includes(query) ||
        preset.id.toLowerCase().includes(query) ||
        preset.description?.toLowerCase().includes(query) ||
        defaults.baseUrl?.toLowerCase().includes(query) ||
        matchesModel(defaults.models, query)
      );
    });
  }, [configuredTemplateIds, query]);

  const presetsCount = matchingPresets.length;
  const allCount = matchingConnections.length + presetsCount;
  const enabledCount = matchingConnections.filter((conn) => conn.enabled).length;
  const disabledCount = matchingConnections.length - enabledCount;
  const filteredConnections = useMemo(() => {
    if (filterMode === 'presets') return [];
    if (filterMode === 'all') return matchingConnections;
    return matchingConnections.filter((conn) => conn.enabled === (filterMode === 'enabled'));
  }, [filterMode, matchingConnections]);
  const filteredPresets = filterMode === 'enabled' || filterMode === 'disabled' ? [] : matchingPresets;

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        const oldIndex = connections.findIndex((conn) => conn.id === active.id);
        const newIndex = connections.findIndex((conn) => conn.id === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          const next = [...connections];
          const [moved] = next.splice(oldIndex, 1);
          next.splice(newIndex, 0, moved);
          onReorder(next.map((conn) => conn.id));
        }
      }
    },
    [connections, onReorder],
  );

  return {
    search,
    setSearch,
    filterMode,
    setFilterMode,
    healthResults,
    sensors,
    enabledCount,
    allCount,
    disabledCount,
    presetsCount,
    filteredConnections,
    filteredPresets,
    handleDragEnd,
  };
};
