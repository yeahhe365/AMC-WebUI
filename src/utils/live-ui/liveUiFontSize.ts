import type { AppSettings } from '@/types';

export const LIVE_UI_CUSTOM_FONT_SIZE_MIN = 10;
export const LIVE_UI_CUSTOM_FONT_SIZE_MAX = 32;
export const LIVE_UI_DEFAULT_FONT_SIZE = 16;

type LiveUiFontSettings = Pick<AppSettings, 'liveArtifactsCustomFontSize' | 'liveArtifactsFollowReadingSize'>;

// Older backups stored 16 even when the user had never changed this setting.
export const followsReadingSize = (settings: LiveUiFontSettings): boolean =>
  settings.liveArtifactsFollowReadingSize ??
  (settings.liveArtifactsCustomFontSize == null || settings.liveArtifactsCustomFontSize === LIVE_UI_DEFAULT_FONT_SIZE);

export const clampLiveUiCustomFontSize = (value: number): number => {
  if (!Number.isFinite(value)) {
    return LIVE_UI_DEFAULT_FONT_SIZE;
  }

  return Math.min(LIVE_UI_CUSTOM_FONT_SIZE_MAX, Math.max(LIVE_UI_CUSTOM_FONT_SIZE_MIN, Math.round(value)));
};

export const resolveLiveUiFontSize = (settings: LiveUiFontSettings & Pick<AppSettings, 'baseFontSize'>): number => {
  const size = followsReadingSize(settings) ? settings.baseFontSize : settings.liveArtifactsCustomFontSize;
  return clampLiveUiCustomFontSize(size ?? LIVE_UI_DEFAULT_FONT_SIZE);
};
