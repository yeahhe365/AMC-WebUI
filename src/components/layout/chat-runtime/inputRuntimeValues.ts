import { useCallback, useMemo } from 'react';

import type { AppViewModel } from '@/hooks/app/useApp';
import { useChatStore } from '@/stores/chatStore';
import { closeMediaNavPanel } from '@/stores/mediaNavStore';
import type { ChatProviderId, ModelOption, TaskSuggestionMode, UploadedFile } from '@/types';
import type { ChatInputRuntimeValue } from './chatRuntimeTypes';

interface InputRuntimeValuesOptions {
  app: AppViewModel;
  availableModels: ModelOption[];
  onOpenSettings: () => void;
  onSelectModel: (modelId: string, providerId?: ChatProviderId) => void;
}

export const useChatInputRuntimeValues = ({
  app,
  availableModels,
  onOpenSettings,
  onSelectModel,
}: InputRuntimeValuesOptions) => {
  const {
    setAppSettings,
    chatState,
    pipState,
    handleToggleBBoxMode,
    handleToggleGuideMode,
    handleSuggestionClick,
    handleLoadLiveArtifactsPromptAndSave,
    handleToggleOpenUiFormatting,
    isOpenUiFormattingActive,
  } = app;

  // Destructure the chatState members used below into local constants. The
  // members are stable useCallback references (their deps — activeMessages,
  // selectedFiles, currentChatSettings, appSettings, store actions — do not
  // change while a background session churns the savedSessions array). Keeping
  // the destructured members as the only deps prevents the whole chatState
  // object (a new literal every render) from invalidating this context value
  // and, downstream, the markdown renderer's components map.
  const {
    handleSendMessage,
    handleStopGenerating,
    handleCancelEdit,
    handleProcessAndAddFiles,
    handleAddFileById,
    handleAddFilesFromCloud,
    handleCancelFileUpload,
    handleTranscribeAudio,
    handleClearCurrentChat,
    startNewChat,
    handleTogglePinCurrentSession,
    handleRetryLastTurn,
    handleEditLastUserMessage,
    setCurrentChatSettings,
    currentChatSettings,
    handleAddUserMessage,
    handleLiveTranscript,
    liveClientFunctions,
    handleUpdateMessageContent,
  } = chatState;

  const onMessageSent = useCallback(() => {
    useChatStore.getState().setCommandedInput(null);
  }, []);

  const onSendMessage = useCallback(
    (text: string, options?: { isFastMode?: boolean; files?: UploadedFile[]; isOpenUiFollowUp?: boolean }) => {
      handleSendMessage({ text, ...options });
    },
    [handleSendMessage],
  );

  const onToggleQuadImages = useCallback(() => {
    setAppSettings((prev) => ({
      ...prev,
      generateQuadImages: !prev.generateQuadImages,
    }));
  }, [setAppSettings]);

  const onSuggestionClick = useCallback(
    (text: string) => {
      handleSuggestionClick('homepage', text);
    },
    [handleSuggestionClick],
  );

  const onToggleTaskSuggestion = useCallback(
    (mode: TaskSuggestionMode) => {
      setCurrentChatSettings((prev) => {
        const nextMode = prev.taskSuggestionMode === mode ? null : mode;
        if (nextMode) {
          closeMediaNavPanel();
        }
        return {
          ...prev,
          taskSuggestionMode: nextMode,
          ...(nextMode
            ? {
                isOpenUiFormattingEnabled: false,
                isOpenUiEnabled: false,
                isPdfNavEnabled: false,
                isVideoNavEnabled: false,
                isAudioNavEnabled: false,
                isImageNavEnabled: false,
                visionPromptMode: null,
              }
            : {}),
        };
      });
    },
    [setCurrentChatSettings],
  );

  return useMemo<ChatInputRuntimeValue>(
    () => ({
      onMessageSent,
      onSendMessage,
      onStopGenerating: handleStopGenerating,
      onCancelEdit: handleCancelEdit,
      onProcessFiles: handleProcessAndAddFiles,
      onAddFileById: handleAddFileById,
      onAddFilesFromCloud: handleAddFilesFromCloud,
      onCancelUpload: handleCancelFileUpload,
      onTranscribeAudio: handleTranscribeAudio,
      onClearChat: handleClearCurrentChat,
      onNewChat: startNewChat,
      onOpenSettings,
      onToggleLiveArtifactsPrompt: handleLoadLiveArtifactsPromptAndSave,
      onTogglePinCurrentSession: handleTogglePinCurrentSession,
      onRetryLastTurn: handleRetryLastTurn,
      onSelectModel,
      availableModels,
      onEditLastUserMessage: handleEditLastUserMessage,
      onTogglePip: pipState.togglePip,
      isPipActive: pipState.isPipActive,
      onToggleQuadImages,
      setCurrentChatSettings,
      onSuggestionClick,
      onOrganizeInfoClick: handleToggleOpenUiFormatting,
      onAddUserMessage: handleAddUserMessage,
      onLiveTranscript: handleLiveTranscript,
      liveClientFunctions,
      onEditMessageContent: handleUpdateMessageContent,
      onToggleBBox: handleToggleBBoxMode,
      onToggleGuide: handleToggleGuideMode,
      isLiveArtifactsPromptActive: isOpenUiFormattingActive,
      onToggleTaskSuggestion,
      taskSuggestionMode: currentChatSettings?.taskSuggestionMode ?? null,
    }),
    [
      availableModels,
      handleAddFileById,
      handleAddFilesFromCloud,
      handleAddUserMessage,
      handleCancelEdit,
      handleCancelFileUpload,
      handleClearCurrentChat,
      handleEditLastUserMessage,
      handleLiveTranscript,
      handleLoadLiveArtifactsPromptAndSave,
      handleToggleOpenUiFormatting,
      handleProcessAndAddFiles,
      handleRetryLastTurn,
      handleStopGenerating,
      handleToggleBBoxMode,
      handleToggleGuideMode,
      handleTogglePinCurrentSession,
      handleTranscribeAudio,
      handleUpdateMessageContent,
      isOpenUiFormattingActive,
      liveClientFunctions,
      onMessageSent,
      onOpenSettings,
      onSelectModel,
      onSendMessage,
      onSuggestionClick,
      onToggleQuadImages,
      onToggleTaskSuggestion,
      currentChatSettings?.taskSuggestionMode,
      pipState.isPipActive,
      pipState.togglePip,
      setCurrentChatSettings,
      startNewChat,
    ],
  );
};
