import React from 'react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { SettingsDisclosure } from '@/components/settings/SettingsDisclosure';
import { type AppSettings, type AutoTitleLength } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { Select } from '@/components/shared/Select';
import { ToggleItem } from '@/components/shared/ToggleItem';

interface AutoTitleCardProps {
  currentSettings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const AutoTitleCard: React.FC<AutoTitleCardProps> = ({ currentSettings, onUpdateSetting }) => {
  const { t } = useI18n();

  return (
    <SettingsDisclosure
      itemId="models-auto-title"
      label={t('settingsAutoTitleCardTitle')}
      value={t(currentSettings.isAutoTitleEnabled ? 'enabled' : 'disabled')}
    >
      <ToggleItem
        label={t('isAutoTitleEnabled')}
        checked={currentSettings.isAutoTitleEnabled}
        onChange={(enabled) => onUpdateSetting('isAutoTitleEnabled', enabled)}
        tooltip={t('isAutoTitleEnabledTooltip')}
      />
      {currentSettings.isAutoTitleEnabled && (
        <div className="@container/title pb-4">
          <div data-settings-item="models-auto-title-emoji">
            <ToggleItem
              label={t('settingsAutoTitleIncludeEmojiLabel')}
              checked={currentSettings.autoTitleIncludeEmoji ?? true}
              onChange={(enabled) => onUpdateSetting('autoTitleIncludeEmoji', enabled)}
              tooltip={t('settingsAutoTitleIncludeEmojiTooltip')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 @min-[36rem]/title:grid-cols-[2fr_3fr]">
            <Select
              id="auto-title-length-select"
              settingsItemId="models-auto-title-length"
              label={t('settingsAutoTitleLengthLabel')}
              value={currentSettings.autoTitleLength ?? 'standard'}
              onChange={(event) => onUpdateSetting('autoTitleLength', event.target.value as AutoTitleLength)}
            >
              <option value="concise">{t('settingsAutoTitleLengthConcise')}</option>
              <option value="standard">{t('settingsAutoTitleLengthStandard')}</option>
              <option value="detailed">{t('settingsAutoTitleLengthDetailed')}</option>
            </Select>

            <div data-settings-item="models-auto-title-custom-prompt">
              <label
                htmlFor="auto-title-custom-prompt"
                className="mb-1.5 block text-xs font-medium text-[var(--theme-text-secondary)]"
              >
                {t('settingsAutoTitleCustomPromptLabel')}
              </label>
              <textarea
                id="auto-title-custom-prompt"
                rows={2}
                value={currentSettings.autoTitleCustomPrompt ?? ''}
                onChange={(event) => onUpdateSetting('autoTitleCustomPrompt', event.target.value)}
                placeholder={t('settingsAutoTitleCustomPromptPlaceholder')}
                className={`custom-scrollbar block max-h-32 w-full resize-y rounded-lg border p-2.5 text-sm [field-sizing:content] focus:ring-2 ${SETTINGS_INPUT_CLASS}`}
              />
            </div>
          </div>
        </div>
      )}
    </SettingsDisclosure>
  );
};
