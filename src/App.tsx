import React, { Suspense } from 'react';
import { useChatStore, type ChatSearchTarget } from '@/stores/chatStore';
import { AnswerDraftContext, useAnswerDrafts } from '@/features/open-ui/answerDrafts';
import { useUIStore } from '@/stores/uiStore';
import { useMultimodalSearchStore } from '@/stores/multimodalSearchStore';
import { createPortal } from 'react-dom';
import { useApp } from './hooks/app/useApp';
import { useHasOpened } from './hooks/ui/useHasOpened';
import { WindowProvider } from './contexts/WindowContext';
import { I18nProvider } from './contexts/I18nContext';
import { MainContent } from './components/layout/MainContent';
import { AppOverlays } from './components/layout/AppOverlays';
import { PiPPlaceholder } from './components/layout/PiPPlaceholder';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { PwaUpdateBanner } from './components/pwa/PwaUpdateBanner';
import { ServerAccessPasswordPrompt } from './components/layout/ServerAccessPasswordPrompt';
import { lazyNamedComponent } from './utils/lazyNamedComponent';
import { isFileDrag } from '@/utils/file-upload/fileUploadPolicy';
import { useI18n } from '@/contexts/I18nContext';
import { CHAT_INPUT_TEXTAREA_SELECTOR } from '@/constants/layout';

const LazyGlobalCommandPalette = lazyNamedComponent(
  () => import('./components/command/GlobalCommandPalette'),
  'GlobalCommandPalette',
);
const LazyMultimodalSearchModal = lazyNamedComponent(
  () => import('./components/search/MultimodalSearchModal'),
  'MultimodalSearchModal',
);

const App: React.FC = () => {
  const activeSessionId = useChatStore((state) => state.activeSessionId);
  const answerDrafts = useAnswerDrafts(activeSessionId);
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AnswerDraftContext.Provider value={answerDrafts}>
          <AppContent />
        </AnswerDraftContext.Provider>
      </I18nProvider>
    </ErrorBoundary>
  );
};

const SkipToInputLink: React.FC = () => {
  const { t } = useI18n();
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.querySelector<HTMLTextAreaElement>(CHAT_INPUT_TEXTAREA_SELECTOR)?.focus({ preventScroll: true });
  };
  return (
    <a
      href="#chat-input"
      onClick={handleClick}
      className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[var(--theme-bg-primary)] focus:text-[var(--theme-text-primary)] focus:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]"
    >
      {t('skipToInput')}
    </a>
  );
};

const AppContent: React.FC = () => {
  const app = useApp();
  const commandPaletteOpen = useUIStore((state) => state.isCommandPaletteOpen);
  const hasOpenedCommandPalette = useHasOpened(commandPaletteOpen);
  const searchOpen = useMultimodalSearchStore((state) => state.isOpen);
  const { currentTheme, eventsState, pipState, uiState, chatState } = app;
  const { handleAppDragEnter, handleAppDragOver, handleAppDragLeave, handleAppDrop, loadChatSession } = chatState;
  const selectSession = React.useCallback(
    (sessionId: string, searchTarget?: ChatSearchTarget) =>
      loadChatSession(sessionId, { openChatView: true, searchTarget }),
    [loadChatSession],
  );

  // 把文件拖放提升到 App 根：侧边栏/侧面板等区域也能接收文件拖入。
  // 仅处理 Files 类型，避免影响侧边栏的会话拖拽排序和文本选区拖拽。
  const isModalEvent = (event: React.DragEvent<HTMLElement>) =>
    event.target instanceof Element && !!event.target.closest('[data-modal-backdrop="true"]');

  const dragHandlers = {
    onDragEnter: (event: React.DragEvent<HTMLDivElement>) => {
      if (isFileDrag(event)) handleAppDragEnter(event);
    },
    onDragOver: (event: React.DragEvent<HTMLDivElement>) => {
      if (isFileDrag(event)) handleAppDragOver(event);
    },
    onDragLeave: (event: React.DragEvent<HTMLDivElement>) => {
      if (isFileDrag(event)) handleAppDragLeave(event);
    },
    onDrop: (event: React.DragEvent<HTMLDivElement>) => {
      if (!isFileDrag(event) || isModalEvent(event)) return;
      handleAppDrop(event);
    },
  };

  return (
    <div
      className={`relative flex h-full bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] theme-${currentTheme.id} overflow-hidden`}
      onTouchStart={uiState.handleTouchStart}
      onTouchEnd={uiState.handleTouchEnd}
      {...dragHandlers}
    >
      <SkipToInputLink />
      {pipState.isPipActive && pipState.pipContainer && pipState.pipWindow ? (
        <>
          {createPortal(
            <WindowProvider window={pipState.pipWindow} document={pipState.pipWindow.document}>
              <div
                className={`theme-${currentTheme.id} h-full w-full flex relative bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)]`}
                onTouchStart={uiState.handleTouchStart}
                onTouchEnd={uiState.handleTouchEnd}
                {...dragHandlers}
              >
                <MainContent app={app} />
                <AppOverlays />
              </div>
            </WindowProvider>,
            pipState.pipContainer,
          )}
          <PiPPlaceholder onClosePip={pipState.togglePip} />
        </>
      ) : (
        <WindowProvider>
          <MainContent app={app} />
          <AppOverlays />
        </WindowProvider>
      )}
      {eventsState.needRefresh && !eventsState.updateDismissed ? (
        <PwaUpdateBanner
          onRefresh={() => {
            void eventsState.handleRefreshApp();
          }}
          onDismiss={eventsState.dismissUpdateBanner}
        />
      ) : null}
      <ServerAccessPasswordPrompt />
      {hasOpenedCommandPalette && (
        <Suspense fallback={null}>
          <LazyGlobalCommandPalette
            availableModels={app.providerAwareModels}
            currentChatSettings={chatState.currentChatSettings}
            modelSwitchDisabled={chatState.isLoading || chatState.isSwitchingModel}
            onSelectModel={chatState.handleSelectModelInHeader}
            onNewChat={chatState.startNewChat}
            onSelectSession={selectSession}
            onOpenExportModal={() => app.setIsExportModalOpen(true)}
            onClearCurrentChat={chatState.handleClearCurrentChat}
          />
        </Suspense>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <LazyMultimodalSearchModal onSelectSession={selectSession} />
        </Suspense>
      )}
    </div>
  );
};

export default App;
