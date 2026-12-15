import React, { useId, useMemo, useState } from 'react';
import type { ModelOption } from '@/types';
import { getModelIcon } from '@/components/shared/ModelIcon';
import { useI18n } from '@/contexts/I18nContext';
import {
  buildModelCatalog,
  buildModelCatalogSections,
  filterModelCatalog,
  type ModelCatalogEntry,
} from '@/utils/model/modelCatalog';
import { ModelCatalogList } from '@/components/shared/ModelCatalogList';
import { ModelPickerSearchInput } from '@/components/shared/ModelPickerSearchInput';
import { useModelPickerNavigation } from '@/hooks/ui/useModelPickerNavigation';

interface ModelListViewProps {
  availableModels: ModelOption[];
  selectedModel?: ModelOption;
  onSelectModel: (model: ModelOption) => void;
}

export const ModelListView: React.FC<ModelListViewProps> = ({ availableModels, selectedModel, onSelectModel }) => {
  const { t } = useI18n();
  const listboxId = useId();
  const [query, setQuery] = useState('');
  const catalog = useMemo(() => {
    const effectiveModels = availableModels.filter(
      (model) => model.visibleInSelector !== false || model === selectedModel,
    );
    return buildModelCatalog(effectiveModels, t);
  }, [availableModels, selectedModel, t]);
  const sections = useMemo(() => buildModelCatalogSections(filterModelCatalog(catalog, query)), [catalog, query]);
  const entries = useMemo(() => sections.flatMap((section) => section.entries), [sections]);
  const isSelected = (entry: ModelCatalogEntry) => entry.model === selectedModel;
  const selectEntry = (entry: ModelCatalogEntry) => onSelectModel(entry.model);
  const navigation = useModelPickerNavigation(entries, isSelected, selectEntry, query, true);
  const activeEntry = entries[navigation.activeIndex];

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
        activeDescendantId={navigation.activeDescendantId}
        value={query}
        onChange={setQuery}
      />
      {sections.length === 0 && (
        <div role="status" className="p-4 text-center text-sm text-[var(--theme-text-secondary)]">
          {t(query.trim() ? 'modelPickerNoResults' : 'chatBehaviorModelNoModels')}
        </div>
      )}
      <div
        id={listboxId}
        role="listbox"
        aria-label={t('settingsChangeModel')}
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-2"
      >
        {sections.length > 0 && (
          <ModelCatalogList
            sections={sections}
            variant="settings"
            optionIdPrefix={listboxId}
            renderModelIcon={getModelIcon}
            activeBadgeLabel={t('settingsDefaultModelBadge')}
            activeEntry={activeEntry}
            isEntrySelected={isSelected}
            onSelectEntry={selectEntry}
            {...navigation.listProps}
          />
        )}
      </div>
    </div>
  );
};
