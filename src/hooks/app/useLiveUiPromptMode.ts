import { useCallback } from 'react';
import { closeMediaNavPanel } from '@/stores/mediaNavStore';
import { getCachedModelCapabilities } from '@/stores/modelCapabilitiesStore';
import { focusChatInput } from '@/utils/chat-input/focus';
import { applyMediaNavKindToSettings } from '@/utils/media-nav/mediaNavSettings';
import type { ChatSettings } from '@/types';

interface UseLiveUiPromptModeOptions {
  currentChatSettings: ChatSettings;
  setCurrentChatSettings: (updater: (prev: ChatSettings) => ChatSettings) => void;
}

export const useLiveUiPromptMode = ({ currentChatSettings, setCurrentChatSettings }: UseLiveUiPromptModeOptions) => {
  const toggleLiveArtifactsPrompt = useCallback(
    (mode: 'openui' | 'organize', options?: { focusDelay?: number; focusCaret?: 'end' }) => {
      if (mode === 'organize' && !currentChatSettings.isOpenUiFormattingEnabled) {
        closeMediaNavPanel();
      }
      setCurrentChatSettings((prev) => {
        const enabled = mode === 'organize' ? !prev.isOpenUiFormattingEnabled : !prev.isOpenUiEnabled;
        return {
          ...(enabled && mode === 'organize' ? applyMediaNavKindToSettings(prev, null) : prev),
          isOpenUiEnabled: enabled,
          isOpenUiFormattingEnabled: enabled && mode === 'organize',
          ...(enabled ? { taskSuggestionMode: null, visionPromptMode: null } : {}),
        };
      });
      if (options?.focusDelay === undefined) {
        focusChatInput();
      } else {
        focusChatInput(options.focusDelay, options.focusCaret ? { caret: options.focusCaret } : undefined);
      }
    },
    [currentChatSettings.isOpenUiFormattingEnabled, setCurrentChatSettings],
  );

  const openUiActive =
    currentChatSettings.isOpenUiEnabled === true &&
    getCachedModelCapabilities(currentChatSettings.modelId).permissions.canGenerateSuggestions;
  return {
    isLiveArtifactsPromptActive: openUiActive,
    isOpenUiFormattingActive: openUiActive && currentChatSettings.isOpenUiFormattingEnabled === true,
    toggleLiveArtifactsPrompt,
  };
};
