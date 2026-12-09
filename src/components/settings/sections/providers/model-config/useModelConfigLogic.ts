import { useState, useEffect } from 'react';
import type { ModelCapabilities, ModelOption, ModelParameters, ThinkingLevel, ThirdPartyApiProtocol } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { copyTextToClipboard } from '@/utils/clipboard';
import { toastError, toastSuccess } from '@/stores/toastStore';
import { getOrInferModelCapabilities } from '@/utils/model/knownModelsCatalog';
import {
  isGemini3Model,
  isGemini4Model,
  isGeminiRoboticsModel,
  normalizeThinkingLevelForModel,
} from '@/utils/model/modelCapabilities';
import { getGeminiThinkingLevels } from '@/utils/model/modelThinkingSettings';
import { getParameterWithinLimits, MODEL_PARAMETER_LIMITS } from '@/constants/modelParameterLimits';

export type TabType = 'info' | 'parameters';

export interface UseModelConfigLogicParams {
  model: ModelOption | null;
  protocol?: ThirdPartyApiProtocol | 'gemini';
  existingModelIds?: string[];
  onClose: () => void;
  onSave: (updates: Partial<ModelOption>) => void;
}

export function useModelConfigLogic({
  model,
  protocol,
  existingModelIds = [],
  onClose,
  onSave,
}: UseModelConfigLogicParams) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>('info');
  const [copiedId, setCopiedId] = useState(false);
  const [showValidation, setShowValidation] = useState(false);

  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [contextWindow, setContextWindow] = useState<number | undefined>(undefined);
  const [capabilities, setCapabilities] = useState<ModelCapabilities>({});

  const [temperature, setTemperature] = useState<number | undefined>(undefined);
  const [maxOutputTokens, setMaxOutputTokens] = useState<number | undefined>(undefined);
  const [topP, setTopP] = useState<number | undefined>(undefined);
  const [topK, setTopK] = useState<number | undefined>(undefined);
  const [presencePenalty, setPresencePenalty] = useState<number | undefined>(undefined);
  const [frequencyPenalty, setFrequencyPenalty] = useState<number | undefined>(undefined);
  const [stopSequencesStr, setStopSequencesStr] = useState('');
  const [seed, setSeed] = useState<number | undefined>(undefined);
  const [reasoningEffort, setReasoningEffort] = useState<'none' | 'low' | 'medium' | 'high' | undefined>(undefined);
  const [thinkingBudget, setThinkingBudget] = useState<number | undefined>(undefined);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel | undefined>(undefined);

  useEffect(() => {
    if (model) {
      setShowValidation(false);
      setName(model.name || model.id);
      setId(model.id);
      setIsPinned(Boolean(model.isPinned));
      setContextWindow(model.contextWindow);

      const baseCaps = getOrInferModelCapabilities(model);
      setCapabilities({ ...baseCaps, ...(model.capabilities || {}) });

      const modelParameters = model.parameters;
      setTemperature(modelParameters?.temperature);
      setMaxOutputTokens(modelParameters?.maxOutputTokens);
      setTopP(modelParameters?.topP);
      setTopK(modelParameters?.topK);
      setPresencePenalty(modelParameters?.presencePenalty);
      setFrequencyPenalty(modelParameters?.frequencyPenalty);
      setStopSequencesStr(
        Array.isArray(modelParameters?.stopSequences) ? modelParameters.stopSequences.join(', ') : '',
      );
      setSeed(modelParameters?.seed);
      setReasoningEffort(modelParameters?.reasoningEffort);
      setThinkingBudget(modelParameters?.thinkingBudget);
      setThinkingLevel(modelParameters?.thinkingLevel);
    }
  }, [model]);

  const isOpenAI = protocol === 'openai-compatible' || protocol === 'openai-responses';
  const isGemini = protocol === 'gemini' || model?.providerId === 'gemini' || (!protocol && !model?.providerId);
  const modelId = id.trim() || model?.id || '';
  const thinkingLevels = isGemini && !isGeminiRoboticsModel(modelId) ? getGeminiThinkingLevels(modelId) : [];
  const normalizedThinkingLevel =
    thinkingLevel && thinkingLevels.length > 0 ? normalizeThinkingLevelForModel(modelId, thinkingLevel) : undefined;
  const selectedThinkingLevel =
    normalizedThinkingLevel && thinkingLevels.includes(normalizedThinkingLevel) ? normalizedThinkingLevel : undefined;
  const showThinkingBudget = !isOpenAI && !thinkingLevels.length && !(isGemini && isGemini3Model(modelId));
  const showSamplingControls = !isGemini || !isGemini4Model(modelId);
  const limits = MODEL_PARAMETER_LIMITS;
  const invalidParameter = [
    { value: contextWindow, range: limits.contextWindow, label: 'settingsModelConfigContextWindow', tab: 'info' },
    ...(showSamplingControls
      ? [
          { value: temperature, range: limits.temperature, label: 'settingsTemperature', tab: 'parameters' },
          { value: topP, range: limits.topP, label: 'settingsTopP', tab: 'parameters' },
          { value: topK, range: limits.topK, label: 'settingsTopK', tab: 'parameters' },
        ]
      : []),
    { value: maxOutputTokens, range: limits.maxOutputTokens, label: 'settingsMaxOutputTokens', tab: 'parameters' },
    ...(!isGemini
      ? [
          { value: presencePenalty, range: limits.penalty, label: 'settingsPresencePenalty', tab: 'parameters' },
          { value: frequencyPenalty, range: limits.penalty, label: 'settingsFrequencyPenalty', tab: 'parameters' },
        ]
      : []),
    ...(showThinkingBudget
      ? [
          {
            value: thinkingBudget,
            range: limits.thinkingBudget,
            label: 'settingsModelConfigThinkingBudget',
            tab: 'parameters',
          },
        ]
      : []),
  ].find(({ value, range }) => value !== undefined && getParameterWithinLimits(value, range) === undefined);
  const validationMessage =
    showValidation && invalidParameter
      ? t('settingsModelConfigRangeError', { field: t(invalidParameter.label), ...invalidParameter.range })
      : undefined;

  const handleCopyId = async () => {
    await copyTextToClipboard(id);
    setCopiedId(true);
    toastSuccess(t('thirdPartyToastCopied') || 'Copied to clipboard');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleResetParameters = () => {
    setTemperature(undefined);
    setMaxOutputTokens(undefined);
    setTopP(undefined);
    setTopK(undefined);
    setPresencePenalty(undefined);
    setFrequencyPenalty(undefined);
    setStopSequencesStr('');
    setSeed(undefined);
    setReasoningEffort(undefined);
    setThinkingBudget(undefined);
    setThinkingLevel(undefined);
  };

  const toggleCapability = (key: keyof ModelCapabilities) => {
    setCapabilities((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = () => {
    if (!model) return;
    const trimmedId = id.trim();
    if (!trimmedId) {
      toastError(t('settingsModelConfigIdRequired') || 'Model ID is required');
      return;
    }

    if (trimmedId !== model.id && existingModelIds.includes(trimmedId)) {
      toastError(t('settingsModelConfigIdConflict') || 'A model with this ID already exists');
      return;
    }

    if (invalidParameter) {
      setShowValidation(true);
      setActiveTab(invalidParameter.tab === 'info' ? 'info' : 'parameters');
      return;
    }

    const trimmedStops = stopSequencesStr
      .split(/[,，\n]+/)
      .map((stopSequence) => stopSequence.trim())
      .filter(Boolean);

    const params: ModelParameters = {};
    if (Number.isFinite(temperature)) params.temperature = temperature;
    if (Number.isFinite(maxOutputTokens)) params.maxOutputTokens = maxOutputTokens;
    if (Number.isFinite(topP)) params.topP = topP;
    if (Number.isFinite(topK)) params.topK = topK;
    if (!isGemini) {
      if (Number.isFinite(presencePenalty)) params.presencePenalty = presencePenalty;
      if (Number.isFinite(frequencyPenalty)) params.frequencyPenalty = frequencyPenalty;
    }
    if (trimmedStops.length > 0) params.stopSequences = trimmedStops;
    if (Number.isFinite(seed)) params.seed = seed;
    if (reasoningEffort) params.reasoningEffort = reasoningEffort;
    if (selectedThinkingLevel) params.thinkingLevel = selectedThinkingLevel;
    if (
      showThinkingBudget &&
      typeof thinkingBudget === 'number' &&
      Number.isFinite(thinkingBudget) &&
      thinkingBudget > 0
    ) {
      params.thinkingBudget = thinkingBudget;
    }

    const updates: Partial<ModelOption> = {
      id: id.trim() || model.id,
      name: name.trim() || id.trim() || model.id,
      isPinned,
      contextWindow: typeof contextWindow === 'number' && contextWindow > 0 ? contextWindow : undefined,
      capabilities: Object.keys(capabilities).length > 0 ? capabilities : undefined,
      parameters: Object.keys(params).length > 0 ? params : undefined,
    };

    onSave(updates);
    onClose();
  };

  return {
    t,
    activeTab,
    setActiveTab,
    copiedId,
    name,
    setName,
    id,
    setId,
    isPinned,
    setIsPinned,
    contextWindow,
    setContextWindow,
    capabilities,
    temperature,
    setTemperature,
    maxOutputTokens,
    setMaxOutputTokens,
    topP,
    setTopP,
    topK,
    setTopK,
    presencePenalty,
    setPresencePenalty,
    frequencyPenalty,
    setFrequencyPenalty,
    stopSequencesStr,
    setStopSequencesStr,
    seed,
    setSeed,
    reasoningEffort,
    setReasoningEffort,
    thinkingBudget,
    setThinkingBudget,
    thinkingLevel: selectedThinkingLevel,
    setThinkingLevel,
    thinkingLevels,
    showThinkingBudget,
    isOpenAI,
    isGemini,
    showSamplingControls,
    validationMessage,
    handleCopyId,
    handleResetParameters,
    toggleCapability,
    handleSave,
  };
}
