import React from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import {
  SETTINGS_SEARCH_INPUT_CLASS,
  SETTINGS_SEGMENTED_ACTIVE_CLASS,
  SETTINGS_SEGMENTED_IDLE_CLASS,
} from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import type { ProviderListFilterMode } from '@/stores/providerUiStore';

interface ProviderListSearchAndFilterProps {
  search: string;
  setSearch: (query: string) => void;
  filterMode: ProviderListFilterMode;
  setFilterMode: (mode: ProviderListFilterMode) => void;
  enabledCount: number;
  allCount: number;
  disabledCount: number;
  presetsCount: number;
  onAddConnection: () => void;
}

export const ProviderListSearchAndFilter: React.FC<ProviderListSearchAndFilterProps> = ({
  search,
  setSearch,
  filterMode,
  setFilterMode,
  enabledCount,
  allCount,
  disabledCount,
  presetsCount,
  onAddConnection,
}) => {
  const { t } = useI18n();
  const searchRef = React.useRef<HTMLInputElement>(null);
  const filters = [
    { mode: 'all', label: t('thirdPartyFilterAll'), count: allCount },
    { mode: 'enabled', label: t('thirdPartyFilterEnabled'), count: enabledCount },
    { mode: 'disabled', label: t('thirdPartyFilterDisabled'), count: disabledCount },
    { mode: 'presets', label: t('thirdPartyFilterPresets'), count: presetsCount },
  ] as const;

  return (
    <div className="@container/provider-list shrink-0 p-3 pb-1">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[min(100%,12rem)] flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)] pointer-events-none"
            />
            <input
              type="text"
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || event.nativeEvent.isComposing || !search) return;
                event.preventDefault();
                event.stopPropagation();
                setSearch('');
              }}
              placeholder={t('thirdPartySearchPlaceholder')}
              aria-label={t('thirdPartySearchPlaceholder')}
              className={`${SETTINGS_SEARCH_INPUT_CLASS} pointer-coarse:min-h-11 ${search ? 'pr-11' : ''}`}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  searchRef.current?.focus();
                }}
                aria-label={t('settingsSearchClearAria')}
                className={`absolute right-0 top-1/2 grid size-10 pointer-coarse:size-11 -translate-y-1/2 place-items-center rounded-lg text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] transition-colors ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            data-settings-item="providers-add"
            onClick={onAddConnection}
            title={t('thirdPartyAddCustomConnection')}
            aria-label={t('thirdPartyAddCustomConnection')}
            className="flex size-10 pointer-coarse:size-11 shrink-0 items-center justify-center rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
        <div
          role="group"
          aria-label={t('thirdPartyFilterStatus')}
          className="grid w-full grid-cols-2 gap-0.5 rounded-lg bg-[var(--theme-bg-tertiary)]/60 p-0.5 @min-[18rem]/provider-list:[&:lang(zh)]:grid-cols-4 @min-[24rem]/provider-list:grid-cols-4 @min-[34rem]/provider-list:w-auto"
        >
          {filters.map(({ mode, label, count }) => (
            <button
              type="button"
              key={mode}
              onClick={() => setFilterMode(mode)}
              aria-pressed={filterMode === mode}
              className={`${filterMode === mode ? SETTINGS_SEGMENTED_ACTIVE_CLASS : SETTINGS_SEGMENTED_IDLE_CLASS} min-w-0 px-1! min-h-8 pointer-coarse:min-h-11 text-center wrap-anywhere`}
            >
              {label} <span className="text-nano tabular-nums text-[var(--theme-text-secondary)]">{count}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
