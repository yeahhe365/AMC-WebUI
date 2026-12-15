import React, { useId } from 'react';
import { Type } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import { InfoTooltip } from '@/components/shared/Tooltip';

export interface FontFamilyControlProps {
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const FontFamilyControl: React.FC<FontFamilyControlProps> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const groupName = useId();
  const currentFont = settings.readingFontFamily ?? 'sans';

  return (
    <div className="space-y-2 pb-3" data-settings-item="interface-reading-font">
      <div className="flex min-w-0 items-center">
        <span className="flex items-center gap-2 text-sm font-medium text-[var(--theme-text-primary)]">
          <Type size={14} strokeWidth={1.5} /> {t('settingsReadingFont')}
        </span>
        <InfoTooltip label={t('settingsReadingFont')} text={t('settingsReadingFontTooltip')} />
      </div>
      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--theme-bg-tertiary)] p-1"
        role="radiogroup"
        aria-label={t('settingsReadingFont')}
      >
        {(['sans', 'serif'] as const).map((font) => {
          const label = t(font === 'sans' ? 'settingsReadingFontSans' : 'settingsReadingFontSerif');
          const selected = currentFont === font;
          return (
            <label
              key={font}
              style={{ fontFamily: font === 'serif' ? 'var(--app-font-serif)' : 'var(--app-font-sans)' }}
              className={`relative flex min-h-9 cursor-pointer flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-lg px-1.5 py-1.5 text-center text-sm font-medium transition-colors wrap-anywhere has-focus-visible:outline-2 has-focus-visible:outline-[var(--theme-border-focus)] [@media(pointer:coarse)]:min-h-11 ${
                selected
                  ? 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] shadow-sm'
                  : 'text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)]'
              }`}
            >
              <input
                type="radio"
                name={groupName}
                value={font}
                checked={selected}
                onChange={() => onUpdate('readingFontFamily', font)}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
              <span
                className={`shrink-0 whitespace-nowrap text-base font-semibold ${font === 'serif' ? 'italic' : ''}`}
                aria-hidden="true"
              >
                Aa
              </span>
              <span>{label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
};
