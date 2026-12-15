import { type Dispatch, type SetStateAction, useCallback } from 'react';
import { focusChatInput } from '@/utils/chat-input/focus';
import type { AppSettings, ChatSettings, InputCommand, UploadedFile } from '@/types';
import { useVisionPromptModes } from './useVisionPromptModes';
import { useLiveUiPromptMode } from './useLiveUiPromptMode';

interface UseAppPromptModesOptions {
  setAppSettings: Dispatch<SetStateAction<AppSettings>>;
  currentChatSettings: ChatSettings;
  setCurrentChatSettings: (updater: (prev: ChatSettings) => ChatSettings) => void;
  handleSendMessage: (args: { text: string; files?: UploadedFile[] }) => void;
  setCommandedInput: (command: InputCommand) => void;
}

export const useAppPromptModes = ({
  setAppSettings,
  currentChatSettings,
  setCurrentChatSettings,
  handleSendMessage,
  setCommandedInput,
}: UseAppPromptModesOptions) => {
  const { isLiveArtifactsPromptActive, isOpenUiFormattingActive, toggleLiveArtifactsPrompt } = useLiveUiPromptMode({
    currentChatSettings,
    setCurrentChatSettings,
  });

  const { handleToggleBBoxMode, handleToggleGuideMode } = useVisionPromptModes({
    currentChatSettings,
    setAppSettings,
    setCurrentChatSettings,
  });

  const handleLoadLiveArtifactsPromptAndSave = useCallback(
    () => toggleLiveArtifactsPrompt('openui'),
    [toggleLiveArtifactsPrompt],
  );
  const handleToggleOpenUiFormatting = useCallback(
    () => toggleLiveArtifactsPrompt('organize', { focusDelay: 50, focusCaret: 'end' }),
    [toggleLiveArtifactsPrompt],
  );

  const handleSuggestionClick = useCallback(
    async (type: 'homepage' | 'organize' | 'follow-up' | 'follow-up-fill', text: string) => {
      if (type === 'organize') {
        handleToggleOpenUiFormatting();
        return;
      }

      if (type === 'follow-up') {
        handleSendMessage({ text, files: [] });
        return;
      }

      setCommandedInput({ text: `${text}\n`, id: Date.now(), mode: type === 'follow-up-fill' ? 'append' : 'replace' });
      focusChatInput(50, { caret: 'end' });
    },
    [handleSendMessage, handleToggleOpenUiFormatting, setCommandedInput],
  );

  return {
    handleLoadLiveArtifactsPromptAndSave,
    handleToggleOpenUiFormatting,
    handleToggleBBoxMode,
    handleToggleGuideMode,
    handleSuggestionClick,
    isLiveArtifactsPromptActive,
    isOpenUiFormattingActive,
  };
};
