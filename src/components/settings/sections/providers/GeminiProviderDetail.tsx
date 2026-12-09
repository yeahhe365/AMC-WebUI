import React, { useState, useRef, useMemo, useLayoutEffect } from 'react';
import { SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import type { AppSettings, ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
import { getModelCapabilities, isOmniVideoModel } from '@/utils/model/modelCapabilities';
import { getGeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import { GEMINI_PROVIDER_UI_ID, useProviderUiStore } from '@/stores/providerUiStore';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { ApiConfigSection } from '@/components/settings/sections/ApiConfigSection';
import { ProviderModelListSection } from './models/ProviderModelListSection';
import { SafetySection } from '@/components/settings/sections/SafetySection';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import {
  getGeminiProbeCredentials,
  probeGeminiTextModelWithFallback,
  redactGeminiProbeMessage,
} from '@/services/api/geminiModelProbe';
import { generateMusic } from '@/services/api/generation/musicApi';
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
  models: ModelOption[];
  onUpdateModels: (models: ModelOption[]) => void;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onCloseModal?: () => void;
}

export const GeminiProviderDetail: React.FC<GeminiProviderDetailProps> = ({
  settings,
  models,
  onUpdateModels,
  onUpdateSettings,
  onCloseModal: _onCloseModal,
}) => {
  const { t } = useI18n();
  const testModels = useMemo(
    () =>
      models.filter(
        (model) => !model.unavailable && !model.capabilities?.embedding && getProbeMode(model.id) === 'text',
      ),
    [models],
  );

  const probeRevision = useProviderUiStore((state) => state.probeRevisionByConnection[GEMINI_PROVIDER_UI_ID]);
  const isCurrentProbe = () =>
    probeRevision === useProviderUiStore.getState().probeRevisionByConnection[GEMINI_PROVIDER_UI_ID];
  const modelProbeResults = useProviderUiStore(
    (state) => state.modelProbeResultsByConnection[GEMINI_PROVIDER_UI_ID] ?? EMPTY_PROBE_RESULTS,
  );
  const [probingModelIds, setProbingModelIds] = useState<Set<string>>(new Set());
  const activeModelProbes = useRef(new Map<string, { controller: AbortController; signal: AbortSignal }>());
  const [isCheckingBatch, setIsCheckingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const batchAbortControllerRef = useRef<AbortController | null>(null);

  useLayoutEffect(() => {
    const probes = activeModelProbes.current;
    setProbingModelIds(new Set());
    setIsCheckingBatch(false);
    setBatchProgress(null);
    return () => {
      batchAbortControllerRef.current?.abort();
      batchAbortControllerRef.current = null;
      for (const { controller } of probes.values()) controller.abort();
      probes.clear();
    };
  }, [
    probeRevision,
    settings.apiKey,
    settings.apiProxyUrl,
    settings.serverAccessPassword,
    settings.serverManagedApi,
    settings.useApiProxy,
    settings.useCustomApiConfig,
  ]);

  const handleConfirmResetModels = () => {
    onUpdateModels(getDefaultModelOptions());
    toastSuccess(t('thirdPartyResetDefaultModelsSuccess') || '已恢复官方预设模型列表');
    setIsResetConfirmOpen(false);
  };

  const probeModel = async (modelId: string, batchSignal?: AbortSignal) => {
    if (batchSignal?.aborted || !isCurrentProbe()) return 'skipped';
    const { setModelProbeResult } = useProviderUiStore.getState();
    const runningProbe = activeModelProbes.current.get(modelId);
    if (runningProbe && !runningProbe.signal.aborted) return 'skipped';
    const mode = getProbeMode(modelId);
    if (mode === 'specialized' || (batchSignal && mode !== 'text')) {
      setModelProbeResult(GEMINI_PROVIDER_UI_ID, modelId, { status: 'skipped' });
      return 'skipped';
    }
    const controller = new AbortController();
    const signal = batchSignal ? AbortSignal.any([controller.signal, batchSignal]) : controller.signal;
    const probe = { controller, signal };
    activeModelProbes.current.set(modelId, probe);
    setProbingModelIds(new Set(activeModelProbes.current.keys()));

    const { keys } = getGeminiProbeCredentials(settings);
    const startTime = performance.now();
    try {
      if (!keys.length) {
        throw new Error(t('apiConfigNoKeyProvided') || 'No API key provided');
      }

      let latencyMs: number;
      let keyNumber: number | undefined;
      if (mode === 'music') {
        await generateMusic({
          apiKey: keys[0],
          appSettings: settings,
          modelId,
          text: 'A short, simple instrumental melody played on a soft piano.',
          files: [],
          signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
        });
        latencyMs = Math.round(performance.now() - startTime);
      } else {
        ({ latencyMs, keyNumber } = await probeGeminiTextModelWithFallback(keys, modelId, settings, signal));
      }
      if (signal.aborted || !isCurrentProbe()) return 'skipped';
      setModelProbeResult(GEMINI_PROVIDER_UI_ID, modelId, {
        connectionId: GEMINI_PROVIDER_UI_ID,
        modelId,
        status: 'success',
        latencyMs,
        keyNumber,
        grade: getLatencyGrade(latencyMs, true),
        timestamp: Date.now(),
      });
      if (!batchSignal) {
        toastSuccess(t('thirdPartyToastSingleProbeSuccess', { modelId, latency: formatLatency(latencyMs) }));
      }
      return 'success';
    } catch (probeError) {
      if (signal.aborted || !isCurrentProbe()) return 'skipped';
      const latency = Math.round(performance.now() - startTime);
      const errorMessage = redactGeminiProbeMessage(getErrorMessage(probeError), keys, settings.serverAccessPassword);
      setModelProbeResult(GEMINI_PROVIDER_UI_ID, modelId, {
        connectionId: GEMINI_PROVIDER_UI_ID,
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
      if (activeModelProbes.current.get(modelId) === probe) {
        activeModelProbes.current.delete(modelId);
        setProbingModelIds(new Set(activeModelProbes.current.keys()));
      }
    }
  };

  const handleBatchHealthCheck = async (targetModels: ModelOption[]) => {
    if (targetModels.length === 0 || batchAbortControllerRef.current || !isCurrentProbe()) return;
    const controller = new AbortController();
    batchAbortControllerRef.current = controller;
    setIsCheckingBatch(true);
    setBatchProgress({ completed: 0, total: targetModels.length });

    try {
      const counts = { success: 0, error: 0, skipped: 0 };
      let completed = 0;
      for (const model of targetModels) {
        if (controller.signal.aborted || !isCurrentProbe()) break;
        const status = await probeModel(model.id, controller.signal);
        if (controller.signal.aborted || !isCurrentProbe()) break;
        counts[status]++;
        completed++;
        setBatchProgress({ completed, total: targetModels.length });
      }
      if (!controller.signal.aborted && isCurrentProbe()) {
        const announce = counts.error > 0 ? toastWarning : counts.success > 0 ? toastSuccess : toastInfo;
        announce(t('thirdPartyToastBatchProbeComplete', counts));
      }
    } catch (batchError) {
      if (!controller.signal.aborted && isCurrentProbe()) toastError(getErrorMessage(batchError));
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
            testModels={testModels}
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
            providerId={GEMINI_PROVIDER_UI_ID}
            providerName="Gemini"
            protocol="gemini"
            models={models}
            onUpdateModels={onUpdateModels}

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
          className="rounded-2xl border border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/10 p-3 sm:p-5"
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
          message={t('thirdPartyResetDefaultModelsConfirmMessage')}
          confirmLabel={t('thirdPartyResetDefaultModelsConfirmTitle') || '恢复预设'}
          cancelLabel={t('cancel') || '取消'}
          isDanger={false}
        />
      </div>
    </div>
  );
};
