import React from 'react';
import { Virtuoso, type Components } from 'react-virtuoso';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { type ThirdPartyConnection } from '@/types';
import type { TemplatePresetMeta } from '@/utils/third-party/thirdPartyApiProviders';
import { useI18n } from '@/contexts/I18nContext';
import { SortableProviderItem } from './provider-list/SortableProviderItem';
import type { useProviderListLogic } from './provider-list/useProviderListLogic';
import { ProviderListSearchAndFilter } from './provider-list/ProviderListSearchAndFilter';
import { ProviderAvatar } from './ProviderAvatar';

/** Rows rendered before DOM measurement kicks in; keeps short lists fully visible on first paint and in tests. */
const INITIAL_ITEM_COUNT = 60;

type ProviderListRow =
  | { kind: 'connection-header' }
  | { kind: 'preset-header' }
  | { kind: 'connection'; connection: ThirdPartyConnection }
  | { kind: 'preset'; preset: TemplatePresetMeta };

const RowItem = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, style, ...props }, ref) => (
    <div {...props} ref={ref} style={style} className="pb-1">
      {children}
    </div>
  ),
);
RowItem.displayName = 'ProviderListRowItem';

const providerListComponents: Components<ProviderListRow> = {
  Item: RowItem,
};

interface ProviderListProps {
  list: ReturnType<typeof useProviderListLogic>;
  selectedConnectionId: string | null;
  onSelectConnection: (id: string) => void;
  onAddConnection: () => void;
  onEditConnection: (connection: ThirdPartyConnection) => void;
  onDuplicateConnection: (connection: ThirdPartyConnection) => void;
  onDeleteConnection: (id: string) => void;
  onProbeConnection: (connection: ThirdPartyConnection) => void;
}

export const ProviderList: React.FC<ProviderListProps> = ({
  list,
  selectedConnectionId,
  onSelectConnection,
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
    presetsCount,
    filteredConnections,
    filteredPresets,
    handleDragEnd,
  } = list;
  const hasResults = filteredConnections.length > 0 || filteredPresets.length > 0;
  const isEmptySetup = !search.trim() && filterMode === 'all' && allCount === presetsCount;

  const rows = React.useMemo<ProviderListRow[]>(() => {
    const result: ProviderListRow[] = [];
    if (filteredConnections.length > 0) {
      result.push({ kind: 'connection-header' });
      filteredConnections.forEach((connection) => result.push({ kind: 'connection', connection }));
    }
    if (filteredPresets.length > 0) {
      result.push({ kind: 'preset-header' });
      filteredPresets.forEach((preset) => result.push({ kind: 'preset', preset }));
    }
    return result;
  }, [filteredConnections, filteredPresets]);

  const itemContent = React.useCallback(
    (_index: number, row: ProviderListRow | undefined) => {
      if (!row) return null;
      if (row.kind === 'connection-header') {
        return (
          <h3 className="px-2 py-0.5 text-xs font-medium text-[var(--theme-text-secondary)]">
            {t('thirdPartyProvidersList')}
          </h3>
        );
      }
      if (row.kind === 'preset-header') {
        return (
          <h3 className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-[var(--theme-text-secondary)] border-t border-[var(--theme-border-secondary)]/30 pt-1 mt-1">
            {t('thirdPartyTabPresets')}
            <span className="text-nano tabular-nums">{filteredPresets.length}</span>
          </h3>
        );
      }
      if (row.kind === 'preset') {
        const preset = row.preset;
        const presetKey = `preset:${preset.id}`;
        const isSelected = selectedConnectionId === presetKey;
        return (
          <button
            type="button"
            data-testid={`preset-item-${preset.id}`}
            onClick={() => onSelectConnection(presetKey)}
            aria-current={isSelected || undefined}
            className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] ${
              isSelected
                ? 'bg-[var(--theme-bg-secondary)] shadow-xs ring-1 ring-[var(--theme-border-focus)]/40 font-medium'
                : 'hover:bg-[var(--theme-bg-secondary)]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <ProviderAvatar name={preset.name} templateId={preset.id} size={26} />
              <div className="min-w-0 flex-1">
                <span className="block wrap-anywhere text-sm text-[var(--theme-text-primary)]">{preset.name}</span>
                {preset.description && (
                  <div className="mt-0.5 wrap-anywhere text-xs leading-snug text-[var(--theme-text-secondary)]">
                    {preset.description}
                  </div>
                )}
              </div>
            </div>
          </button>
        );
      }
      const connection = row.connection;
      return (
        <SortableProviderItem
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
      );
    },
    [
      filteredPresets.length,
      healthResults,
      onDeleteConnection,
      onDuplicateConnection,
      onEditConnection,
      onProbeConnection,
      onSelectConnection,
      selectedConnectionId,
      t,
    ],
  );

  const computeItemKey = React.useCallback((_index: number, row: ProviderListRow | undefined) => {
    if (!row) return _index;
    if (row.kind === 'connection-header') return 'header:connections';
    if (row.kind === 'preset-header') return 'header:presets';
    return row.kind === 'connection' ? row.connection.id : `preset:${row.preset.id}`;
  }, []);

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
        presetsCount={presetsCount}
        onAddConnection={onAddConnection}
      />

      <div className="flex min-h-0 flex-1 flex-col px-2 pt-2 pb-2">
        {isEmptySetup && (
          <p className="px-2 py-1.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
            {t('thirdPartyConnectionsEmpty')}
          </p>
        )}
        {!isEmptySetup && !hasResults && (
          <p role="status" className="px-2 py-1.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
            {t(search.trim() ? 'thirdPartyNoSearchResults' : 'thirdPartyNoProvidersInFilter')}
          </p>
        )}
        {rows.length > 0 && (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={filteredConnections.map((connection) => connection.id)}
              strategy={verticalListSortingStrategy}
            >
              <Virtuoso
                className="custom-scrollbar min-h-0 flex-1"
                style={{ height: '100%' }}
                data={rows}
                itemContent={itemContent}
                computeItemKey={computeItemKey}
                components={providerListComponents}
                initialItemCount={Math.min(INITIAL_ITEM_COUNT, rows.length)}
              />
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
};
