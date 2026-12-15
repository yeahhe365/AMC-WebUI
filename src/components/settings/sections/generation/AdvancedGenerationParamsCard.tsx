import React from 'react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { SETTINGS_VALUE_BADGE_CLASS } from '@/constants/designTokens';
import { type AppSettings, MediaResolution } from '@/types';
import type { getGenerationSettingsVisibility } from '@/utils/model/generationSettingsVisibility';
import { useI18n } from '@/contexts/I18nContext';
import { InfoTooltip } from '@/components/shared/Tooltip';
import { Select } from '@/components/shared/Select';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { Slider } from '@/components/shared/Slider';

const parameterGrid = 'grid grid-cols-1 items-end gap-x-6 gap-y-4 @min-[36rem]/generation:grid-cols-2';
const parameterLabel = 'flex items-center text-sm font-medium text-[var(--theme-text-primary)]';
const parameterInput = `w-full rounded-lg border p-2.5 text-sm ${SETTINGS_INPUT_CLASS}`;

interface AdvancedGenerationParamsCardProps {
  isThirdPartyMode?: boolean;
  topP: number;
  topK: number;
  maxOutputTokens?: number;
  localStopSequences: string;
  setLocalStopSequences: (val: string) => void;
  handleStopSequencesBlur: () => void;
  presencePenalty?: number;
  frequencyPenalty?: number;
  seed?: number;
  mediaResolution?: MediaResolution;
  isRawModeEnabled: boolean;
  hideThinkingInContext: boolean;
  alwaysKeepThinkingInContext: boolean;
  visibility: ReturnType<typeof getGenerationSettingsVisibility>;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const AdvancedGenerationParamsCard: React.FC<AdvancedGenerationParamsCardProps> = ({
  isThirdPartyMode = false,
  topP,
  topK,
  maxOutputTokens,
  localStopSequences,
  setLocalStopSequences,
  handleStopSequencesBlur,
  presencePenalty,
  frequencyPenalty,
  seed,
  mediaResolution,
  isRawModeEnabled,
  hideThinkingInContext,
  alwaysKeepThinkingInContext,
  visibility: { showMediaResolution, showRawMode, showThinkingContext, isNativeAudio },
  onUpdateSetting,
}) => {
  const { t } = useI18n();

  return (
    <div
      className="space-y-4 pt-2 pb-4"
      role="group"
      aria-label={t('settingsAdvancedParamsTitle')}
      data-settings-item="models-advanced"
    >
      <div className={parameterGrid}>
        <div data-settings-item="models-top-p">
          <div className="flex items-center justify-between mb-2">
            <div className={parameterLabel}>
              <label htmlFor="top-p-slider">{t('settingsTopP')}</label>
              <InfoTooltip label={t('settingsTopP')} text={t('chatBehaviorTopPTooltip')} />
            </div>
            <span className={SETTINGS_VALUE_BADGE_CLASS}>{Number(topP).toFixed(2)}</span>
          </div>
          <Slider
            id="top-p-slider"
            min={0}
            max={1}
            step={0.05}
            value={topP}
            onChange={(val) => onUpdateSetting('topP', val)}
            ariaLabel={t('settingsTopP')}
          />
        </div>

        <div data-settings-item="models-top-k">
          <div className="flex items-center justify-between mb-2">
            <div className={parameterLabel}>
              <label htmlFor="top-k-slider">{t('settingsTopK')}</label>
              <InfoTooltip label={t('settingsTopK')} text={t('settingsTopKTooltip')} />
            </div>
            <span className={SETTINGS_VALUE_BADGE_CLASS}>{topK}</span>
          </div>
          <Slider
            id="top-k-slider"
            min={0}
            max={128}
            step={1}
            value={topK}
            onChange={(val) => onUpdateSetting('topK', Math.round(val))}
            ariaLabel={t('settingsTopK')}
          />
        </div>

        <div data-settings-item="models-max-output-tokens">
          <div className={`${parameterLabel} mb-1.5`}>
            <label htmlFor="max-output-tokens-input">{t('settingsMaxOutputTokens')}</label>
            <InfoTooltip label={t('settingsMaxOutputTokens')} text={t('settingsMaxOutputTokensTooltip')} />
          </div>
          <input
            id="max-output-tokens-input"
            type="number"
            min="1"
            max="1048576"
            step="1"
            value={maxOutputTokens ?? ''}
            onChange={(event) => {
              const rawValue = event.target.value.trim();
              const parsedTokens = rawValue === '' ? undefined : parseInt(rawValue, 10);
              onUpdateSetting('maxOutputTokens', parsedTokens && parsedTokens > 0 ? parsedTokens : undefined);
            }}
            placeholder={t('settingsMaxOutputTokensPlaceholder')}
            className={parameterInput}
          />
        </div>

        <div data-settings-item="models-stop-sequences">
          <div className={`${parameterLabel} mb-1.5`}>
            <label htmlFor="stop-sequences-input">{t('settingsStopSequences')}</label>
            <InfoTooltip label={t('settingsStopSequences')} text={t('settingsStopSequencesTooltip')} />
          </div>
          <input
            id="stop-sequences-input"
            type="text"
            value={localStopSequences}
            onChange={(event) => setLocalStopSequences(event.target.value)}
            onBlur={handleStopSequencesBlur}
            placeholder={t('settingsStopSequencesPlaceholder')}
            className={parameterInput}
          />
        </div>
      </div>

      <div className={parameterGrid}>
        <div data-settings-item="models-presence-penalty" className="space-y-2">
          <div className="flex items-center justify-between">
            <div className={parameterLabel}>
              <label htmlFor="presence-penalty-slider">{t('settingsPresencePenalty')}</label>
              <InfoTooltip label={t('settingsPresencePenalty')} text={t('settingsPresencePenaltyTooltip')} />
            </div>
            {isThirdPartyMode && (
              <span className={SETTINGS_VALUE_BADGE_CLASS}>{(presencePenalty ?? 0).toFixed(2)}</span>
            )}
          </div>
          <Slider
            id="presence-penalty-slider"
            min={-2}
            max={2}
            step={0.1}
            disabled={!isThirdPartyMode}
            className={isThirdPartyMode ? '' : 'opacity-40 grayscale'}
            value={presencePenalty ?? 0}
            onChange={(val) => {
              onUpdateSetting('presencePenalty', val === 0 ? undefined : val);
            }}
            ariaLabel={t('settingsPresencePenalty')}
          />
        </div>

        <div data-settings-item="models-frequency-penalty" className="space-y-2">
          <div className="flex items-center justify-between">
            <div className={parameterLabel}>
              <label htmlFor="frequency-penalty-slider">{t('settingsFrequencyPenalty')}</label>
              <InfoTooltip label={t('settingsFrequencyPenalty')} text={t('settingsFrequencyPenaltyTooltip')} />
            </div>
            {isThirdPartyMode && (
              <span className={SETTINGS_VALUE_BADGE_CLASS}>{(frequencyPenalty ?? 0).toFixed(2)}</span>
            )}
          </div>
          <Slider
            id="frequency-penalty-slider"
            min={-2}
            max={2}
            step={0.1}
            disabled={!isThirdPartyMode}
            className={isThirdPartyMode ? '' : 'opacity-40 grayscale'}
            value={frequencyPenalty ?? 0}
            onChange={(val) => {
              onUpdateSetting('frequencyPenalty', val === 0 ? undefined : val);
            }}
            ariaLabel={t('settingsFrequencyPenalty')}
          />
        </div>
        {!isThirdPartyMode && (
          <p className="col-span-full -mt-2 text-xs text-[var(--theme-text-secondary)]">
            {t('settingsGeminiUnsupportedPenalty')}
          </p>
        )}
      </div>

      <div className={parameterGrid}>
        <div data-settings-item="models-seed">
          <div className={`${parameterLabel} mb-1.5`}>
            <label htmlFor="seed-input">{t('settingsSeed')}</label>
            <InfoTooltip label={t('settingsSeed')} text={t('settingsSeedTooltip')} />
          </div>
          <input
            id="seed-input"
            type="number"
            step="1"
            value={seed ?? ''}
            onChange={(event) => {
              const rawValue = event.target.value.trim();
              const parsedSeed = rawValue === '' ? undefined : parseInt(rawValue, 10);
              onUpdateSetting('seed', parsedSeed !== undefined && Number.isFinite(parsedSeed) ? parsedSeed : undefined);
            }}
            placeholder={t('settingsSeedPlaceholder')}
            className={parameterInput}
          />
        </div>

        {showMediaResolution && (
          <div data-settings-item="models-media-resolution">
            <Select
              id="media-resolution-select"
              label={t('settingsMediaResolution')}
              labelContent={<span className={parameterLabel}>{t('settingsMediaResolution')}</span>}
              helpText={isNativeAudio ? t('settingsMediaResolutionLiveTooltip') : t('settingsMediaResolutionTooltip')}
              value={mediaResolution}
              onChange={(event) => onUpdateSetting('mediaResolution', event.target.value as MediaResolution)}
            >
              <option value={MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED}>{t('mediaResolutionUnspecified')}</option>
              <option value={MediaResolution.MEDIA_RESOLUTION_LOW}>{t('mediaResolutionLow')}</option>
              {!isNativeAudio && (
                <option value={MediaResolution.MEDIA_RESOLUTION_MEDIUM}>{t('mediaResolutionMedium')}</option>
              )}
              {!isNativeAudio && (
                <option value={MediaResolution.MEDIA_RESOLUTION_HIGH}>{t('mediaResolutionHigh')}</option>
              )}
            </Select>
          </div>
        )}
      </div>
      {(showRawMode || showThinkingContext) && (
        <div className="divide-y divide-[var(--theme-border-secondary)]/50 border-t border-[var(--theme-border-secondary)]/50 -mb-2">
          {showRawMode && (
            <div data-settings-item="models-raw-mode">
              <ToggleItem
                label={t('settingsRawModeLabel')}
                checked={isRawModeEnabled}
                onChange={(value) => onUpdateSetting('isRawModeEnabled', value)}
                tooltip={t('settingsRawModeTooltip')}
              />
            </div>
          )}

          {showThinkingContext && (
            <>
              <div data-settings-item="models-hide-thinking">
                <ToggleItem
                  label={t('settingsHideThinkingInContextLabel')}
                  checked={hideThinkingInContext}
                  onChange={(value) => {
                    onUpdateSetting('hideThinkingInContext', value);
                    if (value) onUpdateSetting('alwaysKeepThinkingInContext', false);
                  }}
                  tooltip={t('settingsHideThinkingInContextTooltip')}
                />
              </div>
              <div data-settings-item="models-always-keep-thinking">
                <ToggleItem
                  label={t('settingsAlwaysKeepThinkingInContextLabel')}
                  checked={alwaysKeepThinkingInContext}
                  onChange={(value) => {
                    onUpdateSetting('alwaysKeepThinkingInContext', value);
                    if (value) onUpdateSetting('hideThinkingInContext', false);
                  }}
                  tooltip={t('settingsAlwaysKeepThinkingInContextTooltip')}
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
