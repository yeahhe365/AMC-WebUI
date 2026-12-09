import React, { type RefObject } from 'react';
import { Search, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { CloudFileCategoryFilter } from './useCloudFilesLogic';

export interface CloudFilesToolbarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  categoryFilter: CloudFileCategoryFilter;
  setCategoryFilter: (category: CloudFileCategoryFilter) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const categories = [
  ['all', 'cloudFilesFilterAll'],
  ['video', 'cloudFilesFilterVideo'],
  ['audio', 'cloudFilesFilterAudio'],
  ['document', 'cloudFilesFilterDocument'],
  ['image', 'cloudFilesFilterImage'],
] as const;

export const CloudFilesToolbar: React.FC<CloudFilesToolbarProps> = ({
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  searchInputRef,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)] px-3 py-2 sm:px-4">
      <div className="relative min-w-36 flex-1">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
        />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
          className="h-9 w-full rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] pl-8 pr-8 text-xs text-[var(--theme-text-primary)] placeholder:text-[var(--theme-text-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              searchInputRef.current?.focus();
            }}
            aria-label={t('historySearchClearAria')}
            className="absolute inset-y-0 right-0 grid w-8 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label={t('filter')}
        className="flex min-w-0 flex-wrap items-center gap-0.5 rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] p-0.5 text-xs font-medium"
      >
        {categories.map(([category, label]) => (
          <button
            key={category}
            type="button"
            aria-pressed={categoryFilter === category}
            onClick={() => setCategoryFilter(category)}
            className="min-h-7 cursor-pointer rounded-lg px-2 py-1 text-[var(--theme-text-secondary)] transition-colors hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] aria-pressed:bg-[var(--theme-bg-primary)] aria-pressed:font-semibold aria-pressed:text-[var(--theme-text-primary)] aria-pressed:shadow-xs"
          >
            {t(label)}
          </button>
        ))}
      </div>
    </div>
  );
};
