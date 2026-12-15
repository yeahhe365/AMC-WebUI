import React, { useId } from 'react';
import { Check, Languages } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { AppSettings } from '@/types';
import { AVAILABLE_THEMES } from '@/constants/themeRegistry';
import { THEME_IDS, THEME_LABEL_KEYS, type ConcreteThemeId } from '@/utils/theme/themeMode';
import { SUPPORTED_LANGUAGES, LANGUAGE_META } from '@/i18n/languageRegistry';
import { Select } from '@/components/shared/Select';

function ThemeSample({ id, split = false }: { id: ConcreteThemeId; split?: boolean }) {
  const colors = AVAILABLE_THEMES.find((theme) => theme.id === id)!.colors;
  return (
    <span
      className="absolute inset-0 flex"
      style={{
        background: colors.bgPrimary,
        clipPath: split ? 'polygon(65% 0, 100% 0, 100% 100%, 35% 100%)' : undefined,
      }}
    >
      <span className="flex w-1/4 flex-col gap-1 px-[4%] pt-[10%]" style={{ background: colors.bgSecondary }}>
        <span className="h-1 rounded-full" style={{ background: colors.bgAccent }} />
        <span className="h-0.5 rounded-full opacity-40" style={{ background: colors.textSecondary }} />
        <span className="h-0.5 w-2/3 rounded-full opacity-40" style={{ background: colors.textSecondary }} />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1 px-[9%]" style={{ color: colors.textSecondary }}>
        <span
          className="h-2 w-2/3 self-end rounded-full @sm/appearance:h-3"
          style={{ background: colors.bgUserMessage }}
        />
        <span className="h-0.5 w-5/6 rounded-full bg-current opacity-70" />
        <span className="h-0.5 w-1/2 rounded-full bg-current opacity-40" />
      </span>
    </span>
  );
}

export const ThemeLanguageSelector: React.FC<{
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}> = ({ settings, onUpdate }) => {
  const { t } = useI18n();
  const groupName = useId();

  return (
    <div className="space-y-4">
      <fieldset className="min-w-0" data-settings-item="interface-theme">
        <legend className="mb-3 text-sm font-semibold text-[var(--theme-text-primary)]">{t('settingsTheme')}</legend>
        <div className="grid grid-cols-5 gap-1.5 @sm/appearance:gap-3">
          {THEME_IDS.map((id) => {
            const selected = id === settings.themeId;
            return (
              <label
                key={id}
                className="group relative flex min-w-0 cursor-pointer flex-col gap-2 rounded-lg text-center text-xs has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-[var(--theme-border-focus)]"
              >
                <span
                  aria-hidden="true"
                  className={`relative h-11 overflow-hidden rounded-lg ring-1 transition-shadow @sm/appearance:h-16 @2xl/appearance:h-20 ${
                    selected
                      ? 'ring-2 ring-[var(--theme-border-focus)]'
                      : 'ring-[var(--theme-border-secondary)]/65 group-hover:ring-[var(--theme-border-focus)]'
                  }`}
                >
                  <ThemeSample id={id === 'system' ? 'pearl' : id} />
                  {id === 'system' && <ThemeSample id="onyx" split />}
                  {selected && (
                    <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded-full bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)] @sm/appearance:right-2 @sm/appearance:bottom-2 @sm/appearance:size-5">
                      <Check size={12} strokeWidth={2.5} />
                    </span>
                  )}
                </span>
                <span
                  className={`wrap-anywhere ${selected ? 'font-semibold text-[var(--theme-text-primary)]' : 'text-[var(--theme-text-secondary)]'}`}
                >
                  {t(THEME_LABEL_KEYS[id])}
                </span>
                <input
                  type="radio"
                  name={groupName}
                  value={id}
                  checked={selected}
                  onChange={() => onUpdate('themeId', id)}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
              </label>
            );
          })}
        </div>
      </fieldset>
      <div data-settings-item="interface-language">
        <Select
          id="interface-language-select"
          label={t('settingsLanguage')}
          layout="horizontal"
          labelContent={
            <span className="flex items-center gap-2">
              <Languages size={16} aria-hidden="true" />
              {t('settingsLanguage')}
            </span>
          }
          wrapperClassName="min-w-0 max-w-60 flex-1"
          triggerClassName="pointer-coarse:min-h-11"
          dropdownClassName="min-w-[min(16rem,calc(100vw-1rem))]"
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
