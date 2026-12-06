import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import { SUPPORTED_LANGUAGES, LANGUAGE_META } from '@/i18n/languageRegistry';
import { Select } from '@/components/shared/Select';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';

export const ThemeLanguageSelector: React.FC<{
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const themeOptions = [
    { id: 'system', labelKey: 'settingsThemeSystem', color: 'linear-gradient(135deg, #0c0c0e 50%, #ffffff 50%)' },
    { id: 'onyx', labelKey: 'settingsThemeDark', color: '#0c0c0e' },
    { id: 'graphite', labelKey: 'settingsThemeGray', color: '#1e1e24' },
    { id: 'pearl', labelKey: 'settingsThemeLight', color: '#ffffff' },
    { id: 'sepia', labelKey: 'settingsThemeSepia', color: '#fbf0d9' },
  ] as const;

  return (
    <div className={`${SETTINGS_SECTION_CARD_CLASS} grid gap-3 @sm/appearance:grid-cols-2 @sm/appearance:gap-4`}>
      <div className="min-w-0" data-settings-item="interface-theme">
        <Select
          id="interface-theme-select"
          label={t('settingsTheme')}
          value={settings.themeId}
          onChange={(event) => onUpdate('themeId', event.target.value as AppSettings['themeId'])}
        >
          {themeOptions.map((option) => (
            <option key={option.id} value={option.id}>
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 rounded-full border border-[var(--theme-border-secondary)]"
                  style={{ background: option.color }}
                />
                <span className="truncate">{t(option.labelKey)}</span>
              </span>
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-0" data-settings-item="interface-language">
        <Select
          id="interface-language-select"
          label={t('settingsLanguage')}
          value={settings.language}
          onChange={(event) => onUpdate('language', event.target.value as AppSettings['language'])}
        >
          <option value="system">{t('settingsLanguageSystem')}</option>
          {SUPPORTED_LANGUAGES.map((id) => (
            <option key={id} value={id}>
              {LANGUAGE_META[id].nativeLabel}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
};
