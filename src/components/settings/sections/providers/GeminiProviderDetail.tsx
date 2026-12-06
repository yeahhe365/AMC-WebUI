import React, { useState, useMemo, useRef } from 'react';
import { SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import type { AppSettings, ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
import { getModelCapabilities, isOmniVideoModel } from '@/utils/model/modelCapabilities';
import { getGeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { ApiConfigSection } from '@/components/settings/sections/ApiConfigSection';
import { ProviderModelListSection } from './models/ProviderModelListSection';
import { SafetySection } from '@/components/settings/sections/SafetySection';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { getConfiguredApiClient } from '@/services/api/apiClient';
import { generateMusic } from '@/services/api/generation/musicApi';
import {
  isServerManagedApiEnabledForProxyRequests,
  parseApiKeys,
  SERVER_MANAGED_API_KEY,
} from '@/utils/api/apiKeySelection';
import {
  formatLatency,
  getLatencyGrade,
  getModelProbeSafety,
  type ModelProbeResult,
} from '@/utils/third-party/thirdPartyDiagnostics';
import { getErrorMessage } from '@/utils/errorMessage';
import { toastError, toastInfo, toastSuccess, toastWarning } from '@/stores/toastStore';

const EMPTY_PROBE_RESULTS: Record<string, ModelProbeResult> = {};

function getProbeMode(modelId: string): 'text' | 'music' | 'specialized' {
  const caps = getModelCapabilities(modelId);
  if (caps.isMusicGenerationModel) return 'music';
  if (
    caps.isNativeAudioModel ||
    caps.isLiveTranslate ||
    caps.isLiveTranscribe ||
    caps.isTranscribeModel ||
    caps.isTtsModel ||
    caps.isImageGenerationModel ||
    isOmniVideoModel(modelId) ||
    getGeminiSpecializedMode(modelId) ||
    !getModelProbeSafety(modelId).isSafe
  ) {
    return 'specialized';
  }
  return 'text';
}

export interface GeminiProviderDetailProps {
  settings: AppSettings;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onCloseModal?: () => void;
}

export const GeminiProviderDetail: React.FC<GeminiProviderDetailProps> = ({
  settings,
  onUpdateSettings,
  onCloseModal: _onCloseModal,
}) => {
  const { t } = useI18n();

  // Models from store or default
  const customModels = useModelPreferencesStore((state) => state.customModels);
  const effectiveModels = useMemo(
    () => (customModels && customModels.length > 0 ? customModels : getDefaultModelOptions()),
    [customModels],
  );

  // Model probe results and probing state
  const modelProbeResults = useProviderUiStore(
    (state) => state.modelProbeResultsByConnection['gemini'] ?? EMPTY_PROBE_RESULTS,
  );
  const [probingModelIds, setProbingModelIds] = useState<Set<string>>(new Set());
  const activeModelProbes = useRef(new Map<string, AbortSignal | null>());
  const [isCheckingBatch, setIsCheckingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const batchAbortControllerRef = useRef<AbortController | null>(null);

  const handleUpdateModels = (updated: ModelOption[]) => {
    useModelPreferencesStore.getState().setCustomModels(updated);
  };

  const handleConfirmResetModels = () => {
    const defaults = getDefaultModelOptions();
    handleUpdateModels(defaults);
    toastSuccess(t('thirdPartyResetDefaultModelsSuccess') || '已恢复官方预设模型列表');
    setIsResetConfirmOpen(false);
  };

  const probeModel = async (modelId: string, batchSignal?: AbortSignal) => {
    const { setModelProbeResult } = useProviderUiStore.getState();
    const runningBatch = activeModelProbes.current.get(modelId);
    if (runningBatch === null || (runningBatch && !runningBatch.aborted)) return 'skipped';
    const mode = getProbeMode(modelId);
    if (mode === 'specialized' || (batchSignal && mode !== 'text')) {
      setModelProbeResult('gemini', modelId, { status: 'skipped' });
      return 'skipped';
    }
    const batch = batchSignal ?? null;
    activeModelProbes.current.set(modelId, batch);
    setProbingModelIds(new Set(activeModelProbes.current.keys()));

    const startTime = performance.now();
    try {
      const canUseServerManaged = isServerManagedApiEnabledForProxyRequests({
        serverManagedApi: settings.serverManagedApi ?? false,
        useCustomApiConfig: settings.useCustomApiConfig,
        useApiProxy: settings.useApiProxy ?? false,
        apiProxyUrl: settings.apiProxyUrl,
      });

      const keyToTest = settings.useCustomApiConfig ? settings.apiKey : (import.meta.env.VITE_GEMINI_API_KEY ?? null);
      const firstKey = parseApiKeys(keyToTest)[0];
      if (!firstKey && !canUseServerManaged) {
        throw new Error(t('apiConfigNoKeyProvided') || 'No API key provided');
      }

      const apiKey = firstKey || SERVER_MANAGED_API_KEY;
      const timeout = AbortSignal.timeout(mode === 'music' ? 120_000 : 20_000);
      const signal = batchSignal ? AbortSignal.any([batchSignal, timeout]) : timeout;
      if (mode === 'music') {
        await generateMusic({
          apiKey,
          appSettings: settings,
          modelId,
          text: 'A short, simple instrumental melody played on a soft piano.',
          files: [],
          signal,
        });
      } else {
        const ai = await getConfiguredApiClient(apiKey, undefined, { settings });
        signal.throwIfAborted();
        await ai.models.generateContent({ model: modelId, contents: 'Hello', config: { abortSignal: signal } });
      }
      if (batchSignal?.aborted) return 'skipped';
      const latency = Math.round(performance.now() - startTime);
      setModelProbeResult('gemini', modelId, {
        connectionId: 'gemini',
        modelId,
        status: 'success',
        latencyMs: latency,
        grade: getLatencyGrade(latency, true),
        timestamp: Date.now(),
      });
      if (!batchSignal) {
        toastSuccess(t('thirdPartyToastSingleProbeSuccess', { modelId, latency: formatLatency(latency) }));
      }
      return 'success';
    } catch (probeError) {
      if (batchSignal?.aborted) return 'skipped';
      const latency = Math.round(performance.now() - startTime);
      const errorMessage = getErrorMessage(probeError);
      setModelProbeResult('gemini', modelId, {
        connectionId: 'gemini',
        modelId,
        status: 'error',
        latencyMs: latency,
        grade: 'error',
        errorMessage,
        timestamp: Date.now(),
      });
      if (!batchSignal) toastError(t('thirdPartyToastSingleProbeFailed', { modelId, error: errorMessage }));
      return 'error';
    } finally {
      if (activeModelProbes.current.get(modelId) === batch) {
        activeModelProbes.current.delete(modelId);
        setProbingModelIds(new Set(activeModelProbes.current.keys()));
      }
    }
  };

  const handleBatchHealthCheck = async (targetModels: ModelOption[]) => {
    if (targetModels.length === 0 || batchAbortControllerRef.current) return;
    const controller = new AbortController();
    batchAbortControllerRef.current = controller;
    setIsCheckingBatch(true);
    setBatchProgress({ completed: 0, total: targetModels.length });

    try {
      const counts = { success: 0, error: 0, skipped: 0 };
      let completed = 0;
      for (const model of targetModels) {
        if (controller.signal.aborted) break;
        const status = await probeModel(model.id, controller.signal);
        if (controller.signal.aborted) break;
        counts[status]++;
        completed++;
        setBatchProgress({ completed, total: targetModels.length });
      }
      if (!controller.signal.aborted) {
        const announce = counts.error > 0 ? toastWarning : counts.success > 0 ? toastSuccess : toastInfo;
        announce(t('thirdPartyToastBatchProbeComplete', counts));
      }
    } catch (batchError) {
      toastError(getErrorMessage(batchError));
    } finally {
      if (batchAbortControllerRef.current === controller) {
        setIsCheckingBatch(false);
        setBatchProgress(null);
        batchAbortControllerRef.current = null;
      }
    }
  };

  const handleStopBatchHealthCheck = () => {
    batchAbortControllerRef.current?.abort();
    batchAbortControllerRef.current = null;
    setIsCheckingBatch(false);
    setBatchProgress(null);
    toastWarning(t('thirdPartyToastProbeAborted') || 'Testing aborted');
  };

  return (
    <div className="min-w-0 bg-[var(--theme-bg-primary)]">
      <div className="space-y-6">
        <div>
          <ApiConfigSection
            useCustomApiConfig={settings.useCustomApiConfig}
            setUseCustomApiConfig={(val) => onUpdateSettings({ useCustomApiConfig: val })}
            apiKey={settings.apiKey}
            setApiKey={(val) => onUpdateSettings({ apiKey: val })}
            apiProxyUrl={settings.apiProxyUrl}
            setApiProxyUrl={(val) => onUpdateSettings({ apiProxyUrl: val })}
            useApiProxy={settings.useApiProxy ?? false}
            setUseApiProxy={(val) => onUpdateSettings({ useApiProxy: val })}
            serverManagedApi={settings.serverManagedApi ?? false}
            settings={settings}
            onUpdate={(key, val) => onUpdateSettings({ [key]: val } as any)}
            hideProviderRedirect={true}
          />
        </div>

        <div className="flex flex-col items-start gap-2 px-1 py-1 text-xs text-[var(--theme-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-2 leading-relaxed">
            <SlidersHorizontal size={14} className="mt-0.5 shrink-0 text-[var(--theme-text-link)]" />
            <span>{t('geminiGenerationSettingsHint')}</span>
          </div>
          <button
            type="button"
            onClick={() => useSettingsUiStore.getState().setActiveTab('models')}
            className="ml-[22px] shrink-0 flex items-center gap-1 font-medium text-[var(--theme-text-link)] hover:underline hover:text-[var(--theme-text-primary)] transition-colors cursor-pointer sm:ml-0"
          >
            <span>{t('settingsTabModels')}</span>
            <ArrowUpRight size={13} />
          </button>
        </div>

        <div className="space-y-2">
          <ProviderModelListSection
            providerId="gemini"
            providerName="Gemini"
            protocol="gemini"
            models={effectiveModels}
            onUpdateModels={handleUpdateModels}

            onProbeSingleModel={async (modelId) => {
              await probeModel(modelId);
            }}
            onProbeBatchModels={handleBatchHealthCheck}
            isProbingBatch={isCheckingBatch}
            probingModelIds={probingModelIds}
            modelProbeResults={modelProbeResults}
            onStopProbe={handleStopBatchHealthCheck}
            batchProgress={batchProgress}
            onResetDefaultModels={() => setIsResetConfirmOpen(true)}
          />
        </div>

        <div
          data-settings-item="gemini-safety"
          className="rounded-2xl border border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/10 p-5"
        >
          <SafetySection
            safetySettings={settings.safetySettings}
            setSafetySettings={(safetySettings) => onUpdateSettings({ safetySettings })}
            showIntro={true}
          />
        </div>

        <ConfirmationModal
          isOpen={isResetConfirmOpen}
          onClose={() => setIsResetConfirmOpen(false)}
          onConfirm={handleConfirmResetModels}
          title={t('thirdPartyResetDefaultModelsConfirmTitle') || '恢复官方预设模型列表'}
          message={
            t('thirdPartyResetDefaultModelsConfirmMessage') ||
            '确定要将模型列表恢复为 Google Gemini 官方推荐预设吗？这将还原官方的 15 个核心模型及其默认可见性与能力配置，并移除您手动添加的自定义模型。'
          }
          confirmLabel={t('thirdPartyResetDefaultModelsConfirmTitle') || '恢复预设'}
          cancelLabel={t('cancel') || '取消'}
          isDanger={false}
        />
      </div>
    </div>
  );
};
