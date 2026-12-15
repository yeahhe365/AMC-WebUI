import React, { type RefObject, useMemo, useRef } from 'react';
import { Header } from '@/components/header/Header';
import { LegacyGeminiMigration } from '@/components/header/LegacyGeminiMigration';
import { MessageList } from '@/components/chat/message-list/MessageList';
import { WelcomeAsciiBackdrop } from '@/components/chat/message-list/WelcomeAsciiBackdrop';
import { WelcomeScreen } from '@/components/chat/message-list/WelcomeScreen';
import { ChatInput } from '@/components/chat/input/ChatInput';
import { ChatWidthControls } from '@/components/chat/width/ChatWidthControls';
import { DragDropOverlay } from '@/components/chat/overlays/DragDropOverlay';
import { ModelsErrorDisplay } from '@/components/chat/overlays/ModelsErrorDisplay';
import { useChatArea } from './useChatArea';
import { getShortcutDisplay } from '@/utils/platform/keyboardShortcuts';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { useChatState } from '@/hooks/chat/useChatState';
import { useChatHeaderRuntime } from './chat-runtime/ChatRuntimeContext';
import {
  CHAT_CONTENT_DEFAULT_WIDTH_PX,
  CHAT_CONVERSATION_INPUT_WIDTH_CLASS,
  CHAT_INPUT_MAX_WIDTH_CLASS,
} from '@/constants/layout';

interface ChatAreaProps {
  scenarioTriggerRef?: RefObject<HTMLButtonElement | null>;
}

export const ChatArea: React.FC<ChatAreaProps> = ({ scenarioTriggerRef }) => {
  const appSettings = useSettingsStore((state) => state.appSettings);
  const themeId = useSettingsStore((state) => state.currentTheme.id);
  const { isLoading } = useChatState(appSettings);
  const isSwitchingModel = useChatStore((state) => state.isSwitchingModel);
  const hasActiveMessages = useChatStore((state) => state.activeMessages.some((msg) => !msg.isInternalToolMessage));
  const isHistorySidebarOpen = useUIStore((state) => state.isHistorySidebarOpen);
  const {
    isAppDraggingOver,
    modelsLoadingError,
    handleAppDragEnter,
    handleAppDragOver,
    handleAppDragLeave,
    handleAppDrop,
    currentModelName,
    availableModels,
    selectedModelId,
    selectedProviderId,
    isGeminiRoute,
    isLiveArtifactsPromptActive,
    isPipSupported,
    isPipActive,
    onNewChat,
    newChatHref,
    onOpenScenariosModal,
    onToggleHistorySidebar,
    onLoadLiveArtifactsPrompt,
    onSelectModel,
    onTogglePip,
  } = useChatHeaderRuntime();
  const { chatInputContainerRef } = useChatArea();
  const chatAreaRef = useRef<HTMLDivElement>(null);

  const newChatShortcut = useMemo(() => getShortcutDisplay('general.newChat', appSettings), [appSettings]);
  const pipShortcut = useMemo(() => getShortcutDisplay('general.togglePip', appSettings), [appSettings]);

  return (
    <div
      ref={chatAreaRef}
      data-chat-pane=""
      className="flex flex-col flex-grow min-w-0 h-full overflow-hidden relative chat-bg-enhancement"
      style={{ '--chat-content-width': `${CHAT_CONTENT_DEFAULT_WIDTH_PX}px` } as React.CSSProperties}
      onDragEnter={handleAppDragEnter}
      onDragOver={handleAppDragOver}
      onDragLeave={handleAppDragLeave}
      onDrop={handleAppDrop}
    >
      <DragDropOverlay isDraggingOver={isAppDraggingOver} />

      <Header
        onNewChat={onNewChat}
        newChatHref={newChatHref}
        onOpenScenariosModal={onOpenScenariosModal}
        scenarioTriggerRef={scenarioTriggerRef}
        onToggleHistorySidebar={onToggleHistorySidebar}
        isLoading={isLoading}
        currentModelName={currentModelName}
        availableModels={availableModels}
        selectedModelId={selectedModelId}
        selectedProviderId={selectedProviderId}
        onSelectModel={onSelectModel}
        isSwitchingModel={isSwitchingModel}
        isHistorySidebarOpen={isHistorySidebarOpen}
        onLoadLiveArtifactsPrompt={onLoadLiveArtifactsPrompt}
        isLiveArtifactsPromptActive={isLiveArtifactsPromptActive}
        isPipSupported={isPipSupported}
        isPipActive={isPipActive}
        onTogglePip={onTogglePip}
        themeId={themeId}
        newChatShortcut={newChatShortcut}
        pipShortcut={pipShortcut}
      />

      <LegacyGeminiMigration
        modelId={selectedModelId}
        isGemini={isGeminiRoute}
        onSelectModel={onSelectModel}
        disabled={isLoading || isSwitchingModel}
      />

      <ModelsErrorDisplay error={modelsLoadingError} />

      <MessageList />

      <ChatWidthControls containerRef={chatAreaRef} enabled={hasActiveMessages && !isPipActive} />

      <div
        data-chat-composer-scroll={hasActiveMessages ? undefined : ''}
        className={
          hasActiveMessages
            ? 'pointer-events-none absolute inset-x-0 bottom-0 z-30'
            : 'relative isolate z-30 flex min-h-0 flex-1 overflow-y-auto bg-[var(--theme-bg-primary)]'
        }
      >
        {!hasActiveMessages && <WelcomeAsciiBackdrop />}
        <div
          className={`mx-auto w-full min-w-0 ${
            hasActiveMessages
              ? isPipActive
                ? ''
                : CHAT_CONVERSATION_INPUT_WIDTH_CLASS
              : `my-auto shrink-0 pt-6 pb-8 sm:pt-8 sm:pb-16 [@media(max-height:480px)]:py-0 ${CHAT_INPUT_MAX_WIDTH_CLASS}`
          }`}
        >
          {!hasActiveMessages && <WelcomeScreen />}
          <div ref={chatInputContainerRef} className="pointer-events-auto">
            <ChatInput />
          </div>
        </div>
      </div>
    </div>
  );
};
