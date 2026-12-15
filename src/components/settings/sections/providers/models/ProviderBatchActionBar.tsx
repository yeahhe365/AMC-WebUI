import React from 'react';
import { Square, CheckSquare, MinusSquare, Eye, EyeOff, Activity, Trash2, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

const BATCH_BUTTON_CLASS = `inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2 font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`;

export interface ProviderBatchActionBarProps {
  selectedCount: number;
  totalCount: number;
  isAllSelected: boolean;
  isPartialSelected: boolean;
  onToggleSelectAll: () => void;
  onInvertSelection: () => void;
  onBatchSetVisible: (visible: boolean) => void;
  onBatchProbeSelected: () => void;
  onBatchDelete: () => void;
  onExitBatchMode: () => void;
  isCheckingBatch: boolean;
}

export const ProviderBatchActionBar: React.FC<ProviderBatchActionBarProps> = ({
  selectedCount,
  totalCount,
  isAllSelected,
  isPartialSelected,
  onToggleSelectAll,
  onInvertSelection,
  onBatchSetVisible,
  onBatchProbeSelected,
  onBatchDelete,
  onExitBatchMode,
  isCheckingBatch,
}) => {
  const { t } = useI18n();

  return (
    <div
      data-testid="batch-action-bar"
      className="flex flex-wrap items-center justify-between gap-x-2 rounded-lg bg-[var(--theme-bg-secondary)] px-1 py-1 text-xs animate-in fade-in duration-150"
    >
      <div className="flex flex-wrap items-center">
        <button type="button" onClick={onToggleSelectAll} className={BATCH_BUTTON_CLASS}>
          {isAllSelected ? (
            <CheckSquare size={13} className="text-[var(--theme-border-focus)]" />
          ) : isPartialSelected ? (
            <MinusSquare size={13} className="text-[var(--theme-border-focus)]" />
          ) : (
            <Square size={13} className="text-[var(--theme-text-secondary)]" />
          )}
          <span>
            {isAllSelected ? t('thirdPartyDeselectAll') || 'Deselect All' : t('thirdPartySelectAll') || 'Select All'}
          </span>
        </button>

        <button type="button" onClick={onInvertSelection} className={BATCH_BUTTON_CLASS}>
          {t('thirdPartyInvertSelection') || 'Invert'}
        </button>

        <span className="px-2 text-[var(--theme-text-secondary)] tabular-nums">
          {t('thirdPartySelectedCount', { selected: selectedCount, total: totalCount }) ||
            `${selectedCount} / ${totalCount} selected`}
        </span>
      </div>

      <div className="flex items-center flex-wrap">
        <button
          type="button"
          onClick={() => onBatchSetVisible(true)}
          disabled={selectedCount === 0}
          className={BATCH_BUTTON_CLASS}
          title={t('thirdPartyShowSelectedTooltip') || 'Show selected models'}
        >
          <Eye size={15} />
          <span className="@max-[28rem]/model-catalog:sr-only">{t('thirdPartyShow') || 'Show'}</span>
        </button>

        <button
          type="button"
          onClick={() => onBatchSetVisible(false)}
          disabled={selectedCount === 0}
          className={BATCH_BUTTON_CLASS}
          title={t('thirdPartyHideSelectedTooltip') || 'Hide selected models'}
        >
          <EyeOff size={15} />
          <span className="@max-[28rem]/model-catalog:sr-only">{t('thirdPartyHide') || 'Hide'}</span>
        </button>

        <button
          type="button"
          onClick={onBatchProbeSelected}
          disabled={selectedCount === 0 || isCheckingBatch}
          className={BATCH_BUTTON_CLASS}
          title={t('thirdPartyProbeSelectedTooltip') || 'Test selected models'}
        >
          <Activity size={15} />
          <span className="@max-[28rem]/model-catalog:sr-only">{t('thirdPartyProbeSelected') || 'Test Selected'}</span>
        </button>

        <button
          type="button"
          onClick={onBatchDelete}
          disabled={selectedCount === 0}
          className={`${BATCH_BUTTON_CLASS} text-[var(--theme-text-danger)] hover:text-[var(--theme-text-danger)]`}
          title={t('thirdPartyDeleteSelectedTooltip') || 'Delete selected models'}
        >
          <Trash2 size={15} />
          <span className="@max-[28rem]/model-catalog:sr-only">{t('delete') || 'Delete'}</span>
        </button>

        <button
          type="button"
          onClick={onExitBatchMode}
          className={BATCH_BUTTON_CLASS}
          title={t('thirdPartyExitBatchManageTooltip') || 'Exit batch mode'}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
