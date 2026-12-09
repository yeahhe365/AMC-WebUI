import React, { useMemo } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Languages } from 'lucide-react';
import {
  DEFAULT_THOUGHT_TRANSLATION_TARGET_LANGUAGE,
  TRANSLATION_TARGET_LANGUAGE_OPTIONS,
} from '@/constants/translationOptions';
import { SETTINGS_SECTION_CARD_CLASS, SETTINGS_SECTION_LABEL_CLASS } from '@/constants/designTokens';
import { type AppSettings, type ModelOption, type TranslationTargetLanguage } from '@/types';
import { Select } from '@/components/shared/Select';
import { VoiceControl } from '@/components/settings/controls/VoiceControl';
import type { SettingsUpdateHandler } from '@/components/settings/settingsTypes';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { getGeminiTranslationModels, resolveGeminiTranslationModelId } from '@/utils/model/modelTranslation';

interface LanguageVoiceSectionProps {
  availableModels: ModelOption[];
  currentSettings: AppSettings;
  onUpdateSetting: SettingsUpdateHandler;
}

const ensureSelectedModelOption = (models: ModelOption[], selectedModelId: string): ModelOption[] =>
  !selectedModelId || models.some((model) => model.id === selectedModelId)
    ? models
    : [
        ...models,
        {
          id: selectedModelId,
          name: selectedModelId,
        },
      ];

export const LanguageVoiceSection: React.FC<LanguageVoiceSectionProps> = (props) => {
  const { t } = useI18n();
  const { currentSettings, availableModels, onUpdateSetting } = props;
  const customModels = useModelPreferencesStore((state) => state.customModels);
  const inputTranslationModelId = resolveGeminiTranslationModelId(
    currentSettings.inputTranslationModelId,
    customModels,
  );
  const thoughtTranslationTargetLanguage =
    currentSettings.thoughtTranslationTargetLanguage || DEFAULT_THOUGHT_TRANSLATION_TARGET_LANGUAGE;
  const thoughtTranslationModelId = resolveGeminiTranslationModelId(
    currentSettings.thoughtTranslationModelId,
    customModels,
  );

  const eligibleModels = useMemo(() => getGeminiTranslationModels(availableModels), [availableModels]);

  const inputTranslationModelOptions = ensureSelectedModelOption(eligibleModels, inputTranslationModelId);
  const thoughtTranslationModelOptions = ensureSelectedModelOption(eligibleModels, thoughtTranslationModelId);

  return (
    <div className="space-y-5">
      <div className={SETTINGS_SECTION_CARD_CLASS} data-settings-item="models-tts-voice">
        <VoiceControl
          transcriptionModelId={currentSettings.transcriptionModelId}
          setTranscriptionModelId={(value) => onUpdateSetting('transcriptionModelId', value)}
          ttsVoice={currentSettings.ttsVoice}
          setTtsVoice={(value) => onUpdateSetting('ttsVoice', value)}
          titleKey="settingsVoiceSectionTitle"
        />
      </div>

      <div
        data-settings-item="models-translation"
        className={`${SETTINGS_SECTION_CARD_CLASS} @container/translation space-y-4`}
      >
        <h4 className={`${SETTINGS_SECTION_LABEL_CLASS} flex items-center gap-2`}>
          <Languages size={14} strokeWidth={1.5} />
          {t('settingsTranslationSectionTitle')}
        </h4>
        <div className="space-y-4">
          <div className="grid gap-3 @min-[32rem]/translation:grid-cols-2">
            <h5 className={`${SETTINGS_SECTION_LABEL_CLASS} col-span-full`}>
              {t('settingsInputTranslationSectionTitle')}
            </h5>
            <Select
              id="translation-target-language-select"
              settingsItemId="models-translation-input-language"
              label={t('settingsInputTranslationLanguageLabel')}
              value={currentSettings.translationTargetLanguage}
              onChange={(event) =>
                onUpdateSetting('translationTargetLanguage', event.target.value as TranslationTargetLanguage)
              }
            >
              {TRANSLATION_TARGET_LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
            <Select
              id="input-translation-model-select"
              settingsItemId="models-translation-input-model"
              label={t('settingsInputTranslationModelLabel')}
              value={inputTranslationModelId}
              placeholder={t(inputTranslationModelOptions.length ? 'appNoModelSelected' : 'appNoModelsAvailable')}
              disabled={inputTranslationModelOptions.length === 0}
              onChange={(event) => onUpdateSetting('inputTranslationModelId', event.target.value)}
            >
              {inputTranslationModelOptions.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-3 border-t border-[var(--theme-border-secondary)] pt-4 @min-[32rem]/translation:grid-cols-2">
            <h5 className={`${SETTINGS_SECTION_LABEL_CLASS} col-span-full`}>
              {t('settingsThoughtTranslationSectionTitle')}
            </h5>
            <Select
              id="thought-translation-target-language-select"
              settingsItemId="models-translation-thought-language"
              label={t('settingsThoughtTranslationTargetLanguageLabel')}
              value={thoughtTranslationTargetLanguage}
              onChange={(event) =>
                onUpdateSetting('thoughtTranslationTargetLanguage', event.target.value as TranslationTargetLanguage)
              }
            >
              {TRANSLATION_TARGET_LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </Select>
            <Select
              id="thought-translation-model-select"
              settingsItemId="models-translation-thought-model"
              label={t('settingsThoughtTranslationModelLabel')}
              value={thoughtTranslationModelId}
              placeholder={t(thoughtTranslationModelOptions.length ? 'appNoModelSelected' : 'appNoModelsAvailable')}
              disabled={thoughtTranslationModelOptions.length === 0}
              onChange={(event) => onUpdateSetting('thoughtTranslationModelId', event.target.value)}
            >
              {thoughtTranslationModelOptions.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>
    </div>
  );
};
