import React, { useId } from 'react';
import { Sparkles } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { MODEL_PARAMETER_LIMITS as limits } from '@/constants/modelParameterLimits';
import { SliderWithValue } from '@/components/shared/Slider';
import type { ThinkingLevel } from '@/types';
import { THINKING_LEVEL_LABEL_KEYS } from '@/utils/model/modelThinkingSettings';

export interface ModelConfigParametersTabProps {
  temperature: number | undefined;
  setTemperature: (val: number | undefined) => void;
  topP: number | undefined;
  setTopP: (val: number | undefined) => void;
  maxOutputTokens: number | undefined;
  setMaxOutputTokens: (val: number | undefined) => void;
  topK: number | undefined;
  setTopK: (val: number | undefined) => void;
  presencePenalty: number | undefined;
  setPresencePenalty: (val: number | undefined) => void;
  frequencyPenalty: number | undefined;
  setFrequencyPenalty: (val: number | undefined) => void;
  stopSequencesStr: string;
  setStopSequencesStr: (val: string) => void;
  seed: number | undefined;
  setSeed: (val: number | undefined) => void;
  reasoningEffort: 'none' | 'low' | 'medium' | 'high' | undefined;
  setReasoningEffort: (val: 'none' | 'low' | 'medium' | 'high' | undefined) => void;
  thinkingBudget: number | undefined;
  setThinkingBudget: (val: number | undefined) => void;
  thinkingLevel?: ThinkingLevel;
  setThinkingLevel: (val: ThinkingLevel | undefined) => void;
  thinkingLevels: ThinkingLevel[];
  showThinkingBudget: boolean;
  showSamplingControls: boolean;
  isOpenAI: boolean;
  isGemini?: boolean;
}

export const ModelConfigParametersTab: React.FC<ModelConfigParametersTabProps> = ({
  temperature,
  setTemperature,
  topP,
  setTopP,
  maxOutputTokens,
  setMaxOutputTokens,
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
  thinkingLevel,
  setThinkingLevel,
  thinkingLevels,
  showThinkingBudget,
  showSamplingControls,
  isOpenAI,
  isGemini = false,
}) => {
  const { t } = useI18n();
  const id = useId();
  const hasThinkingLevels = thinkingLevels.length > 0;

  return (
    <div className="space-y-4 text-xs">
      {showSamplingControls && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                id={`${id}-temperature-label`}
                htmlFor={`${id}-temperature`}
                className="font-medium text-[var(--theme-text-primary)]"
              >
                {t('settingsTemperature')}
              </label>
              <span className="font-mono text-[var(--theme-text-secondary)]">
                {temperature !== undefined ? temperature.toFixed(2) : t('settingsDefault')}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <SliderWithValue
                id={`${id}-temperature`}
                ariaLabelledBy={`${id}-temperature-label`}
                numberAriaLabel={t('settingsTemperature')}
                {...limits.temperature}
                step={0.05}
                value={temperature ?? 1}
                displayValue={temperature !== undefined ? temperature.toFixed(2) : ''}
                placeholder={t('settingsDefault')}
                formatValue={(v) => v.toFixed(2)}
                onChange={(v) => setTemperature(Number.isFinite(v) ? v : undefined)}
                className="flex-1"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                id={`${id}-top-p-label`}
                htmlFor={`${id}-top-p`}
                className="font-medium text-[var(--theme-text-primary)]"
              >
                {t('settingsTopP')}
              </label>
              <span className="font-mono text-[var(--theme-text-secondary)]">
                {topP !== undefined ? topP.toFixed(2) : t('settingsDefault')}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <SliderWithValue
                id={`${id}-top-p`}
                ariaLabelledBy={`${id}-top-p-label`}
                numberAriaLabel={t('settingsTopP')}
                {...limits.topP}
                step={0.05}
                value={topP ?? 0.95}
                displayValue={topP !== undefined ? topP.toFixed(2) : ''}
                placeholder={t('settingsDefault')}
                formatValue={(v) => v.toFixed(2)}
                onChange={(v) => setTopP(Number.isFinite(v) ? v : undefined)}
                className="flex-1"
              />
            </div>
          </div>
        </div>
      )}

      <div className={showSamplingControls ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid gap-3'}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor={`${id}-max-output-tokens`} className="font-medium text-[var(--theme-text-primary)]">
              {t('settingsMaxOutputTokens')}
            </label>
          </div>
          <input
            type="number"
            id={`${id}-max-output-tokens`}
            {...limits.maxOutputTokens}
            step="256"
            placeholder={t('settingsMaxOutputTokensPlaceholder')}
            value={maxOutputTokens ?? ''}
            onChange={(event) => {
              const parsedTokens = event.target.value === '' ? undefined : parseInt(event.target.value, 10);
              setMaxOutputTokens(parsedTokens);
            }}
            className={`w-full p-2 font-mono rounded-xl border ${SETTINGS_INPUT_CLASS}`}
          />
        </div>

        {showSamplingControls && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`${id}-top-k`} className="font-medium text-[var(--theme-text-primary)]">
                {t('settingsTopK')}
              </label>
            </div>
            <input
              type="number"
              id={`${id}-top-k`}
              {...limits.topK}
              step="1"
              placeholder={t('settingsDefault')}
              value={topK ?? ''}
              onChange={(event) => {
                const parsedTopK = event.target.value === '' ? undefined : parseInt(event.target.value, 10);
                setTopK(parsedTopK);
              }}
              className={`w-full p-2 font-mono rounded-xl border ${SETTINGS_INPUT_CLASS}`}
            />
          </div>
        )}
      </div>

      {(isOpenAI || hasThinkingLevels || showThinkingBudget) && (
        <div className="p-3 rounded-xl border border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/20 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--theme-text-primary)]">
              <Sparkles size={14} className="text-[var(--theme-text-warning)]" />
              <span id={`${id}-thinking-label`}>
                {isOpenAI
                  ? t('settingsModelConfigReasoningEffort') || 'Reasoning Effort'
                  : hasThinkingLevels
                    ? t('settingsModelConfigThinkingLevel') || 'Thinking Level'
                    : t('settingsModelConfigThinkingBudget') || 'Thinking Budget Tokens'}
              </span>
            </div>
            <span className="text-micro font-mono text-[var(--theme-text-secondary)]">
              {isOpenAI
                ? (reasoningEffort ?? t('settingsModelConfigEffortDefault') ?? 'Default')
                : hasThinkingLevels
                  ? thinkingLevel
                    ? t(THINKING_LEVEL_LABEL_KEYS[thinkingLevel])
                    : t('settingsDefault')
                  : thinkingBudget
                    ? `${thinkingBudget} tokens`
                    : t('settingsDefault')}
            </span>
          </div>

          {isOpenAI ? (
            <div role="group" aria-labelledby={`${id}-thinking-label`} className="grid grid-cols-4 gap-1.5">
              {[
                { id: undefined, label: t('settingsModelConfigEffortDefault') || 'Default' },
                { id: 'low' as const, label: t('settingsModelConfigEffortLow') || 'Low' },
                { id: 'medium' as const, label: t('settingsModelConfigEffortMedium') || 'Medium' },
                { id: 'high' as const, label: t('settingsModelConfigEffortHigh') || 'High' },
              ].map((item) => {
                const isSelected = reasoningEffort === item.id;
                return (
                  <button
                    key={String(item.id)}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setReasoningEffort(item.id)}
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer text-center ${
                      isSelected
                        ? 'bg-[var(--theme-border-focus)] text-white border-transparent'
                        : 'border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-secondary)]/40 hover:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          ) : hasThinkingLevels ? (
            <div
              role="group"
              aria-labelledby={`${id}-thinking-label`}
              className="grid grid-cols-3 gap-1.5 sm:grid-cols-5"
            >
              {[
                { id: undefined, label: t('settingsDefault') },
                ...thinkingLevels.map((level) => ({ id: level, label: t(THINKING_LEVEL_LABEL_KEYS[level]) })),
              ].map((item) => {
                const isSelected = thinkingLevel === item.id;
                return (
                  <button
                    key={String(item.id)}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setThinkingLevel(item.id)}
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer text-center ${
                      isSelected
                        ? 'bg-[var(--theme-border-focus)] text-white border-transparent'
                        : 'border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-secondary)]/40 hover:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <SliderWithValue
                ariaLabelledBy={`${id}-thinking-label`}
                numberAriaLabel={t('settingsModelConfigThinkingBudget') || 'Thinking Budget Tokens'}
                {...limits.thinkingBudget}
                step={1024}
                value={thinkingBudget ?? 0}
                displayValue={thinkingBudget ?? ''}
                placeholder="0 (Off/Default)"
                unit="tokens"
                onChange={(v) => setThinkingBudget(Number.isNaN(v) ? undefined : v > 0 ? v : v === 0 ? undefined : v)}
                className="flex-1"
              />
            </div>
          )}
        </div>
      )}

      {!isGemini && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium text-[var(--theme-text-primary)]">
                <label htmlFor={`${id}-presence-penalty`}>{t('settingsPresencePenalty')}</label>
              </div>
              <span className="font-mono text-[var(--theme-text-secondary)]">
                {presencePenalty !== undefined ? presencePenalty.toFixed(2) : t('settingsDefault')}
              </span>
            </div>
            <SliderWithValue
              id={`${id}-presence-penalty`}
              {...limits.penalty}
              step={0.1}
              value={presencePenalty ?? 0}
              numberAriaLabel={t('settingsPresencePenalty')}
              onChange={(v) => setPresencePenalty(Number.isFinite(v) ? v : undefined)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium text-[var(--theme-text-primary)]">
                <label htmlFor={`${id}-frequency-penalty`}>{t('settingsFrequencyPenalty')}</label>
              </div>
              <span className="font-mono text-[var(--theme-text-secondary)]">
                {frequencyPenalty !== undefined ? frequencyPenalty.toFixed(2) : t('settingsDefault')}
              </span>
            </div>
            <SliderWithValue
              id={`${id}-frequency-penalty`}
              {...limits.penalty}
              step={0.1}
              value={frequencyPenalty ?? 0}
              numberAriaLabel={t('settingsFrequencyPenalty')}
              onChange={(v) => setFrequencyPenalty(Number.isFinite(v) ? v : undefined)}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor={`${id}-stop-sequences`} className="font-medium text-[var(--theme-text-primary)]">
            {t('settingsStopSequences')}
          </label>
          <input
            type="text"
            id={`${id}-stop-sequences`}
            value={stopSequencesStr}
            onChange={(event) => setStopSequencesStr(event.target.value)}
            placeholder={t('settingsStopSequencesPlaceholder')}
            className={`w-full p-2 font-mono rounded-xl border ${SETTINGS_INPUT_CLASS}`}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${id}-seed`} className="font-medium text-[var(--theme-text-primary)]">
            {t('settingsSeed')}
          </label>
          <input
            type="number"
            id={`${id}-seed`}
            value={seed ?? ''}
            placeholder="e.g. 42"
            onChange={(event) => {
              const parsedSeed = event.target.value === '' ? undefined : parseInt(event.target.value, 10);
              setSeed(parsedSeed);
            }}
            className={`w-full p-2 font-mono rounded-xl border ${SETTINGS_INPUT_CLASS}`}
          />
        </div>
      </div>
    </div>
  );
};
