import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import { type ApiMode, type ModelOption } from '@/types';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { useI18n } from '@/contexts/I18nContext';
import {
  buildModelCatalog,
  buildModelCatalogSections,
  filterModelCatalog,
  getSettingsModelOptionId,
  type ModelCatalogEntry,
} from '@/utils/model/modelCatalog';
import { ModelCatalogList } from '@/components/shared/ModelCatalogList';
import { ModelPickerSearchInput } from '@/components/shared/ModelPickerSearchInput';
import { useModelPickerNavigation } from '@/hooks/ui/useModelPickerNavigation';

interface ModelListViewProps {
  availableModels: ModelOption[];
  selectedModelId: string;
  selectedApiMode?: ApiMode;
  onSelectModel: (id: string, apiMode?: ApiMode) => void;
  /** Badge text for the selected model; see ModelCatalogList.activeBadgeLabel. */
  activeBadgeLabel?: string;
}

export const ModelListView: React.FC<ModelListViewProps> = ({
  availableModels,
  selectedModelId,
  selectedApiMode,
  onSelectModel,
  activeBadgeLabel,
}) => {
  const { t } = useI18n();
  const listboxId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const [query, setQuery] = useState('');
  const catalog = useMemo(() => {
    const effectiveModels = availableModels.filter(
      (model) => model.visibleInSelector !== false || model.id === selectedModelId,
    );
    return buildModelCatalog(effectiveModels);
  }, [availableModels, selectedModelId]);
  const sections = useMemo(() => buildModelCatalogSections(filterModelCatalog(catalog, query)), [catalog, query]);
  const entries = useMemo(() => sections.flatMap((section) => section.entries), [sections]);
  const isSelected = (entry: ModelCatalogEntry) =>
    entry.id === selectedModelId &&
    (!selectedApiMode || !entry.model.apiMode || entry.model.apiMode === selectedApiMode);
  const selectEntry = (entry: ModelCatalogEntry) => onSelectModel(entry.id, entry.model.apiMode);
  const navigation = useModelPickerNavigation(entries, isSelected, selectEntry, true);
  const activeEntry = entries[navigation.activeIndex];
  const activeDescendantId = activeEntry ? getSettingsModelOptionId(listboxId, activeEntry) : undefined;

  useLayoutEffect(() => {
    if (navigation.activeIndex < 0) return;
    virtuosoRef.current?.scrollIntoView({ index: navigation.activeIndex, behavior: 'auto' });
  }, [navigation.activeIndex]);

  const handleScrollerReady = React.useCallback((scroller: HTMLElement | null) => {
    listRef.current = scroller as HTMLDivElement | null;
  }, []);

  return (
    <div
      data-testid="settings-model-list-container"
      className="flex h-full min-h-0 flex-col"
      onKeyDown={(event) => {
        if (
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          ['ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)
        ) {
          navigation.handleKeyDown(event);
        }
      }}
    >
      <ModelPickerSearchInput
        listboxId={listboxId}
        activeDescendantId={activeDescendantId}
        value={query}
        onChange={(nextQuery) => {
          setQuery(nextQuery);
          navigation.setActiveIndex(-1);
          if (listRef.current) listRef.current.scrollTop = 0;
        }}
      />
      {sections.length === 0 ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={t('settingsChangeModel')}
          className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
        >
          {availableModels.length === 0 && (
            <div className="p-4 text-center text-xs text-[var(--theme-text-secondary)] italic">
              {t('chatBehaviorModelNoModels')}
            </div>
          )}
          {availableModels.length > 0 && (
            <div className="p-4 text-center text-xs text-[var(--theme-text-secondary)] italic">
              {t('modelPickerNoResults')}
            </div>
          )}
        </div>
      ) : (
        <div
          id={listboxId}
          role="listbox"
          aria-label={t('settingsChangeModel')}
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-2"
        >
          <ModelCatalogList
            sections={sections}
            variant="settings"
            optionIdPrefix={listboxId}
            renderModelIcon={getModelIcon}
            activeBadgeLabel={activeBadgeLabel}
            activeEntry={activeEntry}
            isEntrySelected={isSelected}
            onSelectEntry={selectEntry}
            onScrollerReady={handleScrollerReady}
            virtualRef={virtuosoRef}
          />
        </div>
      )}
    </div>
  );
};
