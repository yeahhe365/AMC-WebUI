import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { type AppSettings } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { AppearanceLivePreview } from './appearance/AppearanceLivePreview';
import { ThemeLanguageSelector } from './appearance/ThemeLanguageSelector';
import { FontFamilyControl } from './appearance/FontFamilyControl';
import { FontSizeControl } from './appearance/FontSizeControl';
import { LiveUiFontSizeControl } from './appearance/LiveUiFontSizeControl';
import { InterfaceToggles } from './appearance/InterfaceToggles';

interface AppearanceSectionProps {
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const AppearanceSection: React.FC<AppearanceSectionProps> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const previewId = useId();
  const [isPreviewExpanded, setIsPreviewExpanded] = useState(false);

  return (
    <div className="@container/appearance space-y-4">
      <ThemeLanguageSelector settings={settings} onUpdate={onUpdate} />

      <div className="space-y-3 border-t border-[var(--theme-border-secondary)]/60 pt-4">
        <div className="grid gap-1 @min-[34rem]/appearance:gap-6 @min-[34rem]/appearance:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="min-w-0">
            <FontFamilyControl settings={settings} onUpdate={onUpdate} />
            <FontSizeControl settings={settings} onUpdate={onUpdate} />
          </div>

          <div
            data-settings-item="interface-live-preview"
            className="flex min-w-0 flex-col justify-between rounded-xl bg-[var(--theme-bg-secondary)] px-4 pt-3 pb-1 @min-[34rem]/appearance:p-4"
          >
            <div className="min-w-0 space-y-2">
              <h3 className="sr-only @min-[34rem]/appearance:not-sr-only text-xs font-medium text-[var(--theme-text-secondary)]">
                {t('settingsLivePreviewTitle')}
              </h3>
              <p
                className="leading-relaxed text-[var(--theme-text-primary)] wrap-anywhere"
                style={{
                  fontFamily: settings.readingFontFamily === 'serif' ? 'var(--app-font-serif)' : 'var(--app-font-sans)',
                  fontSize: settings.baseFontSize || 16,
                }}
              >
                {t('settingsReadingPreviewSample')}
              </p>
            </div>
            <button
              type="button"
              aria-expanded={isPreviewExpanded}
              aria-controls={previewId}
              onClick={() => setIsPreviewExpanded(!isPreviewExpanded)}
              className="flex min-h-8 items-center gap-1.5 self-start rounded-md text-left text-xs font-medium text-[var(--theme-text-link)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] [@media(pointer:coarse)]:min-h-11"
            >
              <ChevronDown size={15} aria-hidden="true" className={isPreviewExpanded ? 'rotate-180' : undefined} />
              {t('settingsFullAppearancePreview')}
            </button>
          </div>
        </div>
        <div id={previewId} hidden={!isPreviewExpanded}>
          {isPreviewExpanded && <AppearanceLivePreview settings={settings} />}
        </div>
      </div>
      <div className="divide-y divide-[var(--theme-border-secondary)]/60 border-t border-[var(--theme-border-secondary)]/60">
        <LiveUiFontSizeControl settings={settings} onUpdate={onUpdate} />
        <InterfaceToggles settings={settings} onUpdate={onUpdate} section="appearance" />
      </div>
    </div>
  );
};
