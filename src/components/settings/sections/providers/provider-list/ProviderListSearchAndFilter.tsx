import React from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_SEGMENTED_ACTIVE_CLASS, SETTINGS_SEGMENTED_IDLE_CLASS } from '@/constants/designTokens';

interface ProviderListSearchAndFilterProps {
  search: string;
  setSearch: (query: string) => void;
  filterMode: 'all' | 'enabled' | 'disabled';
  setFilterMode: (mode: 'all' | 'enabled' | 'disabled') => void;
  enabledCount: number;
  allCount: number;
  disabledCount: number;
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
  onAddConnection,
}) => {
  const { t } = useI18n();
  const filters = [
    { mode: 'all', label: t('thirdPartyFilterAll'), count: allCount },
    { mode: 'enabled', label: t('thirdPartyFilterEnabled'), count: enabledCount },
    { mode: 'disabled', label: t('thirdPartyFilterDisabled'), count: disabledCount },
  ] as const;

  return (
    <div className="@container/provider-list shrink-0 border-b border-[var(--theme-border-secondary)]/40 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[min(100%,12rem)] flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)]/60 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('thirdPartySearchPlaceholder')}
              aria-label={t('thirdPartySearchPlaceholder')}
              className="h-9 w-full rounded-lg border border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-primary)] pl-8 pr-7 text-xs text-[var(--theme-text-primary)] placeholder:text-[var(--theme-text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--theme-border-focus)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={t('settingsSearchClearAria')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] transition-colors"
              >
                <X size={12} />
              </button>
            )}
          </div>
          <button
            type="button"
            data-settings-item="providers-add"
            onClick={onAddConnection}
            title={t('thirdPartyAddCustomConnection')}
            aria-label={t('thirdPartyAddCustomConnection')}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-0.5 rounded-lg bg-[var(--theme-bg-tertiary)]/60 p-0.5 @max-[30rem]/provider-list:w-full">
          {filters.map(({ mode, label, count }) => (
            <button
              type="button"
              key={mode}
              onClick={() => setFilterMode(mode)}
              aria-pressed={filterMode === mode}
              className={`${filterMode === mode ? SETTINGS_SEGMENTED_ACTIVE_CLASS : SETTINGS_SEGMENTED_IDLE_CLASS} min-w-0 grow px-1.5`}
            >
              {label} <span className="text-[10px] tabular-nums text-[var(--theme-text-secondary)]">{count}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
