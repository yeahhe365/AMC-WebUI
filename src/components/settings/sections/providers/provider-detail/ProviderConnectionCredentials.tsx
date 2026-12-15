import React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Settings,
  X,
} from 'lucide-react';
import type { ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import {
  SETTINGS_OUTLINE_BUTTON_CLASS,
  SETTINGS_TOUCH_ICON_TARGET_CLASS,
  SMALL_ICON_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { SETTINGS_ERROR_NOTICE_CLASS, SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
import { ConnectionErrorDetails } from '@/components/settings/sections/api-config/ConnectionErrorDetails';
import { copyTextToClipboard } from '@/utils/clipboard';
import { toastError, toastSuccess } from '@/stores/toastStore';
import {
  formatLatency,
  getLatencyBadgeStyles,
  diagnoseConnectionError,
  type ConnectionHealthProbeResult,
} from '@/utils/third-party/thirdPartyDiagnostics';

export interface ProviderConnectionCredentialsProps {
  connection: ThirdPartyConnection;
  onUpdateConnection: (updates: Partial<ThirdPartyConnection>) => void;
  templateLinks: { docUrl?: string; apiKeyUrl?: string };
  showApiKey: boolean;
  setShowApiKey: (show: boolean) => void;
  healthStatus: string;
  healthResult: ConnectionHealthProbeResult | null;
  setConnectionHealthResult: (connectionId: string, result: ConnectionHealthProbeResult | null) => void;
  onTestConnection: () => void | Promise<void>;
  onOpenEdit: () => void;
  endpointPreview?: React.ReactNode;
}

export const ProviderConnectionCredentials: React.FC<ProviderConnectionCredentialsProps> = ({
  connection,
  onUpdateConnection,
  templateLinks,
  showApiKey,
  setShowApiKey,
  healthStatus,
  healthResult,
  setConnectionHealthResult,
  onTestConnection,
  onOpenEdit,
  endpointPreview,
}) => {
  const { t } = useI18n();
  const actionClassName = `${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`;

  const result = healthStatus === 'testing' ? null : healthResult;
  const diagnostic =
    result?.status === 'error' ? result.diagnosticTip || diagnoseConnectionError(result.errorMessage || '') : null;
  return (
    <section className={`${SETTINGS_SECTION_CARD_CLASS} space-y-3`}>
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
          <label htmlFor="provider-api-address" className="font-medium text-[var(--theme-text-primary)]">
            {t('thirdPartyApiUrlLabel')}
          </label>
          {templateLinks.docUrl && (
            <a
              href={templateLinks.docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--theme-text-link)] hover:underline"
            >
              {t('thirdPartyAddEndpointOrDocs')}
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            id="provider-api-address"
            data-settings-item="providers-api-address"
            type="text"
            value={connection.baseUrl ?? ''}
            onChange={(event) => onUpdateConnection({ baseUrl: event.target.value })}
            placeholder="https://..."
            spellCheck={false}
            className={`h-9 min-w-0 flex-1 rounded-lg border px-2.5 font-mono text-xs [@media(pointer:coarse)]:h-11 ${SETTINGS_INPUT_CLASS}`}
          />
          <button
            type="button"
            data-settings-item="providers-endpoint-headers"
            onClick={onOpenEdit}
            className={`${actionClassName} size-9`}
            aria-label={t('thirdPartyConfigureEndpointAndHeaders')}
            title={t('thirdPartyConfigureEndpointAndHeaders')}
          >
            <Settings size={15} aria-hidden="true" />
          </button>
        </div>
        {endpointPreview}
      </div>

      <div className="space-y-1.5" data-settings-item="providers-api-key">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
          <label htmlFor="provider-api-key" className="font-medium text-[var(--theme-text-primary)]">
            {t('thirdPartyApiKeyLabel')}
          </label>
          {templateLinks.apiKeyUrl && (
            <a
              href={templateLinks.apiKeyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--theme-text-link)] hover:underline"
            >
              {t('thirdPartyGetApiKey')}
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              id="provider-api-key"
              type={showApiKey ? 'text' : 'password'}
              value={connection.apiKey ?? ''}
              onChange={(event) => onUpdateConnection({ apiKey: event.target.value })}
              placeholder={connection.authOptional ? t('thirdPartyAuthOptionalPlaceholder') : 'sk-...'}
              spellCheck={false}
              className={`h-9 w-full rounded-lg border pr-10 pl-2.5 font-mono text-xs [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:pr-12 ${SETTINGS_INPUT_CLASS}`}
            />
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className={`${actionClassName} absolute inset-y-0 right-1 my-auto size-7 [@media(pointer:coarse)]:right-0`}
              aria-label={t(showApiKey ? 'thirdPartyHideKey' : 'thirdPartyShowKey')}
              title={t(showApiKey ? 'thirdPartyHideKey' : 'thirdPartyShowKey')}
            >
              {showApiKey ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            </button>
          </div>
          <button
            type="button"
            disabled={!connection.apiKey}
            onClick={async () => {
              if (connection.apiKey) {
                const copied = await copyTextToClipboard(connection.apiKey);
                if (copied) toastSuccess(t('thirdPartyToastKeyCopied'));
                else toastError(t('filePreviewCopyFailed'));
              }
            }}
            className={`${actionClassName} size-9 disabled:opacity-40`}
            aria-label={t('thirdPartyCopyKey')}
            title={t('thirdPartyCopyKey')}
          >
            <Copy size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-[var(--theme-border-secondary)]/50 pt-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-settings-item="providers-connection-test"
            onClick={() => void onTestConnection()}
            disabled={healthStatus === 'testing'}
            className={`${SETTINGS_OUTLINE_BUTTON_CLASS} min-h-9 pointer-coarse:min-h-11`}
          >
            {healthStatus === 'testing' ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
            {t(healthStatus === 'testing' ? 'thirdPartyTestingConnection' : 'thirdPartyTestConnection')}
          </button>
          {result?.status === 'success' && (
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${getLatencyBadgeStyles(result.grade).badge}`}
            >
              <CheckCircle2 size={13} aria-hidden="true" />
              {t('thirdPartyConnectionHealthy')} · {formatLatency(result.latencyMs)}
            </span>
          )}
        </div>
        {result?.status === 'error' && (
          <div className={`${SETTINGS_ERROR_NOTICE_CLASS} flex items-start gap-2 p-3 text-xs`}>
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-[var(--theme-text-danger)]" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1" role="alert">
              <p className="font-semibold">{t('thirdPartyConnectionFailed')}</p>
              {(diagnostic || result.errorMessage) && (
                <p className="leading-relaxed wrap-anywhere">{diagnostic || result.errorMessage}</p>
              )}
              {diagnostic && result.errorMessage && diagnostic !== result.errorMessage && (
                <ConnectionErrorDetails message={result.errorMessage} />
              )}
            </div>
            <button
              type="button"
              onClick={() => setConnectionHealthResult(connection.id, null)}
              className={SMALL_ICON_BUTTON_CLASS}
              aria-label={t('close')}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
