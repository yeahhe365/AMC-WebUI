import React from 'react';
import { KeyRound } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Toggle } from '@/components/shared/Toggle';

interface ApiConfigToggleProps {
  useCustomApiConfig: boolean;
  setUseCustomApiConfig: (value: boolean) => void;
  hasEnvKey: boolean;
  serverManagedApi?: boolean;
  hasCustomKey?: boolean;
}

export const ApiConfigToggle: React.FC<ApiConfigToggleProps> = ({
  useCustomApiConfig,
  setUseCustomApiConfig,
  hasEnvKey,
  serverManagedApi = false,
  hasCustomKey = false,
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
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5">
        <h3 className="text-sm font-semibold text-[var(--theme-text-primary)]">{t('apiConfigCredentialSource')}</h3>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${keySource ? 'text-[var(--theme-text-success)]' : 'text-[var(--theme-text-secondary)]'}`}
        >
          <KeyRound size={13} aria-hidden="true" className="shrink-0" />
          {t(keySource ?? 'apiConfigNoCredentialSource')}
        </span>
      </div>
      {!keySource && !useCustomApiConfig && (
        <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">{t('apiConfigMissingEnvKey')}</p>
      )}
      <div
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
