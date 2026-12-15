import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { Slider } from '@/components/shared/Slider';
import {
  LIVE_UI_CUSTOM_FONT_SIZE_MAX,
  LIVE_UI_CUSTOM_FONT_SIZE_MIN,
  clampLiveUiCustomFontSize,
  followsReadingSize,
  resolveLiveUiFontSize,
} from '@/utils/live-ui/liveUiFontSize';
import { SettingsDisclosure } from '@/components/settings/SettingsDisclosure';

const LIVE_UI_FONT_SIZE_MIDPOINT = (LIVE_UI_CUSTOM_FONT_SIZE_MIN + LIVE_UI_CUSTOM_FONT_SIZE_MAX) / 2;

export interface LiveUiFontSizeControlProps {
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const LiveUiFontSizeControl: React.FC<LiveUiFontSizeControlProps> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const follow = followsReadingSize(settings);
  const fontSize = resolveLiveUiFontSize(settings);

  return (
    <SettingsDisclosure
      itemId="interface-live-artifacts-font"
      label={t('settingsLiveArtifactsFontSize')}
      value={follow ? t('settingsFollowReadingSize') : `${fontSize} px`}
    >
      <ToggleItem
        label={t('settingsFollowReadingSize')}
        checked={follow}
        tooltip={t('settingsLiveArtifactsFontSizeTooltip')}
        onChange={(enabled) => onUpdate('liveArtifactsFollowReadingSize', enabled)}
      />
      {!follow && (
        <div className="space-y-2.5 py-3">
          <Slider
            id="live-artifacts-custom-font-size"
            min={LIVE_UI_CUSTOM_FONT_SIZE_MIN}
            max={LIVE_UI_CUSTOM_FONT_SIZE_MAX}
            step={1}
            value={fontSize}
            onChange={(val) => onUpdate('liveArtifactsCustomFontSize', clampLiveUiCustomFontSize(Math.round(val)))}
            ariaLabel={t('settingsLiveArtifactsFontSize')}
          />
          <div className="grid grid-cols-3 px-1 font-mono text-xs text-[var(--theme-text-secondary)]">
            <span>{LIVE_UI_CUSTOM_FONT_SIZE_MIN}px</span>
            <span className="text-center">{LIVE_UI_FONT_SIZE_MIDPOINT}px</span>
            <span className="text-right">{LIVE_UI_CUSTOM_FONT_SIZE_MAX}px</span>
          </div>
        </div>
      )}
    </SettingsDisclosure>
  );
};
