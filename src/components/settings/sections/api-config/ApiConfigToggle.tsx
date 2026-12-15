import React from 'react';
import { ConnectionDisclosure } from './ConnectionDisclosure';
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
  children?: React.ReactNode;
}

export const ApiConfigToggle: React.FC<ApiConfigToggleProps> = ({
  useCustomApiConfig,
  setUseCustomApiConfig,
  hasEnvKey,
  serverManagedApi = false,
  hasCustomKey = false,
  requestPath,
  upstreamPath,
  children,
}) => {
  const { t } = useI18n();

  const keySource =
    useCustomApiConfig && hasCustomKey
      ? 'apiConfigBrowserKeySource'
      : serverManagedApi
        ? 'apiConfigServerActiveBadge'
        : !useCustomApiConfig && hasEnvKey
          ? 'apiConfigEnvActiveBadge'
          : null;

  const showKeyHint = !keySource && !useCustomApiConfig;

  return (
    <ConnectionDisclosure
      itemId="api-config"
      label={t('apiConfigCredentialSource')}
      value={t(keySource ?? 'apiConfigNoCredentialSource')}
    >
      <div className="@container/api-credentials space-y-2">
        <dl className="grid gap-y-1.5 text-xs leading-relaxed @min-[28rem]/api-credentials:flex @min-[28rem]/api-credentials:gap-x-5">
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
        <button
          type="button"
          data-settings-item="api-custom-settings"
          className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-1 text-left outline-none select-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]"
          role="switch"
          aria-checked={useCustomApiConfig}
          aria-label={t('settingsUseCustomApi')}
          aria-describedby={showKeyHint ? 'gemini-custom-key-hint' : undefined}
          onClick={() => setUseCustomApiConfig(!useCustomApiConfig)}
        >
          <span className="min-w-0 space-y-1 wrap-anywhere">
            <span className="block text-sm font-medium text-[var(--theme-text-primary)] transition-colors group-hover:text-[var(--theme-text-link)]">
              {t('settingsUseCustomApi')}
            </span>
            {showKeyHint && (
              <span
                id="gemini-custom-key-hint"
                className="block text-xs leading-relaxed text-[var(--theme-text-secondary)]"
              >
                {t('apiConfigMissingEnvKey')}
              </span>
            )}
          </span>
          <Toggle
            id="use-custom-api-config-toggle"
            checked={useCustomApiConfig}
            onChange={setUseCustomApiConfig}
            interactive={false}
            ariaLabel={t('settingsUseCustomApi')}
          />
        </button>
        {children}
      </div>
    </ConnectionDisclosure>
  );
};
