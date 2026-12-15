import React, { useCallback } from 'react';
import { type ChatMessage, type UploadedFile, type MessageAppSettings, type SideViewContent } from '@/types';
import type { OpenHtmlPreviewHandler } from '@/utils/html-preview/previewPrivilege';
import { MessageContent } from './MessageContent';
import { MessageActions } from './MessageActions';
import { MessageApiError } from './content/MessageApiError';
import { getChatApiErrorDetails } from '@/utils/chat/chatApiError';
import { useSettingsStore } from '@/stores/settingsStore';
import { useChatStore } from '@/stores/chatStore';
import { useShallow } from 'zustand/react/shallow';
import { CHAT_USER_MESSAGE_INSET_CLASS } from '@/constants/layout';
import { useMediaNavStore } from '@/stores/mediaNavStore';
import type { LiveArtifactFollowupPayload } from '@/utils/live-ui/liveUiFollowup';
import type { UserMessageCollapseController } from './content/userMessageCollapse';
import type { McpToolPair } from '@/utils/chat/visibility';
import css from './Message.module.css';

interface MessageProps {
  message: ChatMessage;
  hasUserPrompt: boolean;
  sessionTitle: string;
  prevMessage?: ChatMessage;
  messageIndex: number;
  onEditMessage: (messageId: string, mode: 'update' | 'resend') => void;
  onDeleteMessage: (messageId: string, trigger: HTMLButtonElement | null) => void;
  onRetryMessage: (messageId: string) => void;
  onImageClick: (file: UploadedFile, messageId?: string) => void;
  onOpenHtmlPreview: OpenHtmlPreviewHandler;
  onLiveArtifactFollowUp?: (payload: LiveArtifactFollowupPayload) => void;
  showThoughts: boolean;
  onContinueGeneration: (messageId: string) => void;
  onForkMessage: (messageId: string) => void;
  onSwitchVariant?: (messageId: string, targetVariantIndex: number) => void;
  onSuggestionClick?: (suggestion: string) => void;
  onSuggestionFill?: (suggestion: string) => void;
  onOpenSidePanel: (content: SideViewContent) => void;
  onConfigureFile?: (file: UploadedFile, messageId: string) => void;
  isGemini3?: boolean;
  userMessageCollapse?: UserMessageCollapseController;
  mcpPair?: McpToolPair;
}

export const Message: React.FC<MessageProps> = React.memo((props) => {
  const { message, prevMessage, onImageClick } = props;
  const failure = message.role === 'error' ? getChatApiErrorDetails(message) : undefined;
  const appSettings = useSettingsStore(
    useShallow((state): MessageAppSettings => ({
      baseFontSize: state.appSettings.baseFontSize,
      expandCodeBlocksByDefault: state.appSettings.expandCodeBlocksByDefault,
      isMermaidRenderingEnabled: state.appSettings.isMermaidRenderingEnabled,
      isGraphvizRenderingEnabled: state.appSettings.isGraphvizRenderingEnabled,
      liveArtifactsCustomFontSize: state.appSettings.liveArtifactsCustomFontSize,
      liveArtifactsFollowReadingSize: state.appSettings.liveArtifactsFollowReadingSize,
      systemInstruction: state.appSettings.systemInstruction,
      liveArtifactsPromptMode: state.appSettings.liveArtifactsPromptMode,
      liveArtifactsSystemPrompt: state.appSettings.liveArtifactsSystemPrompt,
      liveArtifactsSystemPrompts: state.appSettings.liveArtifactsSystemPrompts,
      autoOpenHtmlPreview: state.appSettings.autoOpenHtmlPreview,
      hideThinkingInContext: state.appSettings.hideThinkingInContext,
      thoughtTranslationTargetLanguage: state.appSettings.thoughtTranslationTargetLanguage,
      thoughtTranslationModelId: state.appSettings.thoughtTranslationModelId,
    })),
  );
  const themeId = useSettingsStore((state) => state.currentTheme.id);
  const editingMessageId = useChatStore((state) => state.editingMessageId);
  const isCurrentlyEditing = editingMessageId === message.id;

  const isGrouped = !!(
    prevMessage &&
    prevMessage.role === message.role &&
    !prevMessage.isLoading &&
    !message.isLoading &&
    new Date(message.timestamp).getTime() - new Date(prevMessage.timestamp).getTime() < 5 * 60 * 1000
  );

  const isModelThinkingOrHasThoughts =
    message.role === 'model' && (message.isLoading || (message.thoughts && props.showThoughts));

  const isMediaNavOpen = useMediaNavStore((state) => state.isOpen);

  const messageContainerClasses = `${css.layout} flex items-start ${isMediaNavOpen ? 'gap-2 sm:gap-3' : 'gap-2 sm:gap-4'} group ${isGrouped ? 'mt-1.5' : 'mt-6'} ${message.role === 'user' ? 'justify-end' : 'justify-start'}`;

  const userMessageInset = isMediaNavOpen
    ? 'ml-2 sm:ml-4'
    : message.files?.length
      ? 'ml-2 sm:ml-16 md:ml-20'
      : CHAT_USER_MESSAGE_INSET_CLASS;

  const widthConstraints =
    message.role === 'user' ? `${userMessageInset} max-w-[88%]` : 'flex-1 min-w-0 max-w-[calc(100%-2.5rem)]';

  let bubbleClasses = `${css.bubble} flex flex-col min-w-0 transition-all duration-200 ${widthConstraints} message-content-container `;

  if (message.role === 'user') {
    bubbleClasses += isMediaNavOpen
      ? 'w-fit px-3.5 py-2.5 sm:px-4 sm:py-3 card-shadow '
      : 'w-fit px-4 py-3 sm:px-5 sm:py-4 card-shadow ';
    bubbleClasses +=
      'bg-[var(--theme-bg-user-message)] text-[var(--theme-bg-user-message-text)] rounded-2xl border border-[var(--theme-border-secondary)]/30';
    if (isCurrentlyEditing) {
      bubbleClasses += ' outline-2 -outline-offset-2 outline-[var(--theme-border-focus)]';
    }
  } else {
    bubbleClasses += `w-full text-[var(--theme-text-primary)] ${isModelThinkingOrHasThoughts ? 'sm:min-w-[320px]' : ''}`;
    if (isCurrentlyEditing) {
      bubbleClasses +=
        ' ring-2 ring-[var(--theme-border-focus)]/70 rounded-2xl p-3 sm:p-4 bg-[var(--theme-bg-secondary)]/40 shadow-sm';
    }
  }

  const messageActions = (
    <MessageActions
      message={message}
      sessionTitle={props.sessionTitle}
      messageIndex={props.messageIndex}
      isGrouped={isGrouped}
      onEditMessage={props.onEditMessage}
      onDeleteMessage={props.onDeleteMessage}
      onRetryMessage={props.onRetryMessage}
      onContinueGeneration={props.onContinueGeneration}
      onForkMessage={props.onForkMessage}
      themeId={themeId}
    />
  );

  const handleImageClick = useCallback(
    (file: UploadedFile, fileMessageId?: string) => {
      onImageClick(file, fileMessageId || message.id);
    },
    [message.id, onImageClick],
  );

  return (
    <div
      className="relative"
      data-message-id={message.id}
      data-message-role={message.role}
      data-is-editing={isCurrentlyEditing ? 'true' : undefined}
    >
      <div
        className={messageContainerClasses}
        data-user={message.role === 'user' || undefined}
        data-grouped={isGrouped || undefined}
      >
        <div className={bubbleClasses}>
          <MessageContent
            message={failure ? { ...message, content: failure.partial } : message}
            errorRecovery={
              failure && (
                <MessageApiError
                  error={failure.error}
                  detail={failure.detail}
                  messageId={message.id}
                  onRetry={props.hasUserPrompt ? props.onRetryMessage : undefined}
                />
              )
            }
            onImageClick={handleImageClick}
            onOpenHtmlPreview={props.onOpenHtmlPreview}
            onLiveArtifactFollowUp={props.onLiveArtifactFollowUp}
            showThoughts={props.showThoughts}
            baseFontSize={appSettings.baseFontSize}
            expandCodeBlocksByDefault={appSettings.expandCodeBlocksByDefault}
            isMermaidRenderingEnabled={appSettings.isMermaidRenderingEnabled}
            isGraphvizRenderingEnabled={appSettings.isGraphvizRenderingEnabled ?? true}
            onSuggestionClick={props.onSuggestionClick}
            onSuggestionFill={props.onSuggestionFill}
            appSettings={appSettings}
            themeId={themeId}
            onOpenSidePanel={props.onOpenSidePanel}
            onConfigureFile={props.onConfigureFile}
            isGemini3={props.isGemini3}
            userMessageCollapse={props.userMessageCollapse}
            mcpPair={props.mcpPair}
            groupProcess
            onSwitchVariant={props.onSwitchVariant}
          />
        </div>
        {messageActions}
      </div>
    </div>
  );
});
