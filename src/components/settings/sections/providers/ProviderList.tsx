import React from 'react';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { type ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SortableProviderItem } from './provider-list/SortableProviderItem';
import { useProviderListLogic } from './provider-list/useProviderListLogic';
import { ProviderListSearchAndFilter } from './provider-list/ProviderListSearchAndFilter';
import { UnconfiguredPresetsList } from './provider-list/UnconfiguredPresetsList';

interface ProviderListProps {
  connections: ThirdPartyConnection[];
  selectedConnectionId: string | null;
  onSelectConnection: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
  onAddConnection: () => void;
  onEditConnection: (connection: ThirdPartyConnection) => void;
  onDuplicateConnection: (connection: ThirdPartyConnection) => void;
  onDeleteConnection: (id: string) => void;
  onProbeConnection: (connection: ThirdPartyConnection) => void;
}

export const ProviderList: React.FC<ProviderListProps> = ({
  connections,
  selectedConnectionId,
  onSelectConnection,
  onReorder,
  onAddConnection,
  onEditConnection,
  onDuplicateConnection,
  onDeleteConnection,
  onProbeConnection,
}) => {
  const { t } = useI18n();

  const {
    search,
    setSearch,
    filterMode,
    setFilterMode,
    healthResults,
    sensors,
    enabledCount,
    allCount,
    disabledCount,
    filteredConnections,
    filteredPresets,
    handleDragEnd,
  } = useProviderListLogic({
    connections,
    onReorder,
  });

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-[var(--theme-bg-secondary)]/25 select-none">
      <ProviderListSearchAndFilter
        search={search}
        setSearch={setSearch}
        filterMode={filterMode}
        setFilterMode={setFilterMode}
        enabledCount={enabledCount}
        allCount={allCount}
        disabledCount={disabledCount}
        onAddConnection={onAddConnection}
      />

      <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-2">
        <div className="space-y-1">
          {filteredConnections.length === 0 ? (
            <div className="px-2 py-1.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
              {search ? t('thirdPartyNoSearchResults') : t('thirdPartyConnectionsEmpty')}
            </div>
          ) : (
            <>
              <h3 className="px-2 py-0.5 text-xs font-medium text-[var(--theme-text-secondary)]">
                {t('thirdPartyProvidersList')}
              </h3>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext
                  items={filteredConnections.map((connection) => connection.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {filteredConnections.map((connection) => (
                    <SortableProviderItem
                      key={connection.id}
                      connection={connection}
                      isSelected={connection.id === selectedConnectionId}
                      healthResult={healthResults[connection.id]}
                      onSelect={() => onSelectConnection(connection.id)}
                      onEdit={() => onEditConnection(connection)}
                      onDuplicate={() => onDuplicateConnection(connection)}
                      onDelete={() => onDeleteConnection(connection.id)}
                      onProbe={() => onProbeConnection(connection)}
                      t={t}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </>
          )}
        </div>

        <UnconfiguredPresetsList
          filteredPresets={filteredPresets}
          selectedConnectionId={selectedConnectionId}
          onSelectConnection={onSelectConnection}
        />
      </div>
    </div>
  );
};
