import React from 'react';
import { Cloud, Loader2, RefreshCw, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';

export interface CloudFilesHeaderProps {
  isLoading: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onClose: () => void;
}

export const CloudFilesHeader: React.FC<CloudFilesHeaderProps> = ({ isLoading, isRefreshing, onRefresh, onClose }) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/40 px-3 py-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]">
          <Cloud size={18} aria-hidden="true" />
        </span>
        <h2 className="min-w-0 text-base font-semibold leading-tight text-[var(--theme-text-primary)]">
          {t('cloudFilesModalTitle')}
        </h2>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading || isRefreshing}
          className={`${MODAL_CLOSE_BUTTON_CLASS} disabled:opacity-50`}
          title={t('refresh')}
          aria-label={t('refresh')}
        >
          {isRefreshing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
        <button type="button" onClick={onClose} className={MODAL_CLOSE_BUTTON_CLASS} aria-label={t('close')}>
          <X size={18} />
        </button>
      </div>
    </div>
  );
};
