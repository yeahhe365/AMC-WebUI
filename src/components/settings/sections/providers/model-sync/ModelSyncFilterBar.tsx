import React, { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_SEGMENTED_ACTIVE_CLASS, SETTINGS_SEGMENTED_IDLE_CLASS } from '@/constants/designTokens';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import type { FilterTab } from './types';

interface ModelSyncFilterBarProps {
  filterTab: FilterTab;
  setFilterTab: (tab: FilterTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  totalRemote: number;
  newCount: number;
  existingCount: number;
  staleCount: number;
}

export const ModelSyncFilterBar: React.FC<ModelSyncFilterBarProps> = ({
  filterTab,
  setFilterTab,
  searchQuery,
  setSearchQuery,
  totalRemote,
  newCount,
  existingCount,
  staleCount,
}) => {
  const { t } = useI18n();
  const searchRef = useRef<HTMLInputElement>(null);
  const searchLabel = t('settingsOpenAICompatibleModelSearch');
  const filters: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: t('settingsOpenAICompatibleTabAll'), count: totalRemote + staleCount },
    { id: 'new', label: t('settingsOpenAICompatibleTabNew'), count: newCount },
    { id: 'existing', label: t('settingsOpenAICompatibleTabExisting'), count: existingCount },
    { id: 'stale', label: t('thirdPartyTabStale'), count: staleCount },
  ];

  return (
    <div className="flex shrink-0 flex-col gap-2 border-b border-[var(--theme-border-secondary)]/60 px-3 py-2.5 @min-[34rem]/model-sync:flex-row @min-[34rem]/model-sync:items-center @min-[34rem]/model-sync:justify-between sm:px-4">
      <div
        className="flex flex-wrap gap-0.5 rounded-lg bg-[var(--theme-bg-tertiary)]/60 p-0.5"
        role="group"
        aria-label={t('thirdPartyFilterStatus')}
      >
        {filters
          .filter(({ id, count }) => id !== 'stale' || count > 0)
          .map(({ id, label, count }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              aria-pressed={filterTab === id}
              className={`${filterTab === id ? SETTINGS_SEGMENTED_ACTIVE_CLASS : SETTINGS_SEGMENTED_IDLE_CLASS} inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap @max-[22rem]/model-sync:px-1.5`}
            >
              <span>{label}</span>
              <span className="text-[10px] text-[var(--theme-text-secondary)] tabular-nums">{count}</span>
            </button>
          ))}
      </div>

      <div className="relative min-w-0 @min-[34rem]/model-sync:w-56">
        <Search
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)]"
        />
        <input
          ref={searchRef}
          type="text"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
          className={`${SETTINGS_INPUT_CLASS} h-9 w-full rounded-lg border pl-8 pr-9 text-sm focus:outline-none focus:ring-2`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              searchRef.current?.focus();
            }}
            aria-label={t('settingsSearchClearAria')}
            className={`absolute inset-y-0 right-0 grid w-9 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
