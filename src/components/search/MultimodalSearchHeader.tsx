import React from 'react';
import { Layers, RotateCw, X } from 'lucide-react';
import { Toggle } from '@/components/shared/Toggle';
import { useI18n } from '@/contexts/I18nContext';

export interface MultimodalSearchHeaderProps {
  isAutoIndexEnabled: boolean;
  setIsAutoIndexEnabled: (enabled: boolean) => void;
  isIndexing: boolean;
  onTriggerIndexing: () => void | Promise<void>;
  onClose: () => void;
}

export const MultimodalSearchHeader: React.FC<MultimodalSearchHeaderProps> = ({
  isAutoIndexEnabled,
  setIsAutoIndexEnabled,
  isIndexing,
  onTriggerIndexing,
  onClose,
}) => {
  const { t } = useI18n();

  return (
    <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-[var(--theme-border-primary)] px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-6">
      <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5">
        <Layers size={20} className="shrink-0 text-[var(--theme-text-secondary)]" />
        <h2 className="text-base leading-tight font-semibold text-[var(--theme-text-primary)] sm:text-lg">
          {t('multimodalSearchTitle')}
        </h2>
      </div>

      <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:row-start-1">
        <div
          className="flex min-h-9 items-center gap-2 rounded-full bg-[var(--theme-bg-secondary)] px-2.5"
          title={t('multimodalSearchAutoIndexTooltip')}
        >
          <label
            htmlFor="multimodal-auto-index-toggle"
            className="cursor-pointer text-xs font-medium whitespace-nowrap text-[var(--theme-text-secondary)] select-none"
          >
            {t('multimodalSearchAutoIndex')}
          </label>
          <Toggle
            id="multimodal-auto-index-toggle"
            checked={isAutoIndexEnabled}
            onChange={setIsAutoIndexEnabled}
            ariaLabel={t('multimodalSearchAutoIndex')}
          />
        </div>

        <button
          type="button"
          onClick={() => void onTriggerIndexing()}
          disabled={isIndexing}
          className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)] px-3 text-xs font-medium text-[var(--theme-text-primary)] transition-colors hover:border-[var(--theme-border-focus)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:opacity-60"
        >
          <RotateCw size={14} className={`shrink-0 ${isIndexing ? 'animate-spin' : ''}`} />
          <span>{t(isIndexing ? 'multimodalSearchIndexing' : 'multimodalSearchUpdateIndex')}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label={t('close')}
        className="col-start-2 row-start-1 flex size-9 cursor-pointer items-center justify-center rounded-full text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] sm:col-start-3"
      >
        <X size={18} />
      </button>
    </div>
  );
};
