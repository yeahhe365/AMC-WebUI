import { useCallback, useEffect, useState } from 'react';
import type { AppSettings } from '@/types';
import { useSettingsUiStore } from '@/stores/settingsUiStore';

interface UseGenerationSectionLogicOptions {
  systemInstruction: string;
  stopSequences?: string[];
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const useGenerationSectionLogic = ({
  systemInstruction,
  stopSequences,
  onUpdateSetting,
}: UseGenerationSectionLogicOptions) => {
  const isAdvancedModeEnabled = useSettingsUiStore((state) => state.isAdvancedModeEnabled);
  const [isSystemPromptExpanded, setIsSystemPromptExpanded] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(systemInstruction);
  const savedStopSequences = Array.isArray(stopSequences) ? stopSequences.join(', ') : '';
  const [localStopSequences, setLocalStopSequences] = useState(savedStopSequences);

  useEffect(() => {
    setLocalPrompt(systemInstruction);
  }, [systemInstruction]);

  useEffect(() => {
    setLocalStopSequences(savedStopSequences);
  }, [savedStopSequences]);

  const commitPromptIfNeeded = useCallback(() => {
    if (localPrompt !== systemInstruction) {
      onUpdateSetting('systemInstruction', localPrompt);
    }
  }, [localPrompt, systemInstruction, onUpdateSetting]);

  const handleOpenExpand = useCallback(() => {
    setIsSystemPromptExpanded(true);
  }, []);

  const handleCloseExpand = useCallback(() => {
    setIsSystemPromptExpanded(false);
  }, []);

  const handleSaveExpanded = useCallback(
    (newPrompt: string) => {
      setLocalPrompt(newPrompt);
      onUpdateSetting('systemInstruction', newPrompt);
    },
    [onUpdateSetting],
  );

  const handleClearPrompt = useCallback(() => {
    setLocalPrompt('');
    if (localPrompt !== '' || systemInstruction !== '') {
      onUpdateSetting('systemInstruction', '');
    }
  }, [localPrompt, systemInstruction, onUpdateSetting]);

  const handleStopSequencesBlur = useCallback(() => {
    if (localStopSequences === savedStopSequences) return;
    const parsed = localStopSequences
      .split(',')
      .map((seq) => seq.trim())
      .filter(Boolean);
    setLocalStopSequences(parsed.join(', '));
    if (parsed.length === (stopSequences?.length ?? 0) && parsed.every((seq, i) => seq === stopSequences?.[i])) return;
    onUpdateSetting('stopSequences', parsed.length > 0 ? parsed : undefined);
  }, [localStopSequences, savedStopSequences, stopSequences, onUpdateSetting]);

  const isSystemPromptSet = localPrompt.trim() !== '';

  return {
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
  };
};
