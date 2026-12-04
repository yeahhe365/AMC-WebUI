import React, { useMemo, useRef } from 'react';
import { Header } from '@/components/header/Header';
import { LegacyGeminiMigration } from '@/components/header/LegacyGeminiMigration';
import { MessageList } from '@/components/chat/message-list/MessageList';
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
  CHAT_CONTENT_WIDTH_CLASS,
  CHAT_INPUT_MAX_WIDTH_CLASS,
} from '@/constants/layout';

export const ChatArea: React.FC = () => {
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
    isLiveArtifactsPromptBusy,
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
        isLiveArtifactsPromptBusy={isLiveArtifactsPromptBusy}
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

      <div ref={chatInputContainerRef} className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none">
        <div
          className={`pointer-events-auto mx-auto w-full ${
            isPipActive
              ? ''
              : hasActiveMessages
                ? `${CHAT_CONTENT_WIDTH_CLASS} lg:pl-[54px]`
                : CHAT_INPUT_MAX_WIDTH_CLASS
          }`}
        >
          <ChatInput />
        </div>
      </div>
    </div>
  );
};
