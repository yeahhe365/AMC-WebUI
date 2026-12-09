import { useMemo, useCallback } from 'react';
import { KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { ThirdPartyConnection } from '@/types';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { TEMPLATE_PRESETS } from '@/utils/third-party/thirdPartyApiProviders';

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

  const unconfiguredPresets = useMemo(() => {
    return TEMPLATE_PRESETS.filter((preset) => !configuredTemplateIds.has(preset.id));
  }, [configuredTemplateIds]);

  const enabledCount = useMemo(() => {
    return connections.filter((conn) => conn.enabled).length;
  }, [connections]);

  const presetsCount = unconfiguredPresets.length;
  const allCount = connections.length + presetsCount;
  const disabledCount = connections.length - enabledCount;
  const query = search.trim().toLowerCase();

  const filteredConnections = useMemo(() => {
    if (filterMode === 'presets') return [];
    return connections
      .filter((conn) => {
        if (filterMode === 'enabled') return conn.enabled;
        if (filterMode === 'disabled') return !conn.enabled;
        return true;
      })
      .filter((conn) => {
        if (!query) return true;
        return (
          conn.name.toLowerCase().includes(query) ||
          (conn.notes && conn.notes.toLowerCase().includes(query)) ||
          conn.templateId.toLowerCase().includes(query) ||
          conn.models.some(
            (model) =>
              model.id.toLowerCase().includes(query) || (model.name && model.name.toLowerCase().includes(query)),
          )
        );
      });
  }, [connections, filterMode, query]);

  const filteredPresets = useMemo(() => {
    if (filterMode === 'enabled' || filterMode === 'disabled') return [];
    return unconfiguredPresets.filter((preset) => {
      if (!query) return true;
      return (
        preset.name.toLowerCase().includes(query) ||
        preset.id.toLowerCase().includes(query) ||
        (preset.description && preset.description.toLowerCase().includes(query))
      );
    });
  }, [filterMode, unconfiguredPresets, query]);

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
