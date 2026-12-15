import React from 'react';
import { Virtuoso, type Components } from 'react-virtuoso';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { type ThirdPartyConnection } from '@/types';
import type { TemplatePresetMeta } from '@/utils/third-party/thirdPartyApiProviders';
import { TEMPLATE_DEFAULTS } from '@/utils/third-party/presets';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_NAV_ACTIVE_CLASS, SETTINGS_NAV_IDLE_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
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
          <h3 className="px-2 py-1.5 text-xs font-medium text-[var(--theme-text-secondary)]">
            {t('thirdPartyTabPresets')}
          </h3>
        );
      }
      if (row.kind === 'preset') {
        const preset = row.preset;
        const presetKey = `preset:${preset.id}`;
        const isSelected = selectedConnectionId === presetKey;
        const { models, modelId } = TEMPLATE_DEFAULTS[preset.id];
        const defaultModel = models.find((model) => model.id === modelId);
        return (
          <button
            type="button"
            data-testid={`preset-item-${preset.id}`}
            onClick={() => onSelectConnection(presetKey)}
            aria-current={isSelected || undefined}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${FOCUS_VISIBLE_RING_INSET_CLASS} ${
              isSelected ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS
            }`}
          >
            <div aria-hidden="true">
              <ProviderAvatar name={preset.name} templateId={preset.id} size={26} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block wrap-anywhere text-sm text-[var(--theme-text-primary)]">{preset.name}</span>
              <div className="mt-0.5 flex gap-1.5 text-xs font-normal text-[var(--theme-text-secondary)]">
                <span className="truncate">{defaultModel?.name || modelId}</span>
                {models.length > 1 && <span className="shrink-0 tabular-nums">+{models.length - 1}</span>}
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
          <p className="px-2 py-1.5 text-xs leading-relaxed text-[var(--theme-text-secondary)] [@media(max-height:480px)]:sr-only">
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
