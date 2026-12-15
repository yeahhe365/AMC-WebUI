import React from 'react';
import type { AppSettings } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { Toggle } from '@/components/shared/Toggle';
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
    <div className="divide-y divide-[var(--theme-border-secondary)]/60">
      <SystemPromptCard
        localPrompt={localPrompt}
        setLocalPrompt={setLocalPrompt}
        isSystemPromptSet={isSystemPromptSet}
        isSystemPromptExpanded={isSystemPromptExpanded}
        commitPromptIfNeeded={commitPromptIfNeeded}
        handleOpenExpand={handleOpenExpand}
        handleCloseExpand={handleCloseExpand}
        handleSaveExpanded={handleSaveExpanded}
        handleClearPrompt={handleClearPrompt}
      />

      <section className="@container/generation" aria-label={t('settingsModelParameters')}>
        <BasicGenerationParamsCard temperature={temperature} onUpdateSetting={onUpdateSetting} />
        <div
          className="flex min-h-13 items-center justify-between gap-3 border-t border-[var(--theme-border-secondary)]/60 py-1"
          data-settings-item="models-advanced-mode"
        >
          <label
            htmlFor="advanced-generation-toggle"
            className="min-w-0 flex-1 cursor-pointer py-2 text-sm font-medium text-[var(--theme-text-primary)]"
          >
            {t('settingsAdvancedMode')}
            <span className="sr-only"> {t('settingsAdvancedGenerationHint')}</span>
          </label>
          <Toggle
            id="advanced-generation-toggle"
            checked={isAdvancedModeEnabled}
            onChange={setAdvancedMode}
            ariaLabel={t('settingsAdvancedMode')}
          />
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
      </section>

      <AutoTitleCard currentSettings={currentSettings} onUpdateSetting={onUpdateSetting} />
    </div>
  );
};
