import React from 'react';
import { Image as ImageIcon, Info } from 'lucide-react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import {
  SETTINGS_SECTION_CARD_CLASS,
  SETTINGS_SECTION_LABEL_CLASS,
  SETTINGS_VALUE_BADGE_CLASS,
} from '@/constants/designTokens';
import { type AppSettings, MediaResolution } from '@/types';
import type { getGenerationSettingsVisibility } from '@/utils/model/generationSettingsVisibility';
import { useI18n } from '@/contexts/I18nContext';
import { Tooltip } from '@/components/shared/Tooltip';
import { Select } from '@/components/shared/Select';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { Slider } from '@/components/shared/Slider';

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
    <div className={`${SETTINGS_SECTION_CARD_CLASS} space-y-5`} data-settings-item="models-advanced">
      <span className={SETTINGS_SECTION_LABEL_CLASS}>{t('settingsAdvancedParamsTitle')}</span>

      <div data-settings-item="models-top-p">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="top-p-slider" className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}>
            {t('settingsTopP')}
            <Tooltip text={t('chatBehaviorTopPTooltip')}>
              <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
            </Tooltip>
          </label>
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
          <label htmlFor="top-k-slider" className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}>
            {t('settingsTopK')}
            <Tooltip text={t('settingsTopKTooltip')}>
              <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
            </Tooltip>
          </label>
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
        <div className="flex items-center justify-between mb-2">
          <label
            htmlFor="max-output-tokens-input"
            className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}
          >
            {t('settingsMaxOutputTokens')}
            <Tooltip text={t('settingsMaxOutputTokensTooltip')}>
              <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
            </Tooltip>
          </label>
          <span className={SETTINGS_VALUE_BADGE_CLASS}>
            {maxOutputTokens && maxOutputTokens > 0 ? maxOutputTokens : t('settingsDefaultUnset')}
          </span>
        </div>
        <input
          id="max-output-tokens-input"
          type="number"
          min="1"
          max="1048576"
          step="256"
          value={maxOutputTokens ?? ''}
          onChange={(event) => {
            const rawValue = event.target.value.trim();
            const parsedTokens = rawValue === '' ? undefined : parseInt(rawValue, 10);
            onUpdateSetting('maxOutputTokens', parsedTokens && parsedTokens > 0 ? parsedTokens : undefined);
          }}
          placeholder={t('settingsMaxOutputTokensPlaceholder')}
          className={`w-full p-2.5 rounded-lg border text-sm font-mono ${SETTINGS_INPUT_CLASS}`}
        />
      </div>

      <div data-settings-item="models-stop-sequences">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="stop-sequences-input" className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}>
            {t('settingsStopSequences')}
            <Tooltip text={t('settingsStopSequencesTooltip')}>
              <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
            </Tooltip>
          </label>
        </div>
        <input
          id="stop-sequences-input"
          type="text"
          value={localStopSequences}
          onChange={(event) => setLocalStopSequences(event.target.value)}
          onBlur={handleStopSequencesBlur}
          placeholder={t('settingsStopSequencesPlaceholder')}
          className={`w-full p-2.5 rounded-lg border text-sm font-mono ${SETTINGS_INPUT_CLASS}`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 pt-1 border-t border-[var(--theme-border-secondary)]/40">
        <div
          data-settings-item="models-presence-penalty"
          className={`space-y-2 ${!isThirdPartyMode ? 'opacity-60' : ''}`}
        >
          <div className="flex items-center justify-between">
            <label
              htmlFor="presence-penalty-slider"
              className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}
            >
              <span>{t('settingsPresencePenalty')}</span>
              {!isThirdPartyMode && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--theme-bg-secondary)] text-[var(--theme-text-secondary)] font-normal">
                  {t('settingsThirdPartyOnly') || '第三方专享'}
                </span>
              )}
              <Tooltip text={t('settingsPresencePenaltyTooltip')}>
                <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
              </Tooltip>
            </label>
            <span className={SETTINGS_VALUE_BADGE_CLASS}>
              {!isThirdPartyMode ? '-' : presencePenalty !== undefined ? Number(presencePenalty).toFixed(2) : '0.00'}
            </span>
          </div>
          <Slider
            id="presence-penalty-slider"
            min={-2}
            max={2}
            step={0.1}
            disabled={!isThirdPartyMode}
            value={presencePenalty ?? 0}
            onChange={(val) => {
              onUpdateSetting('presencePenalty', val === 0 ? undefined : val);
            }}
            ariaLabel={t('settingsPresencePenalty')}
          />
        </div>

        <div
          data-settings-item="models-frequency-penalty"
          className={`space-y-2 ${!isThirdPartyMode ? 'opacity-60' : ''}`}
        >
          <div className="flex items-center justify-between">
            <label
              htmlFor="frequency-penalty-slider"
              className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}
            >
              <span>{t('settingsFrequencyPenalty')}</span>
              {!isThirdPartyMode && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--theme-bg-secondary)] text-[var(--theme-text-secondary)] font-normal">
                  {t('settingsThirdPartyOnly') || '第三方专享'}
                </span>
              )}
              <Tooltip text={t('settingsFrequencyPenaltyTooltip')}>
                <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
              </Tooltip>
            </label>
            <span className={SETTINGS_VALUE_BADGE_CLASS}>
              {!isThirdPartyMode ? '-' : frequencyPenalty !== undefined ? Number(frequencyPenalty).toFixed(2) : '0.00'}
            </span>
          </div>
          <Slider
            id="frequency-penalty-slider"
            min={-2}
            max={2}
            step={0.1}
            disabled={!isThirdPartyMode}
            value={frequencyPenalty ?? 0}
            onChange={(val) => {
              onUpdateSetting('frequencyPenalty', val === 0 ? undefined : val);
            }}
            ariaLabel={t('settingsFrequencyPenalty')}
          />
        </div>
      </div>

      <div data-settings-item="models-seed" className="pt-1 border-t border-[var(--theme-border-secondary)]/40">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="seed-input" className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}>
            {t('settingsSeed')}
            <Tooltip text={t('settingsSeedTooltip')}>
              <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
            </Tooltip>
          </label>
          <span className={SETTINGS_VALUE_BADGE_CLASS}>{seed !== undefined ? seed : t('settingsDefaultUnset')}</span>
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
          className={`w-full p-2.5 rounded-lg border text-sm font-mono ${SETTINGS_INPUT_CLASS}`}
        />
      </div>

      {showMediaResolution && (
        <div
          data-settings-item="models-media-resolution"
          className="pt-1 border-t border-[var(--theme-border-secondary)]/40"
        >
          <Select
            id="media-resolution-select"
            label=""
            layout="horizontal"
            labelContent={
              <span className="flex items-center text-sm font-medium text-[var(--theme-text-primary)]">
                <ImageIcon size={14} className="mr-2 text-[var(--theme-text-primary)]" />
                {t('settingsMediaResolution')}
                <Tooltip
                  text={isNativeAudio ? t('settingsMediaResolutionLiveTooltip') : t('settingsMediaResolutionTooltip')}
                >
                  <Info size={14} className="ml-2 text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
                </Tooltip>
              </span>
            }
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

      {showRawMode && (
        <div className="pt-1 border-t border-[var(--theme-border-secondary)]/40 space-y-1">
          <div data-settings-item="models-raw-mode">
            <ToggleItem
              label={t('settingsRawModeLabel')}
              checked={isRawModeEnabled}
              onChange={(value) => onUpdateSetting('isRawModeEnabled', value)}
              tooltip={t('settingsRawModeTooltip')}
            />
          </div>
        </div>
      )}

      {showThinkingContext && (
        <div className="pt-1 border-t border-[var(--theme-border-secondary)]/40 space-y-1">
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
        </div>
      )}
    </div>
  );
};
