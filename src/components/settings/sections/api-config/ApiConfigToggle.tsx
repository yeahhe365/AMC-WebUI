import React from 'react';
import { KeyRound } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Toggle } from '@/components/shared/Toggle';

const SUMMARY_ITEM_CLASS =
  'flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 @min-[28rem]/api-credentials:flex-1 @min-[28rem]/api-credentials:flex-col @min-[28rem]/api-credentials:items-start';

interface ApiConfigToggleProps {
  useCustomApiConfig: boolean;
  setUseCustomApiConfig: (value: boolean) => void;
  hasEnvKey: boolean;
  serverManagedApi?: boolean;
  hasCustomKey?: boolean;
  requestPath?: string | null;
  upstreamPath?: string | null;
}

export const ApiConfigToggle: React.FC<ApiConfigToggleProps> = ({
  useCustomApiConfig,
  setUseCustomApiConfig,
  hasEnvKey,
  serverManagedApi = false,
  hasCustomKey = false,
  requestPath,
  upstreamPath,
}) => {
  const { t } = useI18n();
  const handleRowClick = () => {
    setUseCustomApiConfig(!useCustomApiConfig);
  };
  const handleRowKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    event.preventDefault();
    handleRowClick();
  };

  const keySource =
    useCustomApiConfig && hasCustomKey
      ? 'apiConfigBrowserKeySource'
      : serverManagedApi
        ? 'apiConfigServerActiveBadge'
        : !useCustomApiConfig && hasEnvKey
          ? 'apiConfigEnvActiveBadge'
          : null;

  return (
    <div className="@container/api-credentials space-y-3">
      <dl className="grid gap-y-1.5 text-xs leading-relaxed @min-[28rem]/api-credentials:flex @min-[28rem]/api-credentials:gap-x-5">
        <div className={SUMMARY_ITEM_CLASS}>
          <dt className="font-medium text-[var(--theme-text-secondary)]">{t('apiConfigCredentialSource')}</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-[var(--theme-text-primary)]">
            <KeyRound size={13} aria-hidden="true" className="shrink-0" />
            {t(keySource ?? 'apiConfigNoCredentialSource')}
          </dd>
        </div>
        {requestPath !== undefined && (
          <div data-testid="gemini-request-path" className={SUMMARY_ITEM_CLASS}>
            <dt className="font-medium text-[var(--theme-text-secondary)]">{t('apiConfigRequestPath')}</dt>
            <dd className="min-w-0 font-mono text-[var(--theme-text-primary)] wrap-anywhere">
              {requestPath ?? t('apiConfigRequestPathInvalid')}
            </dd>
          </div>
        )}
        {upstreamPath && (
          <div className={SUMMARY_ITEM_CLASS}>
            <dt className="font-medium text-[var(--theme-text-secondary)]">{t('apiConfigUpstreamPath')}</dt>
            <dd className="min-w-0 font-mono text-[var(--theme-text-primary)] wrap-anywhere">{upstreamPath}</dd>
          </div>
        )}
      </dl>
      {!keySource && !useCustomApiConfig && (
        <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">{t('apiConfigMissingEnvKey')}</p>
      )}
      <div
        data-settings-item="api-custom-settings"
        className="group flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg bg-[var(--theme-bg-primary)] px-3 py-2 outline-none select-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]"
        role="switch"
        tabIndex={0}
        aria-checked={useCustomApiConfig}
        aria-label={t('settingsUseCustomApi')}
        onClick={handleRowClick}
        onKeyDown={handleRowKeyDown}
      >
        <span className="text-sm font-medium text-[var(--theme-text-primary)] group-hover:text-[var(--theme-text-link)] transition-colors">
          {t('settingsUseCustomApi')}
        </span>
        <Toggle
          id="use-custom-api-config-toggle"
          checked={useCustomApiConfig}
          onChange={setUseCustomApiConfig}
          interactive={false}
        />
      </div>
    </div>
  );
};
