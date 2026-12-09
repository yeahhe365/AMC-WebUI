import React from 'react';
import { Info, Type } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import { Tooltip } from '@/components/shared/Tooltip';
import { Slider } from '@/components/shared/Slider';
import {
  LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MAX,
  LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MIN,
  clampLiveArtifactsCustomFontSize,
} from '@/utils/live-ui/liveUiFontSize';
import { SETTINGS_SECTION_LABEL_CLASS, SETTINGS_VALUE_BADGE_CLASS } from '@/constants/designTokens';

const LIVE_UI_FONT_SIZE_MIDPOINT = (LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MIN + LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MAX) / 2;

export interface LiveUiFontSizeControlProps {
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const LiveUiFontSizeControl: React.FC<LiveUiFontSizeControlProps> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const customFontSize = clampLiveArtifactsCustomFontSize(settings.liveArtifactsCustomFontSize ?? 16);

  return (
    <div className="space-y-2.5 pt-3" data-settings-item="interface-live-artifacts-font">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <label
            htmlFor="live-artifacts-custom-font-size"
            className={`flex items-center gap-2 ${SETTINGS_SECTION_LABEL_CLASS}`}
          >
            <Type size={14} strokeWidth={1.5} />
            {t('settingsLiveArtifactsFontSize')}
          </label>
          <Tooltip text={t('settingsLiveArtifactsFontSizeTooltip')}>
            <Info size={14} className="text-[var(--theme-text-secondary)] cursor-help" strokeWidth={1.5} />
          </Tooltip>
        </div>
        <span className={SETTINGS_VALUE_BADGE_CLASS}>{customFontSize}px</span>
      </div>
      <Slider
        id="live-artifacts-custom-font-size"
        min={LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MIN}
        max={LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MAX}
        step={1}
        value={customFontSize}
        onChange={(val) => onUpdate('liveArtifactsCustomFontSize', clampLiveArtifactsCustomFontSize(Math.round(val)))}
        ariaLabel={t('settingsLiveArtifactsFontSize')}
      />
      <div className="grid grid-cols-3 px-1 font-mono text-xs text-[var(--theme-text-secondary)]">
        <span>{LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MIN}px</span>
        <span className="text-center">{LIVE_UI_FONT_SIZE_MIDPOINT}px</span>
        <span className="text-right">{LIVE_ARTIFACTS_CUSTOM_FONT_SIZE_MAX}px</span>
      </div>
    </div>
  );
};
