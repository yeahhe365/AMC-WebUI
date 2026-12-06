import React, { useEffect, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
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
      <div className={`${SETTINGS_SECTION_CARD_CLASS} text-sm text-[var(--theme-text-secondary)]`}>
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
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[var(--theme-bg-tertiary)]/50 ${
          isSelected ? 'bg-[var(--theme-bg-accent)]/10 ring-1 ring-inset ring-[var(--theme-border-focus)]/40' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--theme-text-primary)]">
            <HighlightedText text={result.label} query={query} />
          </span>
          {result.description && (
            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-[var(--theme-text-secondary)]">
              <HighlightedText text={result.description} query={query} />
            </span>
          )}
          <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[var(--theme-text-secondary)]">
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
          strokeWidth={1.75}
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
      className="space-y-0.5"
    >
      {results.map(renderItem)}
    </ul>
  );
};
