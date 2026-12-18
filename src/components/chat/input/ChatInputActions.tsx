import React, { useMemo } from 'react';
import { AttachmentMenu } from './AttachmentMenu';
import { ToolsMenu } from './ToolsMenu';
import { McpPickerMenu } from './toolbar/McpPickerMenu';
import { IconNewChat } from '@/components/icons';
import { CHAT_INPUT_BUTTON_CLASS } from '@/constants/buttonClasses';
import { useI18n } from '@/contexts/I18nContext';
import { WebSearchToggle } from './actions/WebSearchToggle';
import { LiveControls } from './actions/LiveControls';
import { RecordControls } from './actions/RecordControls';
import { ComposerAuxiliaryButtons } from './actions/ComposerAuxiliaryButtons';
import { SendControls } from './actions/SendControls';
import { ComposerMoreMenu } from './actions/ComposerMoreMenu';
import { ThinkingSpeedControl } from './actions/ThinkingSpeedControl';
import { useComposerAuxiliaryActions } from './actions/useComposerAuxiliaryActions';
import { useAuxiliaryActionCollapse } from './actions/useAuxiliaryActionCollapse';
import { COMPOSER_CLUSTER_GAP_CLASS, COMPOSER_CLUSTER_SEPARATION_CLASS } from '@/constants/designTokens';
import { useChatInputActionsContext, useChatInputComposerStatusContext } from './ChatInputContext';
import { getGeminiSpecializedMode } from '@/utils/model/geminiSpecializedMode';
import {
  isGemmaModel,
  isModernGeminiLiveModel,
  isMusicGenerationModel,
  isOmniVideoModel,
} from '@/utils/model/modelCapabilities';
import { GEMINI_PROVIDER_ID } from '@/types';

const ChatInputActionsComponent: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { t } = useI18n();
  const {
    disabled,
    isWaitingForUpload,
    isLiveConnected,
    isNativeAudioModel,
    isLiveTranslate,
    isLiveTranscribe,
    isTranscribeModel,
    isImageGenerationModel,
    isTtsModel,
    onToggleToolAndFocus,
    onCountTokens,
    currentModelId,
    nanoBanana3Mode,
    providerId,
    toolStates,
    isLoading,
    isEditing,
    showVoiceInputButton,
    onNewChat,
  } = useChatInputActionsContext();
  const { canQueueMessage } = useChatInputComposerStatusContext();
  const isGemma = isGemmaModel(currentModelId);
  const isGeminiNative = providerId === undefined || providerId === GEMINI_PROVIDER_ID;
  const specializedMode = isGeminiNative ? getGeminiSpecializedMode(currentModelId) : undefined;
  const isMusicModel = isGeminiNative && isMusicGenerationModel(currentModelId);
  const isThirdPartyChatModel = !isGeminiNative && !isImageGenerationModel;
  const isMcpSupported =
    (isGeminiNative || isThirdPartyChatModel) &&
    !isTtsModel &&
    !isMusicModel &&
    !specializedMode &&
    !isLiveTranslate &&
    !isLiveTranscribe &&
    !isTranscribeModel &&
    !isNativeAudioModel &&
    !isImageGenerationModel &&
    !(isGeminiNative && isOmniVideoModel(currentModelId)) &&
    !isGemma;
  const focusedToolStates = useMemo(
    () => ({
      googleSearch: {
        isEnabled: !!toolStates.googleSearch?.isEnabled,
        onToggle: toolStates.googleSearch?.onToggle
          ? () => onToggleToolAndFocus(toolStates.googleSearch!.onToggle!)
          : undefined,
      },
      codeExecution: {
        isEnabled: !!toolStates.codeExecution?.isEnabled,
        onToggle: toolStates.codeExecution?.onToggle
          ? () => onToggleToolAndFocus(toolStates.codeExecution!.onToggle!)
          : undefined,
      },
      urlContext: {
        isEnabled: !!toolStates.urlContext?.isEnabled,
        onToggle: toolStates.urlContext?.onToggle
          ? () => onToggleToolAndFocus(toolStates.urlContext!.onToggle!)
          : undefined,
      },
      deepSearch: {
        isEnabled: !!toolStates.deepSearch?.isEnabled,
        onToggle: toolStates.deepSearch?.onToggle
          ? () => onToggleToolAndFocus(toolStates.deepSearch!.onToggle!)
          : undefined,
      },
      googleMaps: {
        isEnabled: !!toolStates.googleMaps?.isEnabled,
        onToggle: toolStates.googleMaps?.onToggle
          ? () => onToggleToolAndFocus(toolStates.googleMaps!.onToggle!)
          : undefined,
      },
      alwaysKeepThinking: {
        isEnabled: !!toolStates.alwaysKeepThinking?.isEnabled,
        onToggle: toolStates.alwaysKeepThinking?.onToggle
          ? () => onToggleToolAndFocus(toolStates.alwaysKeepThinking!.onToggle!)
          : undefined,
      },
    }),
    [onToggleToolAndFocus, toolStates],
  );
  const toolUtilityActions = useMemo(
    () => ({
      onCountTokens,
    }),
    [onCountTokens],
  );
  const auxiliaryActions = useComposerAuxiliaryActions();
  const auxiliaryActionSignature = useMemo(
    () => auxiliaryActions.map((action) => `${action.id}:${action.disabled}`).join('|'),
    [auxiliaryActions],
  );
  const hasComposerMoreActions = auxiliaryActions.length > 1;
  const measurementSignature = useMemo(
    () =>
      [
        hasComposerMoreActions,
        isNativeAudioModel,
        isLiveConnected,
        showVoiceInputButton,
        auxiliaryActionSignature,
        isLoading,
        isEditing,
        isWaitingForUpload,
        canQueueMessage,
      ].join('|'),
    [
      canQueueMessage,
      hasComposerMoreActions,
      isEditing,
      isLiveConnected,
      isLoading,
      isNativeAudioModel,
      isWaitingForUpload,
      auxiliaryActionSignature,
      showVoiceInputButton,
    ],
  );
  const { rootRef, leftActionsRef, rightActionsRef, shouldCollapseAuxiliaryActions } = useAuxiliaryActionCollapse({
    hasAuxiliaryActions: hasComposerMoreActions,
    measurementSignature,
  });
  const showAuxiliaryActionsInMenu = hasComposerMoreActions && shouldCollapseAuxiliaryActions;

  return (
    <div
      ref={rootRef}
      data-testid="chat-input-actions-root"
      className={`@container/composer flex grow min-w-0 flex-wrap items-center ${COMPOSER_CLUSTER_SEPARATION_CLASS} overflow-visible ${showVoiceInputButton ? 'max-[360px]:-mx-1.5 max-[360px]:gap-x-0' : ''}`}
    >
      <div
        ref={leftActionsRef}
        data-testid="chat-input-actions-left"
        className={`flex w-max max-w-full shrink-0 flex-wrap items-center ${COMPOSER_CLUSTER_GAP_CLASS}`}
      >
        <button
          type="button"
          onClick={onNewChat}
          disabled={disabled}
          className={`${CHAT_INPUT_BUTTON_CLASS} max-lg:hidden bg-transparent hover:bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)]`}
          aria-label={t('newChat')}
          title={t('newChat')}
          data-testid="chat-input-new-chat-button"
        >
          <IconNewChat size={20} />
        </button>

        {!isTtsModel && !isLiveTranslate && !isLiveTranscribe && specializedMode !== 'robotics-streaming' && (
          <AttachmentMenu />
        )}

        {isGeminiNative && isNativeAudioModel && !isLiveTranslate && !isLiveTranscribe && (
          <WebSearchToggle
            isGoogleSearchEnabled={!!focusedToolStates.googleSearch?.isEnabled}
            onToggleGoogleSearch={focusedToolStates.googleSearch?.onToggle ?? (() => undefined)}
            disabled={disabled}
          />
        )}

        <ToolsMenu
          currentModelId={currentModelId}
          nanoBanana3Mode={nanoBanana3Mode}
          providerId={providerId}
          toolStates={focusedToolStates}
          toolUtilityActions={toolUtilityActions}
          disabled={disabled}
        />

        <McpPickerMenu
          disabled={disabled || !isMcpSupported}
          disabledReason={!isMcpSupported ? t('mcpPickerModelNotSupported') : undefined}
        />
      </div>

      {children}

      <div
        ref={rightActionsRef}
        data-testid="chat-input-actions-right"
        className={`ml-auto flex w-max max-w-full shrink-0 flex-wrap items-center justify-end ${COMPOSER_CLUSTER_GAP_CLASS}`}
      >
        {showVoiceInputButton &&
          !isLiveConnected &&
          !isMusicModel &&
          specializedMode !== 'robotics-streaming' &&
          (!isGeminiNative || (!isNativeAudioModel && !isImageGenerationModel && !isTtsModel)) && <RecordControls />}

        {!showAuxiliaryActionsInMenu && auxiliaryActions.length > 0 && (
          <div className={`flex items-center ${COMPOSER_CLUSTER_GAP_CLASS}`}>
            <ComposerAuxiliaryButtons actions={auxiliaryActions} />
          </div>
        )}

        {showAuxiliaryActionsInMenu && (
          <div>
            <ComposerMoreMenu
              actions={auxiliaryActions}
              disabled={disabled && auxiliaryActions.every((action) => action.disabled)}
            />
          </div>
        )}

        {isGeminiNative && isNativeAudioModel && <LiveControls />}

        {(!isGeminiNative || !isNativeAudioModel || (!isLiveConnected && isModernGeminiLiveModel(currentModelId))) && (
          <ThinkingSpeedControl />
        )}

        {!isEditing && (
          <div className="ml-0.5 flex items-center">
            <SendControls />
          </div>
        )}
      </div>
      {isEditing && (
        <div className="ml-auto flex max-w-full justify-end">
          <SendControls />
        </div>
      )}
    </div>
  );
};

export const ChatInputActions = React.memo(ChatInputActionsComponent);
