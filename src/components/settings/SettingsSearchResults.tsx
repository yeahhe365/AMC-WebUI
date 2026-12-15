import React, { useEffect, useRef } from 'react';
import { ChevronRight, SearchX } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_SEARCH_RESULTS_ID, settingsSearchOptionId } from '@/constants/settingsSearchCatalog';
import type { SettingsSearchResult } from '@/utils/settingsSearch';
import { HighlightedText } from './HighlightedText';

interface SettingsSearchResultsProps {
  results: SettingsSearchResult[];
  onSelect: (result: SettingsSearchResult) => void;
  selectedIndex?: number;
  /** Raw query used to highlight the matching terms in label / description. */
  query: string;
}

export const SettingsSearchResults: React.FC<SettingsSearchResultsProps> = ({
  results,
  onSelect,
  selectedIndex = 0,
  query,
}) => {
  const { t } = useI18n();
  const rootRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const selected = rootRef.current?.querySelector('[data-selected="true"]');
    if (selected instanceof HTMLElement) {
      selected.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, results]);

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-[var(--theme-text-secondary)] [@media(max-height:320px)]:py-0">
        <SearchX size={24} strokeWidth={1.5} aria-hidden="true" />
        {t('settingsSearchNoResults')}
      </div>
    );
  }

  const renderItem = (result: SettingsSearchResult, index: number) => {
    const isSelected = selectedIndex === index;
    const groupLabel = result.groupLabel !== result.tabLabel ? result.groupLabel : undefined;

    return (
      <li
        key={result.id}
        id={settingsSearchOptionId(index)}
        role="option"
        aria-selected={isSelected}
        data-selected={isSelected}
        onClick={() => onSelect(result)}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors wrap-anywhere ${
          isSelected ? 'bg-[var(--theme-bg-accent)]/10' : 'hover:bg-[var(--theme-bg-tertiary)]/50'
        }`}
      >
        <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 @lg/results:grid-cols-[1fr_fit-content(45%)]">
          <span className="block text-sm font-medium text-[var(--theme-text-primary)]">
            <HighlightedText text={result.label} query={query} />
          </span>
          {result.description && (
            <span className="line-clamp-2 @lg/results:col-span-2 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
              <HighlightedText text={result.description} query={query} />
            </span>
          )}
          <span className="flex flex-wrap items-center gap-1 text-xs text-[var(--theme-text-tertiary)] @lg/results:col-start-2 @lg/results:row-start-1">
            <span>{result.tabLabel}</span>
            {groupLabel && (
              <>
                <ChevronRight size={11} aria-hidden />
                <span>{groupLabel}</span>
              </>
            )}
          </span>
        </div>
        <ChevronRight
          size={16}
          strokeWidth={2}
          className="mt-0.5 flex-shrink-0 text-[var(--theme-text-secondary)]"
          aria-hidden
        />
      </li>
    );
  };

  return (
    <ul
      ref={rootRef}
      id={SETTINGS_SEARCH_RESULTS_ID}
      role="listbox"
      aria-label={t('settingsSearchResultsTitle')}
      className="@container/results space-y-1"
    >
      {results.map(renderItem)}
    </ul>
  );
};
