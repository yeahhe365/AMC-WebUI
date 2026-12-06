import React from 'react';
import { Loader2, Plus } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';

export interface MultimodalSearchActionBarProps {
  selectedCount: number;
  totalResultsCount: number;
  isInserting: boolean;
  onSelectAllToggle: () => void;
  onClearSelection: () => void;
  onBatchInsert: () => void | Promise<void>;
}

export const MultimodalSearchActionBar: React.FC<MultimodalSearchActionBarProps> = ({
  selectedCount,
  totalResultsCount,
  isInserting,
  onSelectAllToggle,
  onClearSelection,
  onBatchInsert,
}) => {
  const { t } = useI18n();

  if (selectedCount === 0) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-3 py-2 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-2">
        <span className="text-xs font-medium whitespace-nowrap text-[var(--theme-text-secondary)]">
          {interpolate(t('multimodalSearchSelectedCount'), { count: selectedCount })}
        </span>
        <button
          type="button"
          onClick={onSelectAllToggle}
          disabled={isInserting}
          className="min-h-9 cursor-pointer rounded-lg px-1 text-xs font-medium whitespace-nowrap text-[var(--theme-text-link)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:opacity-60"
        >
          {selectedCount === totalResultsCount ? t('multimodalSearchDeselectAll') : t('multimodalSearchSelectAll')}
        </button>
      </div>

      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClearSelection}
          disabled={isInserting}
          className="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-medium whitespace-nowrap text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={() => void onBatchInsert()}
          disabled={isInserting}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--theme-bg-accent)] px-3 text-xs font-semibold whitespace-nowrap text-[var(--theme-text-accent)] shadow-xs transition-colors hover:bg-[var(--theme-bg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border-focus)] disabled:opacity-50"
        >
          {isInserting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} strokeWidth={2.5} />}
          <span>{interpolate(t('multimodalSearchBatchInsert'), { count: selectedCount })}</span>
        </button>
      </div>
    </div>
  );
};
