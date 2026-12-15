import { Check, ChevronRight, Languages, Sun, Type } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { APP_LANGUAGE_IDS, LANGUAGE_META } from '@/i18n/languageRegistry';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shared/Popover';
import { SETTINGS_TABS, SETTINGS_TAB_LABEL_KEYS, type SettingsTab } from '@/constants/settingsTabs';
import { type AppSettings, type ModelOption } from '@/types';
import { THEME_IDS, THEME_LABEL_KEYS } from '@/utils/theme/themeMode';
import { ModelSelector } from './controls/ModelSelector';
import { FontSizeControl } from './sections/appearance/FontSizeControl';
import { SettingsRow } from './SettingsRow';
import type { SettingsUpdateHandler } from './settingsTypes';
import { SETTINGS_CATEGORY_ICONS } from './settingsCategoryIcons';

interface GeneralSectionProps {
  settings: AppSettings;
  models: ModelOption[];
  modelId: string;
  providerId: string;
  onSelectModel: (modelId: string, providerId: string) => void;
  onUpdate: SettingsUpdateHandler;
  onNavigate: (tab: SettingsTab) => void;
}

const listClass =
  'divide-y divide-[var(--theme-border-secondary)]/50 rounded-2xl bg-[var(--theme-bg-primary)] px-4 md:px-0';
const headingClass = 'mb-2 px-1 text-sm font-medium text-[var(--theme-text-secondary)]';

export function GeneralSection({
  settings,
  models,
  modelId,
  providerId,
  onSelectModel,
  onUpdate,
  onNavigate,
}: GeneralSectionProps) {
  const { t } = useI18n();
  const options = {
    themeId: THEME_IDS.map((id) => ({ id, label: t(THEME_LABEL_KEYS[id]) })),
    language: APP_LANGUAGE_IDS.map((id) => ({
      id,
      label: id === 'system' ? t('settingsLanguageSystem') : LANGUAGE_META[id].nativeLabel,
    })),
  };
  const choice = (field: keyof typeof options) => {
    const label = t(field === 'language' ? 'settingsLanguage' : 'settingsTheme');
    const selected = options[field].find((item) => item.id === settings[field]);
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <SettingsRow icon={field === 'language' ? Languages : Sun} label={label} value={selected?.label} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label={label} className="min-w-48">
          <DropdownMenuRadioGroup
            value={selected?.id}
            onValueChange={(value) => onUpdate(field, value as AppSettings[typeof field])}
          >
            {options[field].map((item) => (
              <DropdownMenuRadioItem
                className="flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-lg px-3 text-sm outline-none focus:bg-[var(--theme-bg-tertiary)] pointer-coarse:min-h-11"
                key={item.id}
                value={item.id}
              >
                {item.label}
                <DropdownMenuItemIndicator>
                  <Check size={16} aria-hidden className="text-[var(--theme-text-link)]" />
                </DropdownMenuItemIndicator>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  return (
    <>
      <h3 className={`${headingClass} md:hidden`}>{t('settingsCommon')}</h3>
      <div className={listClass}>
        <ModelSelector
          availableModels={models}
          selectedModelId={modelId}
          selectedProviderId={providerId}
          onSelectModel={onSelectModel}
        />
        {choice('themeId')}
        <Popover>
          <PopoverTrigger asChild>
            <SettingsRow icon={Type} label={t('settingsFontSize')} value={`${settings.baseFontSize} px`} />
          </PopoverTrigger>
          <PopoverContent align="end" aria-label={t('settingsFontSize')} className="w-80 max-w-[calc(100vw-2rem)]">
            <FontSizeControl settings={settings} onUpdate={onUpdate} />
          </PopoverContent>
        </Popover>
        {choice('language')}
      </div>
      <nav aria-label={t('settingsAll')} className="mt-5 md:hidden">
        <h3 className={headingClass}>{t('settingsAll')}</h3>
        <div className={listClass}>
          {SETTINGS_TABS.filter((tab) => tab !== 'general' && tab !== 'about').map((tab) => (
            <SettingsRow
              key={tab}
              data-settings-page={tab}
              icon={SETTINGS_CATEGORY_ICONS[tab]}
              label={t(SETTINGS_TAB_LABEL_KEYS[tab])}
              onClick={() => onNavigate(tab)}
            />
          ))}
        </div>
        <button
          type="button"
          data-settings-page="about"
          onClick={() => onNavigate('about')}
          className="mx-auto mt-2 flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-link)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        >
          {t('settingsAboutApp')}
          <ChevronRight size={14} aria-hidden />
        </button>
      </nav>
    </>
  );
}
