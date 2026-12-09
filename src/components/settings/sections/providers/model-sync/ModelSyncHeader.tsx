import React from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';

interface ModelSyncHeaderProps {
  titleId: string;
  connectionName: string;
  totalRemote: number;
  onClose: () => void;
}

export const ModelSyncHeader: React.FC<ModelSyncHeaderProps> = ({ titleId, connectionName, totalRemote, onClose }) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)]/60 px-4 py-2.5">
      <div className="min-w-0">
        <h2 id={titleId} className="text-base font-semibold leading-tight">
          {t('thirdPartySyncModelsTitle')}
        </h2>
        <p className="mt-1 flex items-baseline gap-2 text-xs text-[var(--theme-text-secondary)]">
          <span className="min-w-0 truncate" title={connectionName}>
            <span className="sr-only">{t('thirdPartyProvider')} </span>
            {connectionName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{t('thirdPartyRemoteFoundModels', { count: totalRemote })}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className={`${MODAL_CLOSE_BUTTON_CLASS} grid size-10 shrink-0 cursor-pointer place-items-center`}
        aria-label={t('close')}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
};
