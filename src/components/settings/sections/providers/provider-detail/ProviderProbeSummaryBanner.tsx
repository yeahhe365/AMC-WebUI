import React, { useState } from 'react';
import { AlertCircle, Info, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { BatchHealthCheckSummary } from '@/utils/model/modelHealthCheck';
import { formatLatency } from '@/utils/third-party/thirdPartyDiagnostics';
import { SMALL_ICON_BUTTON_CLASS } from '@/constants/buttonClasses';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { interpolate } from '@/i18n/interpolate';

export interface ProviderProbeSummaryBannerProps {
  batchSummary: BatchHealthCheckSummary | null;
  onDisableFailedModels?: () => void;
  onDismiss: () => void;
}

export const ProviderProbeSummaryBanner: React.FC<ProviderProbeSummaryBannerProps> = ({
  batchSummary,
  onDisableFailedModels,
  onDismiss,
}) => {
  const { t } = useI18n();
  const [isDisableConfirmOpen, setIsDisableConfirmOpen] = useState(false);

  if (!batchSummary || (batchSummary.errorCount === 0 && batchSummary.skippedCount === 0)) return null;
  const StatusIcon = batchSummary.errorCount > 0 ? AlertCircle : Info;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/50 px-3 py-2 text-xs">
      <div className="flex min-w-0 flex-[1_1_12rem] items-start gap-2" role="status">
        <StatusIcon
          size={15}
          className={`mt-0.5 shrink-0 ${batchSummary.errorCount > 0 ? 'text-[var(--theme-text-warning)]' : 'text-[var(--theme-text-secondary)]'}`}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5 leading-relaxed">
          <p className="font-medium text-[var(--theme-text-primary)]">
            {t('thirdPartyToastBatchProbeComplete', {
              success: batchSummary.successCount,
              error: batchSummary.errorCount,
              skipped: batchSummary.skippedCount,
            })}
          </p>
          {batchSummary.successCount > 0 && (
            <p className="text-[var(--theme-text-secondary)]">
              {t('thirdPartyProbeAverageLatency', { latency: formatLatency(batchSummary.avgLatencyMs) })}
            </p>
          )}
        </div>
      </div>
      <div className="ms-auto flex max-w-full items-center gap-2">
        {onDisableFailedModels && (
          <button
            type="button"
            onClick={() => setIsDisableConfirmOpen(true)}
            className="cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1.5 font-medium text-[var(--theme-text-warning)] transition-colors hover:bg-amber-500/25 focus-visible:outline-2"
          >
            {t('thirdPartyDisableFailedModels')}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className={`${SMALL_ICON_BUTTON_CLASS} grid size-8 shrink-0 cursor-pointer place-items-center`}
          aria-label={t('close')}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <ConfirmationModal
        isOpen={isDisableConfirmOpen}
        onClose={() => setIsDisableConfirmOpen(false)}
        onConfirm={() => {
          setIsDisableConfirmOpen(false);
          onDisableFailedModels?.();
        }}
        title={t('thirdPartyDisableFailedModelsConfirmTitle')}
        message={interpolate(t('thirdPartyDisableFailedModelsConfirmMessage'), { count: batchSummary.errorCount })}
        confirmLabel={t('thirdPartyDisableFailedModelsConfirmTitle')}
        cancelLabel={t('cancel')}
        isDanger
      />
    </div>
  );
};
