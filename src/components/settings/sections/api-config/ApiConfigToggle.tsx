import React from 'react';
import { ShieldCheck } from 'lucide-react';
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

  const isServerManaged = Boolean(serverManagedApi);
  const isGlobalKeyAvailable = hasEnvKey || isServerManaged;

  const resolveDescription = () => {
    if (useCustomApiConfig) {
      if (hasCustomKey) {
        return isGlobalKeyAvailable ? t('apiConfigOverridingEnvKey') : t('apiConfigUsingOwnKeys');
      }
      if (isServerManaged) {
        return t('apiConfigServerManagedWithCustomEnabled');
      }
      if (hasEnvKey) {
        return t('apiConfigOverridingEnvKey');
      }
      return t('apiConfigUsingOwnKeys');
    }

    if (isServerManaged) {
      return t('apiConfigServerManagedDesc');
    }
    if (hasEnvKey) {
      return t('apiConfigDefaultInfo');
    }
    return t('apiConfigMissingEnvKey');
  };

  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 cursor-pointer group select-none relative z-10 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]"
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
      <div>
        <Toggle
          id="use-custom-api-config-toggle"
          checked={useCustomApiConfig}
          onChange={setUseCustomApiConfig}
          interactive={false}
        />
      </div>
      {isGlobalKeyAvailable && !hasCustomKey && (
        <span className="col-span-2 inline-flex items-center justify-self-start gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-[var(--theme-bg-success)] text-[var(--theme-text-success)] border border-[var(--theme-text-success)]/25">
          <ShieldCheck size={12} className="shrink-0" />
          {t(isServerManaged ? 'apiConfigServerActiveBadge' : 'apiConfigEnvActiveBadge')}
        </span>
      )}
      <span className="col-span-2 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
        {resolveDescription()}
      </span>
    </div>
  );
};
