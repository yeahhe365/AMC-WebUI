import React from 'react';
import { Trash2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';

export interface CloudFilesFooterProps {
  selectedCount: number;
  onOpenBatchDeleteModal: () => void;
  onClose: () => void;
  onConfirmInsert: () => void;
}

export const CloudFilesFooter: React.FC<CloudFilesFooterProps> = ({
  selectedCount,
  onOpenBatchDeleteModal,
  onClose,
  onConfirmInsert,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/40 px-3 py-2 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs text-[var(--theme-text-secondary)]">
          {interpolate(t('cloudFilesSelectedCount'), { count: selectedCount.toString() })}
        </span>
        {selectedCount > 0 && (
          <button
            type="button"
            onClick={onOpenBatchDeleteModal}
            className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-1 text-xs font-medium text-[var(--theme-text-danger)] hover:bg-[var(--theme-text-danger)]/10 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            <Trash2 size={13} />
            <span>{interpolate(t('cloudFilesBatchDelete'), { count: selectedCount.toString() })}</span>
          </button>
        )}
      </div>

      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 cursor-pointer rounded-xl border border-[var(--theme-border-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={onConfirmInsert}
          disabled={selectedCount === 0}
          className="inline-flex min-h-9 cursor-pointer items-center rounded-xl bg-[var(--theme-bg-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--theme-text-accent)] transition-colors hover:bg-[var(--theme-bg-accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>{interpolate(t('cloudFilesInsertSelected'), { count: selectedCount.toString() })}</span>
        </button>
      </div>
    </div>
  );
};
