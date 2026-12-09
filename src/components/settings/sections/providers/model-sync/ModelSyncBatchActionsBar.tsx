import React from 'react';
import { Trash2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

interface ModelSyncBatchActionsBarProps {
  newModelsCount: number;
  staleModelsCount: number;
  selectedNewCount: number;
  selectedStaleCount: number;
  displayItemsCount: number;
  toggleAllNew: () => void;
  selectAllStaleForRemoval: () => void;
}

export const ModelSyncBatchActionsBar: React.FC<ModelSyncBatchActionsBarProps> = ({
  newModelsCount,
  staleModelsCount,
  selectedNewCount,
  selectedStaleCount,
  displayItemsCount,
  toggleAllNew,
  selectAllStaleForRemoval,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--theme-border-secondary)]/60 px-3 py-1.5 text-xs text-[var(--theme-text-secondary)] sm:px-4">
      <div className="flex flex-wrap items-center gap-x-3">
        {newModelsCount > 0 && (
          <label className="flex min-h-8 cursor-pointer items-center gap-1.5 select-none hover:text-[var(--theme-text-primary)]">
            <input
              type="checkbox"
              checked={selectedNewCount === newModelsCount && newModelsCount > 0}
              onChange={toggleAllNew}
              className={`size-4 shrink-0 cursor-pointer accent-[var(--theme-bg-accent)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            />
            <span>{t('thirdPartySelectAllNew', { selected: selectedNewCount, total: newModelsCount })}</span>
          </label>
        )}
        {staleModelsCount > 0 && (
          <button
            type="button"
            onClick={selectAllStaleForRemoval}
            className={`flex min-h-8 cursor-pointer items-center gap-1 rounded-md text-left font-medium text-[var(--theme-text-danger)] hover:underline ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
          >
            <Trash2 size={13} className="shrink-0" aria-hidden="true" />
            <span>
              {selectedStaleCount === staleModelsCount
                ? t('thirdPartyUncheckPruneStale')
                : t('thirdPartyCheckPruneStale')}{' '}
              ({selectedStaleCount}/{staleModelsCount})
            </span>
          </button>
        )}
      </div>
      <span role="status" className="text-[11px] tabular-nums">
        {t('thirdPartyDisplayItems', { count: displayItemsCount })}
      </span>
    </div>
  );
};
