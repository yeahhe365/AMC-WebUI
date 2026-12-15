import React, { useState, useRef, useLayoutEffect, useMemo } from 'react';
import { getErrorMessage } from '@/utils/errorMessage';
import { Cloud, Plus } from 'lucide-react';
import { DESKTOP_BREAKPOINT_PX } from '@/constants/layout';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { SettingsRow } from '@/components/settings/SettingsRow';
import { SafetySection } from './SafetySection';
import { ProviderAvatar } from './providers/ProviderAvatar';
import { ConnectionDisclosure } from './api-config/ConnectionDisclosure';
import type { AppSettings, ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { DEFAULT_LIVE_ARTIFACTS_MODEL_ID } from '@/constants/modelConfiguration';
import { CONNECTION_TEST_MODELS } from '@/constants/settingsModelOptions';
import {
  getGeminiProbeCredentials,
  probeGeminiTextModel,
  redactGeminiProbeMessage,
} from '@/services/api/geminiModelProbe';
import {
  getGeminiApiBaseUrlForSettings,
  getGeminiProxyBaseUrlForSettings,
  getNormalizedUpstreamBaseUrl,
  shouldAttachGeminiUpstreamHeader,
} from '@/services/api/geminiApiBaseUrl';
import { SERVER_MANAGED_API_KEY } from '@/utils/api/apiKeySelection';
import { ApiConfigToggle } from './api-config/ApiConfigToggle';
import { ApiKeyInput } from './api-config/ApiKeyInput';
import { ApiProxySettings } from './api-config/ApiProxySettings';
import { ApiConnectionTester } from './api-config/ApiConnectionTester';
import { ServerAccessPasswordInput } from './api-config/ServerAccessPasswordInput';
import { useSettingsUiStore, type SettingsTab } from '@/stores/settingsUiStore';
import { GEMINI_PROVIDER_UI_ID, useProviderUiStore } from '@/stores/providerUiStore';
import { getLatencyGrade } from '@/utils/third-party/thirdPartyDiagnostics';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';
import { deduplicateModelsById } from '@/utils/model/modelSorting';
import { runWithConcurrency } from '@/utils/runWithConcurrency';

const GEMINI_TEST_CONCURRENCY = 3;

const getDisplayEndpoint = (endpoint: string): string | null => {
  if (endpoint.startsWith('/') && !endpoint.startsWith('//')) return endpoint.split(/[?#]/, 1)[0];
  try {
    const url = new URL(endpoint);
    return /^https?:$/.test(url.protocol) ? url.origin + (url.pathname === '/' ? '' : url.pathname) : null;
  } catch {
    return null;
  }
};

const getGeminiTestErrorKey = (error: unknown, message: string): string => {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (/too many failed password attempts/i.test(message)) return 'apiConfigTestAccessRateLimit';
  if (/invalid or missing server access password/i.test(message)) return 'apiConfigTestAccessPassword';
  if (
    status === 401 ||
    /\b(?:401|UNAUTHENTICATED|API_KEY_INVALID)\b|invalid api key|api key not valid/i.test(message)
  ) {
    return 'apiConfigTestInvalidKey';
  }
  if (status === 403 || /\b(?:403|PERMISSION_DENIED)\b/i.test(message)) return 'apiConfigTestPermissionDenied';
  if (status === 404 || /\b(?:404|NOT_FOUND)\b/i.test(message)) return 'apiConfigTestModelNotFound';
  if (status === 429 || /\b(?:429|RESOURCE_EXHAUSTED)\b/i.test(message)) return 'apiConfigTestRateLimit';
  if (/timeout|time(?:d)? out/i.test(message)) return 'apiConfigTestTimedOut';
  if (/failed to fetch|network.?error|load failed|cors|invalid url/i.test(message)) {
    return 'apiConfigTestNetworkError';
  }
  return 'apiConfigTestUnexpectedError';
};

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
  testModels?: ModelOption[];
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  modelCount: number;
  onNavigate?: (tab: SettingsTab) => void;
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
  testModels,
  onUpdate,
  modelCount,
  onNavigate = useSettingsUiStore.getState().setActiveTab,
}) => {
  const { t } = useI18n();
  const isCompact = useResponsiveValue(true, false, DESKTOP_BREAKPOINT_PX - 1);
  const preferredTestModelId = useProviderUiStore((state) => state.geminiTestModelId);
  const setTestModelId = useProviderUiStore((state) => state.setGeminiTestModelId);
  const geminiTestResult = useProviderUiStore((state) => state.geminiTestResult);
  const setGeminiTestResult = useProviderUiStore((state) => state.setGeminiTestResult);
  const probeRevision = useProviderUiStore((state) => state.probeRevisionByConnection[GEMINI_PROVIDER_UI_ID]);

  const testOptions = useMemo(
    () => deduplicateModelsById([...(testModels ?? []), ...CONNECTION_TEST_MODELS]),
    [testModels],
  );
  const route = resolveChatApiRoute(settings, settings);
  const defaultGeminiModelId = route.apiMode === 'gemini-native' ? settings.modelId : '';
  const connections = settings.thirdPartyApi?.connections ?? [];
  const primaryConnection = route.provider ?? connections[0];
  const testModelId =
    testOptions.find(({ id }) => id === preferredTestModelId)?.id ??
    testOptions.find(({ id }) => id === defaultGeminiModelId)?.id ??
    DEFAULT_LIVE_ARTIFACTS_MODEL_ID;

  const [isTesting, setIsTesting] = useState(false);
  const activeTest = useRef<AbortController | null>(null);
  const accessPassword = settings.serverAccessPassword;
  const routing = { useCustomApiConfig, useApiProxy, apiProxyUrl, serverAccessPassword: accessPassword };
  const { keys, hasEnvKey, hasCustomKey, canUseServerManagedKey } = getGeminiProbeCredentials({
    ...routing,
    apiKey,
    serverManagedApi,
  });
  const canTest = keys.length > 0;
  const proxyBaseUrl = getGeminiProxyBaseUrlForSettings(routing);
  const requestPath = getDisplayEndpoint(proxyBaseUrl ?? getGeminiApiBaseUrlForSettings());
  const upstream = shouldAttachGeminiUpstreamHeader(routing) ? getNormalizedUpstreamBaseUrl(routing) : null;

  const testResult = !isTesting && geminiTestResult?.modelId === testModelId ? geminiTestResult : null;
  const successKey = testResult?.status === 'success' ? testResult.messageKey : null;
  const errorSummary =
    testResult?.status === 'error' && !testResult.keyResults
      ? t(testResult.messageKey ?? getGeminiTestErrorKey(null, testResult.message ?? ''))
      : null;

  useLayoutEffect(() => {
    setIsTesting(false);
    return () => {
      activeTest.current?.abort();
      activeTest.current = null;
    };
  }, [
    accessPassword,
    apiProxyUrl,
    apiKey,
    canUseServerManagedKey,
    probeRevision,
    testModelId,
    useApiProxy,
    useCustomApiConfig,
  ]);

  const clearTestResult = () => {
    activeTest.current?.abort();
    activeTest.current = null;
    setIsTesting(false);
    setGeminiTestResult(null);
  };

  const handleTestConnection = async () => {
    if (!canTest || activeTest.current) return;

    const controller = new AbortController();
    activeTest.current = controller;
    setIsTesting(true);

    try {
      const attempts = await runWithConcurrency(keys, GEMINI_TEST_CONCURRENCY, async (key) => {
        if (controller.signal.aborted) return null;
        const startTime = performance.now();
        const getLatency = () => Math.round(performance.now() - startTime);
        try {
          await probeGeminiTextModel(key, testModelId, routing, controller.signal);
          return { status: 'success', latencyMs: getLatency(), message: null } as const;
        } catch (error) {
          if (controller.signal.aborted) return null;
          const rawMessage = getErrorMessage(error);
          const message = keys.length === 1 ? redactGeminiProbeMessage(rawMessage, keys, accessPassword) : null;
          return {
            status: 'error',
            latencyMs: getLatency(),
            message,
            messageKey: getGeminiTestErrorKey(error, rawMessage),
          } as const;
        }
      });
      if (
        activeTest.current !== controller ||
        probeRevision !== useProviderUiStore.getState().probeRevisionByConnection[GEMINI_PROVIDER_UI_ID]
      )
        return;

      const results = attempts.filter((result) => result !== null);
      if (results.length > 1) {
        const successCount = results.filter(({ status }) => status === 'success').length;
        setGeminiTestResult({
          modelId: testModelId,
          status: successCount === results.length ? 'success' : successCount > 0 ? 'partial' : 'error',
          latencyMs: null,
          grade: null,
          message: null,
          keyResults: results.map(({ status, latencyMs, messageKey }) => ({
            status,
            latencyMs,
            messageKey: messageKey === 'apiConfigTestUnexpectedError' ? undefined : messageKey,
          })),
        });
        return;
      }

      const [result] = results;
      if (!result) return;
      const successMessageKey =
        keys[0] === SERVER_MANAGED_API_KEY
          ? 'apiConfigTestSuccessServerManaged'
          : useCustomApiConfig
            ? 'apiConfigTestSuccessCustomKey'
            : 'apiConfigEnvActiveBadge';
      setGeminiTestResult({
        ...result,
        modelId: testModelId,
        grade: getLatencyGrade(result.latencyMs, result.status === 'success'),
        messageKey: result.status === 'success' ? successMessageKey : result.messageKey,
      });
    } finally {
      if (activeTest.current === controller) {
        activeTest.current = null;
        setIsTesting(false);
      }
    }
  };

  const groupClass =
    'divide-y divide-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-primary)] max-md:rounded-2xl max-md:px-4 max-md:ring-1 max-md:ring-[var(--theme-border-secondary)]/40';

  const navigateProviders = () => {
    if (route.provider) {
      const providerUi = useProviderUiStore.getState();
      providerUi.setListSearchQuery('');
      providerUi.setListFilterMode('all');
      providerUi.setSelectedConnectionId(route.provider.id);
    }
    onNavigate('providers');
  };

  const addProviderButton = !primaryConnection && (
    <button
      type="button"
      data-settings-item="api-provider"
      data-settings-page="providers"
      onClick={navigateProviders}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--theme-bg-accent)]/10 px-4 py-2 text-sm font-medium text-[var(--theme-text-link)] hover:bg-[var(--theme-bg-accent)]/15 md:min-h-11 md:max-w-[45%] ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
    >
      <Plus size={17} aria-hidden />
      {t('thirdPartyAddConnection')}
    </button>
  );

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {primaryConnection && (
        <div className={groupClass}>
          <SettingsRow
            data-settings-item="api-provider"
            data-settings-page="providers"
            label={t('settingsTabProviders')}
            icon={Cloud}
            value={`${primaryConnection.name}${connections.length > 1 ? ` +${connections.length - 1}` : ''}`}
            onClick={navigateProviders}
          />
        </div>
      )}
      <section className={groupClass}>
        <div className="flex items-center gap-3 py-4">
          <ProviderAvatar name="Gemini" modelId="gemini" className="bg-transparent! [&_img]:size-full" size={44} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h3 className="text-base font-semibold text-[var(--theme-text-primary)]">{t('settingsTabGemini')}</h3>
            {route.apiMode === 'gemini-native' && (
              <p className="mt-0.5 text-xs text-[var(--theme-text-secondary)]">{t('settingsDefaultProvider')}</p>
            )}
          </div>
          {!isCompact && addProviderButton}
        </div>
        <ApiConfigToggle
          useCustomApiConfig={useCustomApiConfig}
          setUseCustomApiConfig={(enabled) => {
            clearTestResult();
            setUseCustomApiConfig(enabled);
          }}
          hasEnvKey={hasEnvKey}
          serverManagedApi={canUseServerManagedKey}
          hasCustomKey={hasCustomKey}
          requestPath={requestPath}
          upstreamPath={upstream ? getDisplayEndpoint(upstream) : null}
        >
          {useCustomApiConfig && (
            <ApiKeyInput
              inputId="gemini-api-key-input"
              settingsItemId="api-key"
              apiKey={apiKey}
              serverManagedApi={canUseServerManagedKey}
              setApiKey={(nextApiKey) => {
                clearTestResult();
                setApiKey(nextApiKey);
              }}
            />
          )}
        </ApiConfigToggle>
        <SettingsRow
          data-settings-page="geminiModels"
          label={t('settingsManageModels')}
          value={t('settingsModelCount', { count: modelCount })}
          onClick={() => onNavigate('geminiModels')}
        />
        <div data-settings-item="api-connection-test" className="py-1.5">
          <ApiConnectionTester
            onTest={handleTestConnection}
            testStatus={isTesting ? 'testing' : (testResult?.status ?? 'idle')}
            testMessage={successKey ? t(successKey) : (testResult?.message ?? null)}
            latencyMs={testResult?.latencyMs}
            latencyGrade={testResult?.grade}
            keyResults={testResult?.keyResults}
            errorSummary={errorSummary}
            isTestDisabled={isTesting || !canTest}
            disabledReason={canTest ? undefined : t('apiConfigNoKeyProvided')}
            availableModels={testOptions}
            testModelId={testModelId}
            onModelChange={(nextModel) => {
              clearTestResult();
              setTestModelId(nextModel);
            }}
          />
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-[var(--theme-text-secondary)]">
          {t('settingsConnectionOptions')}
        </h3>
        <div className={groupClass}>
          <ConnectionDisclosure itemId="api-request-settings" label={t('apiConfigRequestSettings')}>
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
              <p data-settings-item="api-proxy" className="text-xs text-[var(--theme-text-secondary)]">
                {t('apiConfigEnableCustomForProxy')}
              </p>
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
          </ConnectionDisclosure>
          {useCustomApiConfig && (
            <ConnectionDisclosure itemId="api-dedicated-keys" label={t('apiConfigDedicatedKeys')}>
              <ApiKeyInput
                inputId="live-api-key-input"
                settingsItemId="api-live-key"
                label={t('settingsLiveApiKey')}
                apiKey={settings.liveApiKey ?? null}
                setApiKey={(nextKey) => onUpdate('liveApiKey', nextKey)}
                placeholder={t('settingsLiveApiKeyPlaceholder')}
                helpText={t('settingsLiveApiKeyHelp')}
                clearable
              />
              <ApiKeyInput
                inputId="embedding-api-key-input"
                settingsItemId="api-embedding-key"
                label={t('settingsEmbeddingApiKey')}
                apiKey={settings.embeddingApiKey ?? null}
                setApiKey={(nextKey) => onUpdate('embeddingApiKey', nextKey)}
                placeholder={t('settingsEmbeddingApiKeyPlaceholder')}
                helpText={t('settingsEmbeddingApiKeyHelp')}
                clearable
              />
            </ConnectionDisclosure>
          )}
          <ConnectionDisclosure itemId="gemini-safety" label={t('safetyTitle')}>
            <SafetySection
              safetySettings={settings.safetySettings}
              setSafetySettings={(value) => onUpdate('safetySettings', value)}
              showIntro={false}
            />
          </ConnectionDisclosure>
        </div>
      </section>
      {isCompact && addProviderButton}
    </div>
  );
};
