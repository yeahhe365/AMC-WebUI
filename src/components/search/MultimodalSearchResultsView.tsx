import React, { type MouseEvent } from 'react';
import { AlertCircle, Layers } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import type { MultimodalSearchResult } from '@/services/embedding/embeddingTypes';
import type { MultimodalIndexError, MultimodalSearchError } from '@/stores/multimodalSearchStore';
import { MultimodalSearchResultCard } from './MultimodalSearchResultCard';

export interface MultimodalSearchResultsViewProps {
  isIndexing: boolean;
  indexProgress: { current: number; total: number; currentItemName?: string } | null;
  indexedCount: number;
  searchError: MultimodalSearchError | null;
  indexError: MultimodalIndexError | null;
  isSearching: boolean;
  hasSearched: boolean;
  results: MultimodalSearchResult[];
  selectedResultIds: Set<string>;
  isInserting: boolean;
  onToggleSelect: (id: string, e?: MouseEvent) => void;
  onInsertSingleItem: (result: MultimodalSearchResult) => void | Promise<void>;
  onDownloadItem: (result: MultimodalSearchResult) => void | Promise<void>;
  onJumpToSession: (sessionId?: string, messageId?: string) => void;
}

export const MultimodalSearchResultsView: React.FC<MultimodalSearchResultsViewProps> = ({
  isIndexing,
  indexProgress,
  indexedCount,
  searchError,
  indexError,
  isSearching,
  hasSearched,
  results,
  selectedResultIds,
  isInserting,
  onToggleSelect,
  onInsertSingleItem,
  onDownloadItem,
  onJumpToSession,
}) => {
  const { t } = useI18n();
  const indexedCountLabel = interpolate(t('multimodalSearchIndexedCount'), { count: indexedCount });
  const error = searchError ?? indexError;

  return (
    <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {isIndexing && indexProgress && (
        <div className="flex flex-col gap-1.5 border-b border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-4 py-2 sm:px-6">
          <div className="flex items-start justify-between gap-3 text-xs text-[var(--theme-text-secondary)]">
            <span className="min-w-0 font-medium wrap-break-word">
              {t('multimodalSearchIndexing')}
              {indexProgress.currentItemName ? ` (${indexProgress.currentItemName})` : ''}
            </span>
            <span className="shrink-0 font-mono text-[var(--theme-text-secondary)]">
              {indexProgress.current} / {indexProgress.total}
            </span>
          </div>
          <div className="w-full h-1 bg-[var(--theme-bg-tertiary)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--theme-text-primary)] transition-all duration-300"
              style={{
                width: `${indexProgress.total > 0 ? (indexProgress.current / indexProgress.total) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-4 my-3 flex items-start gap-2 rounded-xl border border-[var(--theme-text-danger)]/30 bg-[var(--theme-bg-danger)]/10 p-3 text-sm text-[var(--theme-text-danger)] sm:mx-6"
        >
          <AlertCircle size={15} className="shrink-0" />
          <span className="min-w-0 wrap-break-word">{t(error)}</span>
        </div>
      )}

      {!searchError && (
        <div className="px-4 py-4 sm:px-6">
          {isSearching ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((skeletonIndex) => (
                <div
                  key={skeletonIndex}
                  className="h-56 rounded-2xl bg-[var(--theme-bg-secondary)] animate-pulse border border-[var(--theme-border-primary)]"
                />
              ))}
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--theme-text-secondary)]">{indexedCountLabel}</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {results.map((result) => (
                  <MultimodalSearchResultCard
                    key={result.item.id}
                    result={result}
                    isSelected={selectedResultIds.has(result.item.id)}
                    isInserting={isInserting}
                    onToggleSelect={onToggleSelect}
                    onInsertSingleItem={onInsertSingleItem}
                    onDownloadItem={onDownloadItem}
                    onJumpToSession={onJumpToSession}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-4 text-center sm:py-8 [@media(max-height:480px)]:py-2">
              <div className="rounded-full bg-[var(--theme-bg-tertiary)] p-2.5 text-[var(--theme-text-secondary)]">
                <Layers size={24} strokeWidth={1.8} />
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--theme-text-primary)]">
                  {t(hasSearched ? 'multimodalSearchNoResults' : 'multimodalSearchSubtitle')}
                </p>
                <p className="mt-1 text-xs text-[var(--theme-text-secondary)]">{indexedCountLabel}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
