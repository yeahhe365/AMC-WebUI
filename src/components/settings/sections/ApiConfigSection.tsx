import React, { useState, useRef, useEffect } from 'react';
import { getErrorMessage } from '@/utils/errorMessage';
import { ChevronDown, ChevronRight, Cloud } from 'lucide-react';
import type { AppSettings } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { DEFAULT_LIVE_ARTIFACTS_MODEL_ID } from '@/constants/modelConfiguration';
import { CONNECTION_TEST_MODELS } from '@/constants/settingsModelOptions';
import { getConfiguredApiClient } from '@/services/api/apiClient';
import {
  isServerManagedApiEnabledForProxyRequests,
  parseApiKeys,
  SERVER_MANAGED_API_KEY,
} from '@/utils/api/apiKeySelection';
import { ApiConfigToggle } from './api-config/ApiConfigToggle';
import { ApiKeyInput } from './api-config/ApiKeyInput';
import { ApiProxySettings } from './api-config/ApiProxySettings';
import { ApiConnectionTester } from './api-config/ApiConnectionTester';
import { ServerAccessPasswordInput } from './api-config/ServerAccessPasswordInput';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { getLatencyGrade } from '@/utils/third-party/thirdPartyDiagnostics';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';

interface ApiConfigSectionProps {
  useCustomApiConfig: boolean;
  setUseCustomApiConfig: (value: boolean) => void;
  apiKey: string | null;
  setApiKey: (value: string | null) => void;
  apiProxyUrl: string | null;
  setApiProxyUrl: (value: string | null) => void;
  useApiProxy: boolean;
  setUseApiProxy: (value: boolean) => void;
  serverManagedApi: boolean;
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  hideProviderRedirect?: boolean;
}

export const ApiConfigSection: React.FC<ApiConfigSectionProps> = ({
  useCustomApiConfig,
  setUseCustomApiConfig,
  apiKey,
  setApiKey,
  apiProxyUrl,
  setApiProxyUrl,
  useApiProxy,
  setUseApiProxy,
  serverManagedApi,
  settings,
  onUpdate,
  hideProviderRedirect = false,
}) => {
  const { t } = useI18n();
  const testModelId = useProviderUiStore((state) => state.geminiTestModelId);
  const setTestModelId = useProviderUiStore((state) => state.setGeminiTestModelId);
  const geminiTestResult = useProviderUiStore((state) => state.geminiTestResult);
  const setGeminiTestResult = useProviderUiStore((state) => state.setGeminiTestResult);

  const [isTesting, setIsTesting] = useState(false);
  const testStatus = isTesting ? 'testing' : (geminiTestResult?.status ?? 'idle');
  const testMessage = isTesting ? null : (geminiTestResult?.message ?? null);
  const testLatencyMs = isTesting ? null : (geminiTestResult?.latencyMs ?? null);
  const testGrade = isTesting ? null : (geminiTestResult?.grade ?? null);

  const testRevision = useRef(0);
  useEffect(
    () => () => {
      testRevision.current += 1;
    },
    [],
  );
  const envKey = import.meta.env.VITE_GEMINI_API_KEY || null;
  const configuredKey = useCustomApiConfig ? apiKey : envKey;
  const firstConfiguredKey = parseApiKeys(configuredKey)[0];
  const canUseServerManagedTestKey = isServerManagedApiEnabledForProxyRequests({
    serverManagedApi,
    useCustomApiConfig,
    useApiProxy,
    apiProxyUrl,
  });

  const clearTestResult = () => {
    testRevision.current += 1;
    setIsTesting(false);
    setGeminiTestResult(null);
  };

  const handleTestConnection = async () => {
    const firstKey = firstConfiguredKey || (canUseServerManagedTestKey ? SERVER_MANAGED_API_KEY : null);
    if (!firstKey) return;

    const revision = ++testRevision.current;
    setIsTesting(true);

    const startTime = performance.now();
    try {
      const ai = await getConfiguredApiClient(firstKey, undefined, {
        settings: { useCustomApiConfig, useApiProxy, apiProxyUrl, serverAccessPassword: settings.serverAccessPassword },
      });

      await ai.models.generateContent({
        model: testModelId || DEFAULT_LIVE_ARTIFACTS_MODEL_ID,
        contents: 'Hello',
      });

      const latency = Math.round(performance.now() - startTime);
      if (revision !== testRevision.current) return;
      const successMessage =
        firstKey === SERVER_MANAGED_API_KEY
          ? 'apiConfigTestSuccessServerManaged'
          : useCustomApiConfig
            ? 'apiConfigTestSuccessCustomKey'
            : 'apiConfigEnvActiveBadge';
      setGeminiTestResult({
        status: 'success',
        latencyMs: latency,
        grade: getLatencyGrade(latency, true),
        message: t(successMessage),
      });
    } catch (testConnectionError) {
      if (revision !== testRevision.current) return;
      const latency = Math.round(performance.now() - startTime);
      setGeminiTestResult({
        status: 'error',
        latencyMs: latency,
        grade: 'error',
        message: getErrorMessage(testConnectionError),
      });
    } finally {
      if (revision === testRevision.current) setIsTesting(false);
    }
  };

  const detailsSummaryClass =
    'flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)]/50 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] [&::-webkit-details-marker]:hidden';

  return (
    <div className="space-y-4">
      <section data-settings-item="api-config" className={`${SETTINGS_SECTION_CARD_CLASS} space-y-3`}>
        <ApiConfigToggle
          useCustomApiConfig={useCustomApiConfig}
          setUseCustomApiConfig={(enabled) => {
            clearTestResult();
            setUseCustomApiConfig(enabled);
          }}
          hasEnvKey={Boolean(envKey)}
          serverManagedApi={canUseServerManagedTestKey}
          hasCustomKey={Boolean(firstConfiguredKey && useCustomApiConfig)}
        />

        {useCustomApiConfig && (
          <ApiKeyInput
            inputId="gemini-api-key-input"
            apiKey={apiKey}
            serverManagedApi={canUseServerManagedTestKey}
            setApiKey={(nextApiKey) => {
              clearTestResult();
              setApiKey(nextApiKey);
            }}
          />
        )}

        <div
          data-settings-item="api-connection-test"
          className="border-t border-[var(--theme-border-secondary)]/50 pt-2"
        >
          <ApiConnectionTester
            onTest={handleTestConnection}
            testStatus={testStatus}
            testMessage={testMessage}
            latencyMs={testLatencyMs}
            latencyGrade={testGrade}
            isTestDisabled={isTesting || (!firstConfiguredKey && !canUseServerManagedTestKey)}
            availableModels={CONNECTION_TEST_MODELS}
            testModelId={testModelId}
            onModelChange={(nextModel) => {
              clearTestResult();
              setTestModelId(nextModel);
            }}
          />
        </div>

        <div className="divide-y divide-[var(--theme-border-secondary)]/50 border-t border-[var(--theme-border-secondary)]/50 pt-1">
          <details className="group/request" data-settings-item={useCustomApiConfig ? undefined : 'api-proxy'}>
            <summary className={detailsSummaryClass}>
              <ChevronRight
                size={15}
                className="shrink-0 text-[var(--theme-text-secondary)] group-open/request:rotate-90"
                aria-hidden="true"
              />
              {t('apiConfigRequestSettings')}
            </summary>
            <div className="space-y-4 px-2 pb-3 pt-1">
              {useCustomApiConfig ? (
                <ApiProxySettings
                  useApiProxy={useApiProxy}
                  setUseApiProxy={(enabled) => {
                    clearTestResult();
                    setUseApiProxy(enabled);
                  }}
                  apiProxyUrl={apiProxyUrl}
                  setApiProxyUrl={(url) => {
                    clearTestResult();
                    setApiProxyUrl(url);
                  }}
                />
              ) : (
                <p className="text-xs text-[var(--theme-text-secondary)]">{t('apiConfigEnableCustomForProxy')}</p>
              )}
              <div data-settings-item="server-access-password">
                <ServerAccessPasswordInput
                  serverAccessPassword={settings.serverAccessPassword ?? null}
                  onUpdate={(val) => {
                    clearTestResult();
                    onUpdate('serverAccessPassword', val);
                  }}
                  apiProxyUrl={useCustomApiConfig && useApiProxy ? apiProxyUrl : null}
                />
              </div>
            </div>
          </details>
          {useCustomApiConfig && (
            <details className="group/keys">
              <summary className={detailsSummaryClass}>
                <ChevronDown
                  size={15}
                  className="shrink-0 -rotate-90 text-[var(--theme-text-secondary)] group-open/keys:rotate-0"
                  aria-hidden="true"
                />
                {t('apiConfigDedicatedKeys')}
              </summary>
              <div className="space-y-4 px-2 pb-3 pt-1">
                <ApiKeyInput
                  inputId="live-api-key-input"
                  label={t('settingsLiveApiKey')}
                  apiKey={settings.liveApiKey ?? null}
                  setApiKey={(nextKey) => onUpdate('liveApiKey', nextKey)}
                  placeholder={t('settingsLiveApiKeyPlaceholder')}
                  helpText={t('settingsLiveApiKeyHelp')}
                  clearable
                />
                <ApiKeyInput
                  inputId="embedding-api-key-input"
                  label={t('settingsEmbeddingApiKey')}
                  apiKey={settings.embeddingApiKey ?? null}
                  setApiKey={(nextKey) => onUpdate('embeddingApiKey', nextKey)}
                  placeholder={t('settingsEmbeddingApiKeyPlaceholder')}
                  helpText={t('settingsEmbeddingApiKeyHelp')}
                  clearable
                />
              </div>
            </details>
          )}
        </div>
      </section>

      <div
        className={
          hideProviderRedirect
            ? 'hidden'
            : 'rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-surface-secondary)]/50 p-4 transition-all duration-200'
        }
        data-settings-item="api-provider"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--theme-accent-primary)]/10 text-[var(--theme-accent-primary)]">
              <Cloud size={18} />
            </div>
            <div>
              <div className="text-sm font-medium text-[var(--theme-text-primary)]">{t('settingsTabProviders')}</div>
              <div className="text-xs text-[var(--theme-text-secondary)] mt-0.5">{t('apiThirdPartyRedirectDesc')}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => useSettingsUiStore.getState().setActiveTab('providers')}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--theme-accent-primary)] hover:bg-[var(--theme-accent-primary)]/10 border border-[var(--theme-accent-primary)]/30 transition-colors"
          >
            <span>{t('settingsGoToProviders')}</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
