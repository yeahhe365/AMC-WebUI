import React from 'react';
import { AudioLines, Languages, Wand2 } from 'lucide-react';
import { type AppSettings, type ModelOption } from '@/types';
import type { SettingsTab } from '@/constants/settingsTabs';
import { SETTINGS_SECTION_LABEL_CLASS } from '@/constants/designTokens';
import { TRANSLATION_TARGET_LANGUAGE_OPTIONS } from '@/constants/translationOptions';
import { SettingsRow } from '@/components/settings/SettingsRow';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { LiveUiSection } from './LiveUiSection';
import { GenerationSection } from './GenerationSection';
import { LanguageVoiceSection } from './LanguageVoiceSection';
import { SelectionAskModelSection } from './SelectionAskModelSection';
import type { SettingsUpdateHandler } from '@/components/settings/settingsTypes';
import { useI18n } from '@/contexts/I18nContext';

interface ModelsSectionProps {
  modelId: string;
  availableModels: ModelOption[];
  isThirdPartyMode?: boolean;
  currentSettings: AppSettings;
  onUpdateSettings: (settings: Partial<AppSettings>) => void;
  page?: SettingsTab;
  onNavigate?: (tab: SettingsTab) => void;
}

export const ModelsSection: React.FC<ModelsSectionProps> = ({
  modelId,
  availableModels,
  isThirdPartyMode = false,
  currentSettings,
  onUpdateSettings,
  page = 'models',
  onNavigate = useSettingsUiStore.getState().setActiveTab,
}) => {
  const { t } = useI18n();
  const updateSetting: SettingsUpdateHandler = (key, value) => {
    onUpdateSettings({ [key]: value } as Partial<AppSettings>);
  };

  if (!isThirdPartyMode && page === 'liveUi') {
    return <LiveUiSection currentSettings={currentSettings} onUpdateSettings={onUpdateSettings} />;
  }

  if (!isThirdPartyMode && (page === 'voice' || page === 'translation')) {
    return (
      <LanguageVoiceSection
        page={page}
        availableModels={availableModels.filter((model) => model.apiMode !== 'third-party')}
        currentSettings={currentSettings}
        onUpdateSetting={updateSetting}
      />
    );
  }

  const targetLanguage = TRANSLATION_TARGET_LANGUAGE_OPTIONS.find(
    ({ value }) => value === currentSettings.translationTargetLanguage,
  );

  return (
    <div className="space-y-4">
      <section className="space-y-1.5">
        <h3 className={SETTINGS_SECTION_LABEL_CLASS}>{t('settingsScopeDefaults')}</h3>
        <GenerationSection
          isThirdPartyMode={isThirdPartyMode}
          modelId={modelId}
          currentSettings={currentSettings}
          onUpdateSetting={updateSetting}
        />
      </section>

      {!isThirdPartyMode && (
        <div className="divide-y divide-[var(--theme-border-secondary)]/60">
          <SelectionAskModelSection
            settings={currentSettings}
            onUpdate={onUpdateSettings}
            availableModels={availableModels}
          />
          <SettingsRow
            icon={AudioLines}
            label={t('settingsVoiceSectionTitle')}
            value={currentSettings.ttsVoice}
            data-settings-page="voice"
            onClick={() => onNavigate('voice')}
          />
          <SettingsRow
            icon={Languages}
            label={t('settingsTranslationSectionTitle')}
            value={targetLanguage && t(targetLanguage.labelKey)}
            data-settings-page="translation"
            onClick={() => onNavigate('translation')}
          />
          <SettingsRow
            icon={Wand2}
            label={t('settingsLiveArtifactsSectionTitle')}
            data-settings-page="liveUi"
            onClick={() => onNavigate('liveUi')}
          />
        </div>
      )}
    </div>
  );
};
