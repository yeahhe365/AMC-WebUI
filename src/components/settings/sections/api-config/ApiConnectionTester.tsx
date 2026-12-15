import React, { useId } from 'react';
import { Activity, AlertCircle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Select } from '@/components/shared/Select';
import { type ModelOption } from '@/types';
import { SETTINGS_ERROR_NOTICE_CLASS } from '@/constants/designTokens';
import { extractApiErrorMessage } from '@/utils/errorMessage';
import { formatLatency, getLatencyBadgeStyles, type LatencyGrade } from '@/utils/third-party/thirdPartyDiagnostics';
import type { GeminiKeyTestResult, GeminiTestResult } from '@/stores/providerUiStore';
import { ConnectionErrorDetails } from './ConnectionErrorDetails';

const KEY_TEST_STATUS = {
  success: { icon: CheckCircle2, label: 'apiConfigTestSuccess', color: 'text-[var(--theme-text-success)]' },
  partial: { icon: AlertCircle, label: 'apiConfigTestPartialSuccess', color: 'text-[var(--theme-text-warning)]' },
  error: { icon: XCircle, label: 'apiConfigTestFailed', color: 'text-[var(--theme-text-danger)]' },
};

const ApiKeyTestResults: React.FC<{ status: GeminiTestResult['status']; results: GeminiKeyTestResult[] }> = ({
  status,
  results,
}) => {
  const { t } = useI18n();
  const { icon: StatusIcon, label, color } = KEY_TEST_STATUS[status];
  const successCount = results.filter((result) => result.status === 'success').length;

  return (
    <div className="rounded-lg border border-[var(--theme-border-secondary)]/70 bg-[var(--theme-bg-secondary)]/35 px-3 text-[var(--theme-text-primary)]">
      <div role={status === 'error' ? 'alert' : 'status'} className="flex items-start gap-2 py-2.5">
        <StatusIcon size={16} className={`mt-0.5 shrink-0 ${color}`} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{t(label)}</p>
          <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
            {t('apiConfigTestKeySummary', { success: successCount, total: results.length })}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-[var(--theme-border-secondary)]/50 border-t border-[var(--theme-border-secondary)]/50">
        {results.map((result, index) => {
          const outcome = KEY_TEST_STATUS[result.status];
          return (
            <li key={index} className="space-y-1 py-2 text-xs">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-medium">{t('apiConfigTestKeyNumber', { number: index + 1 })}</span>
                <span className={outcome.color}>{t(outcome.label)}</span>
                <span className="ms-auto text-[var(--theme-text-secondary)] tabular-nums">
                  {formatLatency(result.latencyMs)}
                </span>
              </div>
              {result.messageKey && (
                <p className="leading-relaxed text-[var(--theme-text-secondary)]">{t(result.messageKey)}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

interface ApiConnectionTesterProps {
  onTest: () => void;
  testStatus: 'idle' | 'testing' | GeminiTestResult['status'];
  testMessage: string | null;
  isTestDisabled: boolean;
  availableModels?: ModelOption[];
  testModelId?: string;
  onModelChange?: (id: string) => void;
  testModelSelectId?: string;
  latencyMs?: number | null;
  latencyGrade?: LatencyGrade | null;
  keyResults?: GeminiKeyTestResult[];
  diagnosticTip?: string | null;
  errorSummary?: string | null;
  disabledReason?: string;
}

export const ApiConnectionTester: React.FC<ApiConnectionTesterProps> = ({
  onTest,
  testStatus,
  testMessage,
  isTestDisabled,
  availableModels,
  testModelId,
  onModelChange,
  testModelSelectId = 'api-test-model',
  latencyMs,
  latencyGrade,
  keyResults,
  diagnosticTip,
  errorSummary,
  disabledReason,
}) => {
  const { t } = useI18n();
  const disabledReasonId = useId();
  const badgeStyles = latencyGrade ? getLatencyBadgeStyles(latencyGrade) : null;
  const errorMessage =
    testStatus === 'error' ? errorSummary || (testMessage && extractApiErrorMessage(testMessage)) : null;

  const gradeLabel =
    latencyGrade === 'fast'
      ? t('apiConfigLatencyFast')
      : latencyGrade === 'normal'
        ? t('apiConfigLatencyNormal')
        : latencyGrade === 'slow'
          ? t('apiConfigLatencySlow')
          : null;

  return (
    <div className="@container/tester flex flex-col gap-2.5">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <button
          type="button"
          onClick={onTest}
          disabled={isTestDisabled}
          aria-describedby={disabledReason ? disabledReasonId : undefined}
          title={t('apiConfigTestConnection')}
          className="flex min-h-11 max-w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-[var(--theme-text-link)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {testStatus === 'testing' ? (
            <Loader2 size={16} className="shrink-0 animate-spin" aria-hidden />
          ) : (
            <Activity size={16} className="shrink-0" aria-hidden />
          )}
          <span>{testStatus === 'testing' ? t('apiConfigTesting') : t('settingsTestConnection')}</span>
        </button>
        {testStatus === 'idle' && (
          <span className="ms-auto text-sm text-[var(--theme-text-secondary)] @sm/tester:ms-2" id={disabledReasonId}>
            {disabledReason ?? t('settingsNotTested')}
          </span>
        )}
        {availableModels && availableModels.length > 0 && onModelChange && testModelId && (
          <div className="min-w-0 basis-full @sm/tester:ms-auto @sm/tester:max-w-[50%] @sm/tester:flex-1">
            <Select
              id={testModelSelectId}
              label={t('settingsApiTestModel')}
              value={testModelId}
              onChange={(event) => onModelChange(event.target.value)}
              layout="horizontal"
              labelContent={<span className="text-[var(--theme-text-secondary)]">{t('settingsApiTestModel')}</span>}
              wrapperClassName="relative min-w-0 flex-1"
              size="compact"
              dropdownClassName="min-w-[min(18rem,calc(100vw-2rem))]"
              triggerClassName="border-none! bg-transparent! py-0! px-0! text-[var(--theme-text-secondary)]! [&>div]:text-right! text-sm! hover:text-[var(--theme-text-link)]! [@media(pointer:coarse)]:h-11!"
            >
              {availableModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {keyResults && testStatus !== 'idle' && testStatus !== 'testing' && (
        <ApiKeyTestResults status={testStatus} results={keyResults} />
      )}

      {!keyResults && testStatus === 'success' && (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[var(--theme-text-success)]/25 bg-[var(--theme-bg-success)] p-2.5 text-sm text-[var(--theme-text-success)]"
        >
          <div className="flex min-w-0 items-start gap-2">
            <CheckCircle2 size={16} className="flex-shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">{t('apiConfigTestSuccess')}</p>
              {testMessage && <p className="text-xs leading-relaxed">{testMessage}</p>}
            </div>
          </div>
          {latencyMs != null && (
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium ${
                badgeStyles?.badge || 'bg-black/5 dark:bg-white/5 border border-current/20'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${badgeStyles?.dot || 'bg-current'}`} />
              <span>{formatLatency(latencyMs)}</span>
              {gradeLabel && <span className="opacity-85 font-normal">({gradeLabel})</span>}
            </div>
          )}
        </div>
      )}
      {!keyResults && testStatus === 'error' && (
        <div className={`${SETTINGS_ERROR_NOTICE_CLASS} space-y-2 p-3 text-sm`}>
          <div role="alert" className="flex items-start gap-2">
            <XCircle size={16} className="mt-0.5 shrink-0 text-[var(--theme-text-danger)]" aria-hidden="true" />
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{t('apiConfigTestFailed')}</span>
                {latencyMs != null && latencyMs > 0 && (
                  <span className="text-xs opacity-75 font-mono">{formatLatency(latencyMs)}</span>
                )}
              </div>
              {errorMessage && <span className="mt-0.5 text-xs leading-relaxed wrap-anywhere">{errorMessage}</span>}
              {testMessage && errorMessage !== testMessage && <ConnectionErrorDetails message={testMessage} />}
            </div>
          </div>
          {diagnosticTip && (
            <div className="flex items-start gap-1.5 border-t border-[var(--theme-text-danger)]/20 pt-2 text-xs">
              <Info size={14} className="flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-medium mr-1">{t('apiConfigDiagnosticTipLabel')}</span>
                <span>{diagnosticTip}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
