import React from 'react';
import type { AppSettings } from '@/types';
import { SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Toggle } from '@/components/shared/Toggle';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { getGenerationSettingsVisibility } from '@/utils/model/generationSettingsVisibility';
import { useGenerationSectionLogic } from './generation/useGenerationSectionLogic';
import { TranscribeInfoCard } from './generation/TranscribeInfoCard';
import { isLiveTranscribeModel } from '@/utils/model/modelCapabilities';
import { SystemPromptCard } from './generation/SystemPromptCard';
import { BasicGenerationParamsCard } from './generation/BasicGenerationParamsCard';
import { AdvancedGenerationParamsCard } from './generation/AdvancedGenerationParamsCard';
import { AutoTitleCard } from './generation/AutoTitleCard';

interface GenerationSectionProps {
  isThirdPartyMode?: boolean;
  modelId: string;
  currentSettings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const GenerationSection: React.FC<GenerationSectionProps> = ({
  isThirdPartyMode = false,
  modelId,
  currentSettings,
  onUpdateSetting,
}) => {
  const { t } = useI18n();
  const setAdvancedMode = useSettingsUiStore((state) => state.setIsAdvancedModeEnabled);
  const {
    systemInstruction,
    temperature,
    topP,
    mediaResolution,
    maxOutputTokens,
    stopSequences,
    presencePenalty,
    frequencyPenalty,
    seed,
  } = currentSettings;

  const topK = currentSettings.topK ?? 64;
  const isRawModeEnabled = currentSettings.isRawModeEnabled ?? false;
  const hideThinkingInContext = currentSettings.hideThinkingInContext ?? false;
  const alwaysKeepThinkingInContext = currentSettings.alwaysKeepThinkingInContext ?? false;
  const visibility = getGenerationSettingsVisibility(modelId, isThirdPartyMode, mediaResolution);

  const {
    isAdvancedModeEnabled,
    isSystemPromptExpanded,
    localPrompt,
    setLocalPrompt,
    localStopSequences,
    setLocalStopSequences,
    skipNextPromptBlurCommitRef,
    commitPromptIfNeeded,
    handleOpenExpand,
    handleCloseExpand,
    handleSaveExpanded,
    handleClearPrompt,
    handleStopSequencesBlur,
    isSystemPromptSet,
  } = useGenerationSectionLogic({
    systemInstruction,
    stopSequences,
    onUpdateSetting,
  });

  if (!visibility.showGeneration) {
    return <TranscribeInfoCard isLive={isLiveTranscribeModel(modelId)} />;
  }

  return (
    <div className="space-y-5">
      <SystemPromptCard
        localPrompt={localPrompt}
        setLocalPrompt={setLocalPrompt}
        isSystemPromptSet={isSystemPromptSet}
        isSystemPromptExpanded={isSystemPromptExpanded}
        skipNextPromptBlurCommitRef={skipNextPromptBlurCommitRef}
        commitPromptIfNeeded={commitPromptIfNeeded}
        handleOpenExpand={handleOpenExpand}
        handleCloseExpand={handleCloseExpand}
        handleSaveExpanded={handleSaveExpanded}
        handleClearPrompt={handleClearPrompt}
      />

      <BasicGenerationParamsCard temperature={temperature} onUpdateSetting={onUpdateSetting} />

      <div
        className={`${SETTINGS_SECTION_CARD_CLASS} flex items-start justify-between gap-4`}
        data-settings-item="models-advanced-mode"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <SlidersHorizontal
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--theme-text-secondary)]"
          />
          <div className="space-y-1">
            <label
              htmlFor="advanced-generation-toggle"
              className="text-sm font-medium text-[var(--theme-text-primary)]"
            >
              {t('settingsAdvancedMode')}
            </label>
            <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
              {t('settingsAdvancedGenerationHint')}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <Toggle
            id="advanced-generation-toggle"
            checked={isAdvancedModeEnabled}
            onChange={setAdvancedMode}
            ariaLabel={t('settingsAdvancedMode')}
          />
        </div>
      </div>

      {isAdvancedModeEnabled && (
        <AdvancedGenerationParamsCard
          isThirdPartyMode={isThirdPartyMode}
          topP={topP}
          topK={topK}
          maxOutputTokens={maxOutputTokens}
          localStopSequences={localStopSequences}
          setLocalStopSequences={setLocalStopSequences}
          handleStopSequencesBlur={handleStopSequencesBlur}
          presencePenalty={presencePenalty}
          frequencyPenalty={frequencyPenalty}
          seed={seed}
          mediaResolution={mediaResolution}
          isRawModeEnabled={isRawModeEnabled}
          hideThinkingInContext={hideThinkingInContext}
          alwaysKeepThinkingInContext={alwaysKeepThinkingInContext}
          visibility={visibility}
          onUpdateSetting={onUpdateSetting}
        />
      )}

      <AutoTitleCard currentSettings={currentSettings} onUpdateSetting={onUpdateSetting} />
    </div>
  );
};
