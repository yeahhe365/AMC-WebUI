import React from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import {
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';

interface ModelSyncFooterProps {
  selectedStaleCount: number;
  selectedNewCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export const ModelSyncFooter: React.FC<ModelSyncFooterProps> = ({
  selectedStaleCount,
  selectedNewCount,
  onClose,
  onConfirm,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--theme-border-secondary)]/60 bg-[var(--theme-bg-primary)] px-3 py-2.5 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--theme-text-secondary)]">
        {selectedStaleCount > 0 && (
          <span className="flex items-center gap-1 text-[var(--theme-text-danger)]">
            <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
            {t('thirdPartyWillPruneCount', { count: selectedStaleCount })}
          </span>
        )}
        {selectedNewCount > 0 && (
          <span className="font-medium text-[var(--theme-text-success)]">
            {t('thirdPartyWillAddCount', { count: selectedNewCount })}
          </span>
        )}
        {selectedStaleCount === 0 && selectedNewCount === 0 && <span>{t('thirdPartyNoModelChanges')}</span>}
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className={`${SETTINGS_SECONDARY_ACTION_BUTTON_CLASS} min-h-10 cursor-pointer`}
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`${SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} min-h-10 cursor-pointer`}
        >
          <Check size={14} aria-hidden="true" />
          <span>{t('thirdPartyApplyChanges')}</span>
        </button>
      </div>
    </div>
  );
};
