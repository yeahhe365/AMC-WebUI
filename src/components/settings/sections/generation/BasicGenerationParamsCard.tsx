import React from 'react';
import {
  SETTINGS_SEGMENTED_ACTIVE_CLASS,
  SETTINGS_SEGMENTED_IDLE_CLASS,
  SETTINGS_VALUE_BADGE_CLASS,
} from '@/constants/designTokens';
import { useI18n } from '@/contexts/I18nContext';
import { InfoTooltip } from '@/components/shared/Tooltip';
import { Slider } from '@/components/shared/Slider';
import type { AppSettings } from '@/types';

const TEMPERATURE_PRESETS = [
  { label: 'settingsTemperatureStrict', value: 0 },
  { label: 'settingsTemperatureBalanced', value: 1 },
  { label: 'settingsTemperatureCreative', value: 2 },
];

interface BasicGenerationParamsCardProps {
  temperature: number;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const BasicGenerationParamsCard: React.FC<BasicGenerationParamsCardProps> = ({
  temperature,
  onUpdateSetting,
}) => {
  const { t } = useI18n();

  return (
    <div className="space-y-3 py-3" data-settings-item="models-temperature">
      <div className="flex items-center justify-between">
        <div className="flex items-center text-sm font-medium text-[var(--theme-text-primary)]">
          <label htmlFor="temperature-slider">{t('settingsTemperature')}</label>
          <InfoTooltip label={t('settingsTemperature')} text={t('chatBehaviorTempTooltip')} />
        </div>
        <span className={SETTINGS_VALUE_BADGE_CLASS}>{Number(temperature).toFixed(2)}</span>
      </div>
      <Slider
        id="temperature-slider"
        min={0}
        max={2}
        step={0.05}
        value={temperature}
        onChange={(val) => onUpdateSetting('temperature', val)}
        ariaLabel={t('settingsTemperature')}
      />
      <div
        className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--theme-bg-tertiary)] p-1"
        role="group"
        aria-label={t('settingsTemperature')}
      >
        {TEMPERATURE_PRESETS.map(({ label, value }) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === temperature}
            onClick={() => onUpdateSetting('temperature', value)}
            className={`${value === temperature ? SETTINGS_SEGMENTED_ACTIVE_CLASS : SETTINGS_SEGMENTED_IDLE_CLASS} min-h-8 min-w-0 px-1! wrap-anywhere [@media(pointer:coarse)]:min-h-11`}
          >
            {t(label)}
            <span className="sr-only"> ({value.toFixed(1)})</span>
          </button>
        ))}
      </div>
    </div>
  );
};
