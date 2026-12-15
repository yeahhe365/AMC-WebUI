import React, { Suspense, useCallback, useEffect, useRef } from 'react';
import { ChatArea } from './ChatArea';
import { AppModals } from '@/components/modals/AppModals';
import type { AppViewModel } from '@/hooks/app/useApp';
import { useChatStore } from '@/stores/chatStore';
import { useMediaNavStore } from '@/stores/mediaNavStore';
import { useMainContentViewModel } from './useMainContentViewModel';
import { ChatRuntimeProvider } from './chat-runtime/ChatRuntimeContext';
import { ChatPreviewProvider } from './chat-preview/ChatPreviewProvider';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import {
  HISTORY_SIDEBAR_DEFAULT_WIDTH_PX,
  HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX,
  HISTORY_SIDEBAR_ID,
} from '@/constants/layout';
import { useResponsiveValue } from '@/hooks/ui/useDevice';

const LazyHistorySidebar = lazyNamedComponent(() => import('@/components/sidebar/HistorySidebar'), 'HistorySidebar');
const LazySidePanel = lazyNamedComponent(() => import('./SidePanel'), 'SidePanel');
const LazyMediaNavPanel = lazyNamedComponent(() => import('@/components/media-nav/MediaNavPanel'), 'MediaNavPanel');
const LazyLibraryView = lazyNamedComponent(() => import('@/components/library/LibraryView'), 'LibraryView');

interface MainContentProps {
  app: AppViewModel;
}

const HistorySidebarFallback: React.FC<{ isOpen: boolean; themeId?: string }> = ({ isOpen }) => (
  <aside
    aria-hidden="true"
    className={`h-full w-[min(var(--sidebar-default-width),calc(100vw-2.5rem))] flex-shrink-0 bg-[var(--theme-bg-secondary)] absolute lg:relative top-0 left-0 z-50 overflow-hidden border-r border-[var(--theme-border-primary)] ${
      isOpen ? 'lg:w-(--sidebar-default-width) translate-x-0' : 'lg:w-14 -translate-x-full lg:translate-x-0'
    }`}
    style={{ '--sidebar-default-width': `${HISTORY_SIDEBAR_DEFAULT_WIDTH_PX}px` } as React.CSSProperties}
  />
);

export const MainContent: React.FC<MainContentProps> = ({ app }) => {
  const {
    sidebarProps,
    appModalsProps,
    sidePanelContent,
    handleCloseSidePanel,
    sidePanelKey,
    overlayVisible,
    currentThemeId,
    closeHistorySidebar,
    activeView,
    setActiveView,
  } = useMainContentViewModel({ app });

  const isUndocked = useResponsiveValue(true, false, HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX - 1);
  const isHistoryDrawerOpen = isUndocked && overlayVisible;
  const isMediaNavOpen = useMediaNavStore((state) => state.isOpen);
  const contentRef = useRef<HTMLDivElement>(null);
  const scenarioTriggerRef = useRef<HTMLButtonElement>(null);
  const returnToDrawerButton = useRef(false);

  const dismissHistoryDrawer = useCallback(() => {
    returnToDrawerButton.current = true;
    closeHistorySidebar();
  }, [closeHistorySidebar]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    content.toggleAttribute('inert', isHistoryDrawerOpen);
    if (isHistoryDrawerOpen) {
      content.setAttribute('aria-hidden', 'true');
    } else {
      content.removeAttribute('aria-hidden');
      if (returnToDrawerButton.current) {
        returnToDrawerButton.current = false;
        content
          .querySelector<HTMLButtonElement>(`button[aria-controls="${HISTORY_SIDEBAR_ID}"]`)
          ?.focus({ preventScroll: true });
      }
    }
  }, [isHistoryDrawerOpen]);

  return (
    <>
      <div
        onClick={dismissHistoryDrawer}
        onTouchEnd={(event) => {
          if (isHistoryDrawerOpen) {
            event.preventDefault();
            dismissHistoryDrawer();
          }
        }}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity duration-300 lg:hidden ${
          isHistoryDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />

      <Suspense fallback={<HistorySidebarFallback isOpen={sidebarProps.isOpen} themeId={currentThemeId} />}>
        <LazyHistorySidebar
          {...sidebarProps}
          isDrawer={isHistoryDrawerOpen}
          isDocked={!isUndocked}
          onToggle={isHistoryDrawerOpen ? dismissHistoryDrawer : sidebarProps.onToggle}
        />
      </Suspense>

      <div ref={contentRef} className="flex h-full min-w-0 flex-1">
        {activeView === 'library' ? (
          <Suspense
            fallback={<div className="flex-1 h-full flex items-center justify-center bg-[var(--theme-bg-primary)]" />}
          >
            <LazyLibraryView
              onNewChat={(initialFiles) => {
                setActiveView('chat');
                app.chatState.startNewChat();
                if (initialFiles && initialFiles.length > 0) {
                  useChatStore.getState().setSelectedFiles(initialFiles);
                }
              }}
              onSelectSession={sidebarProps.onSelectSession}
              onClose={() => {
                if (
                  typeof window !== 'undefined' &&
                  window.history.state?.view === 'library' &&
                  window.history.length > 1
                ) {
                  window.history.back();
                } else {
                  setActiveView('chat');
                }
              }}
              themeId={currentThemeId}
            />
          </Suspense>
        ) : (
          <ChatPreviewProvider
            sessionId={app.chatState.activeSessionId}
            containerRef={contentRef}
            isCodePanelOpen={Boolean(sidePanelContent)}
            onCloseCodePanel={handleCloseSidePanel}
          >
            <ChatRuntimeProvider app={app}>
              <ChatArea scenarioTriggerRef={scenarioTriggerRef} />
            </ChatRuntimeProvider>
          </ChatPreviewProvider>
        )}

        {isMediaNavOpen && (
          <Suspense fallback={null}>
            <LazyMediaNavPanel />
          </Suspense>
        )}

        {sidePanelContent && (
          <Suspense fallback={null}>
            <LazySidePanel
              key={sidePanelKey}
              content={sidePanelContent}
              onClose={handleCloseSidePanel}
              themeId={currentThemeId}
            />
          </Suspense>
        )}
      </div>

      <AppModals {...appModalsProps} scenarioTriggerRef={scenarioTriggerRef} />
    </>
  );
};
