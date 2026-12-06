import React from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { type SavedChatSession, type ChatGroup } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SidebarHeader } from './SidebarHeader';
import { SidebarActions } from './SidebarActions';
import { Settings } from 'lucide-react';
import { useHistorySidebarLogic, type HistoryDisplayMode } from './useHistorySidebarLogic';
import { useUIStore } from '@/stores/uiStore';
import { isSessionDrag } from './sidebarDragTypes';
import { useSidebarResize } from './useSidebarResize';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import { useSidebarEdgeScroll } from './useSidebarEdgeScroll';
import { SessionListGroup } from './SessionListGroup';
import { SidebarGroupSortDnd } from './SidebarGroupSortDnd';
import { SidebarCollapsedRail } from './SidebarCollapsedRail';
import { SidebarItemContext, type SidebarItemContextValue } from './SidebarItemContext';
import {
  HISTORY_SIDEBAR_DEFAULT_WIDTH_PX,
  HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX,
  HISTORY_SIDEBAR_ID,
} from '@/constants/layout';
import { useFocusTrap } from '@/hooks/ui/useFocusTrap';
import { useWindowContext } from '@/contexts/WindowContext';
import { SIDEBAR_SECONDARY_ACTION_CLASS } from './sidebarStyles';

interface HistorySidebarProps {
  isOpen: boolean;
  isDrawer?: boolean;
  isDocked?: boolean;
  onToggle: () => void;
  onAutoClose: () => void;
  sessions: SavedChatSession[];
  groups: ChatGroup[];
  activeSessionId: string | null;
  loadingSessionIds: Set<string>;
  generatingTitleSessionIds: Set<string>;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onTogglePinSession: (sessionId: string) => void;
  onDuplicateSession: (sessionId: string) => void;
  onOpenExportModal: (sessionId?: string) => void | Promise<void>;
  onAddNewGroup: () => void;
  onDeleteGroup: (groupId: string) => void;
  onClearGroup?: (groupId: string) => void;
  onRenameGroup: (groupId: string, newTitle: string) => void;
  onMoveSessionToGroup: (sessionId: string, groupId: string | null, placement?: 'top' | 'end') => void;
  onReorderSession?: (activeId: string, overId: string, position: 'before' | 'after') => void;
  onRegenerateTitleSession?: (sessionId: string) => void | Promise<void>;
  onToggleGroupExpansion: (groupId: string) => void;
  onNewChatInGroup: (groupId: string) => void;
  onReorderGroups?: (activeId: string, overId: string) => void;
  onOpenSettingsModal: () => void;
  themeId: string;
  newChatShortcut: string;
  searchChatsShortcut: string;
  brandHref?: string;
  onBrandClick?: () => void;
  displayMode?: HistoryDisplayMode;
  onDisplayModeChange?: (mode: HistoryDisplayMode) => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = (props) => {
  const { t } = useI18n();
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const activeView = useUIStore((state) => state.activeView);
  const setActiveView = useUIStore((state) => state.setActiveView);
  const {
    isOpen,
    isDrawer = false,
    isDocked = true,
    onToggle,
    onAutoClose,
    sessions,
    groups,
    activeSessionId,
    loadingSessionIds,
    generatingTitleSessionIds,
    onOpenExportModal,
    onAddNewGroup,
    onDeleteGroup,
    onClearGroup,
    onToggleGroupExpansion,
    onNewChatInGroup,
    onReorderGroups,
    themeId,
    onNewChat,
    onDeleteSession,
    onTogglePinSession,
    onDuplicateSession,
    onOpenSettingsModal,
    onRenameSession,
    onRenameGroup,
    onMoveSessionToGroup,
    onReorderSession,
    onSelectSession,
    onRegenerateTitleSession,
    newChatShortcut,
    searchChatsShortcut,
    brandHref = '/',
    onBrandClick,
    displayMode = 'group',
    onDisplayModeChange,
  } = props;

  const {
    sidebarWidth,
    isResizingSidebar,
    startSidebarResize,
    resetSidebarWidth,
    handleKeyDown: handleResizeKeyDown,
  } = useSidebarResize();

  const { scrollContainerRef, handleScrollContainerDragOver, stopEdgeScroll } = useSidebarEdgeScroll();

  const {
    searchQuery,
    searchMatches,
    searchPending,
    setSearchQuery,
    isSearching,
    setIsSearching,
    editingItem,
    setEditingItem,
    activeMenu,
    setActiveMenu,
    dragOverId,
    setDragOverId,
    draggingSessionId,
    draggingGroupId,
    sessionDropIndicator,
    groupDropIndicator,
    isDragging,
    newlyTitledSessionIds,
    menuRef,
    editInputRef,
    searchInputRef,
    filteredSessions,
    sessionsByGroupId,
    sortedGroups,
    categorizedUngroupedSessions,
    unpinnedUngroupedSessions,
    categorizedTimeModePinned,
    handleStartEdit,
    handleRenameConfirm,
    handleRenameKeyDown,
    handleDragOver,
    handleDrop,
    handleMainDragLeave,
    handleSessionDragStart,
    handleSessionDragEnd,
    handleGroupDragStart,
    handleGroupDragEnd,
    handleSessionDragOver,
    handleSessionDropIndicatorClear,
    handleGroupDragOver,
    handleMiniSearchClick,
    handleEmptySpaceClick,
    handleSessionSelect,
    handleRegenerateTitle,
    searchOnExpand,
  } = useHistorySidebarLogic({
    isOpen,
    onToggle,
    onAutoClose,
    sessions,
    groups,
    generatingTitleSessionIds,
    displayMode,
    onRenameSession,
    onRenameGroup,
    onMoveSessionToGroup,
    onSelectSession,
    onRegenerateTitleSession,
  });

  const ungroupedSessions = sessionsByGroupId.get(null) || [];
  const pinnedUngrouped = ungroupedSessions.filter((session) => session.isPinned);
  const { categories, categoryOrder } = categorizedUngroupedSessions;
  const trimmedSearchQuery = searchQuery.trim();
  const hasSearchQuery = Boolean(trimmedSearchQuery);
  const searchSelectionToReveal = React.useRef<string | null>(null);

  const handleHistorySessionSelect = (sessionId: string) => {
    searchSelectionToReveal.current = hasSearchQuery ? sessionId : null;
    if (hasSearchQuery) {
      if (displayMode === 'group') {
        const groupId = filteredSessions.find((session) => session.id === sessionId)?.groupId;
        const group = groups.find((candidate) => candidate.id === groupId);
        if (group?.isExpanded === false) onToggleGroupExpansion(group.id);
      }
      setIsSearching(false);
      setSearchQuery('');
    }
    handleSessionSelect(sessionId);
  };

  const revealSearchSelection = React.useCallback(
    (row: HTMLLIElement | null) => {
      const sessionId = searchSelectionToReveal.current;
      if (!row || !sessionId || !isOpen || hasSearchQuery || row.dataset.rowKey !== `session:${sessionId}`) return;
      row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      searchSelectionToReveal.current = null;
    },
    [hasSearchQuery, isOpen],
  );

  React.useLayoutEffect(() => {
    if (trimmedSearchQuery && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [scrollContainerRef, trimmedSearchQuery]);

  const sessionItemSharedProps: SidebarItemContextValue = {
    activeSessionId,
    showCurrentSession: activeView === 'chat',
    editingItem,
    activeMenu,
    loadingSessionIds,
    generatingTitleSessionIds,
    newlyTitledSessionIds,
    groups,
    editInputRef,
    menuRef,
    onSelectSession: handleHistorySessionSelect,
    revealSearchSelection,
    onTogglePinSession,
    onDeleteSession,
    onDuplicateSession,
    onOpenExportModal,
    onMoveSessionToGroup,
    onRegenerateTitleSession: handleRegenerateTitle,
    handleStartEdit: (item: SavedChatSession) => handleStartEdit('session', item),
    handleRenameConfirm,
    handleRenameKeyDown,
    setEditingItem,
    setActiveMenu,
    setDragOverId,
    draggingSessionId,
    draggingGroupId,
    dropIndicator: sessionDropIndicator,
    onSessionDragStart: handleSessionDragStart,
    onSessionDragEnd: handleSessionDragEnd,
    onSessionDragOver: handleSessionDragOver,
    onSessionDropIndicatorClear: handleSessionDropIndicatorClear,
    onReorderSession,
    disableNativeDrag: displayMode === 'time' || hasSearchQuery,
    scrollContainerRef,
    searchQuery,
    searchMatches,
  };

  const [listParentRef] = useAutoAnimate<HTMLDivElement>({ duration: 200 });
  const expandedPaneRef = React.useRef<HTMLDivElement>(null);
  const collapsedRailRef = React.useRef<HTMLDivElement>(null);
  const closeDrawerRef = React.useRef<HTMLButtonElement>(null);
  const expandToggleRef = React.useRef<HTMLButtonElement>(null);
  const transferToggleFocus = React.useRef(false);

  const handleToggleClick = (event: React.MouseEvent) => {
    transferToggleFocus.current = event.detail === 0 && targetWindow.innerWidth >= HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX;
    onToggle();
  };

  React.useLayoutEffect(() => {
    const departingView = isOpen ? collapsedRailRef.current : expandedPaneRef.current;
    const activeElement = targetDocument.activeElement as HTMLElement | null;
    if (departingView?.contains(activeElement)) {
      activeElement?.blur();
    }
    expandedPaneRef.current?.toggleAttribute('inert', !isOpen);
    collapsedRailRef.current?.toggleAttribute('inert', isOpen);
    if (transferToggleFocus.current) {
      transferToggleFocus.current = false;
      const nextToggle = isOpen ? closeDrawerRef.current : expandToggleRef.current;
      nextToggle?.focus({ preventScroll: true });
    }
  }, [isOpen, targetDocument]);

  useFocusTrap(expandedPaneRef, isDrawer, { initialFocusRef: closeDrawerRef, onEscape: onToggle });

  // P1: Freeze layout width during collapse so children never wrap/reflow mid-slide
  const lastWideWidth = React.useRef(sidebarWidth);
  if (isOpen) {
    lastWideWidth.current = sidebarWidth;
  }

  // P2: Quiet Scrollbar with 2s linger (DeepSeek-style pointer affordance)
  const SCROLLBAR_LINGER_MS = 2000;
  const sidebarRootRef = React.useRef<HTMLElement | null>(null);
  const [pointerInsideSidebar, setPointerInsideSidebar] = React.useState(false);
  const scrollbarLingerTimerRef = React.useRef<number | null>(null);

  const armLinger = React.useCallback(() => {
    if (scrollbarLingerTimerRef.current !== null) return;
    scrollbarLingerTimerRef.current = window.setTimeout(() => {
      scrollbarLingerTimerRef.current = null;
      setPointerInsideSidebar(false);
    }, SCROLLBAR_LINGER_MS);
  }, []);

  const cancelLinger = React.useCallback(() => {
    if (scrollbarLingerTimerRef.current !== null) {
      window.clearTimeout(scrollbarLingerTimerRef.current);
      scrollbarLingerTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (!pointerInsideSidebar) return;
    const onMove = (event: PointerEvent) => {
      const rect = sidebarRootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const inside =
        event.clientX >= rect.left &&
        event.clientX < rect.right &&
        event.clientY >= rect.top &&
        event.clientY < rect.bottom;
      if (inside) {
        cancelLinger();
      } else {
        armLinger();
      }
    };
    document.addEventListener('pointermove', onMove);
    return () => {
      document.removeEventListener('pointermove', onMove);
      cancelLinger();
    };
  }, [pointerInsideSidebar, armLinger, cancelLinger]);

  return (
    <aside
      id={HISTORY_SIDEBAR_ID}
      ref={sidebarRootRef}
      data-history-sidebar-root="true"
      onPointerEnter={() => {
        cancelLinger();
        setPointerInsideSidebar(true);
      }}
      onPointerLeave={() => {
        armLinger();
      }}
      className={`h-full w-[min(var(--sidebar-default-width),calc(100vw-2.5rem))] flex flex-col bg-[var(--theme-bg-secondary)] flex-shrink-0
                 duration-300 ease-[cubic-bezier(0.19,1,0.22,1)] ${isResizingSidebar ? 'transition-none' : 'transition-transform lg:transition-[width]'} transform-gpu
                 absolute lg:relative top-0 left-0 z-50
                 overflow-hidden
                 ${isOpen ? 'lg:w-(--sidebar-expanded-width) translate-x-0' : 'lg:w-14 -translate-x-full lg:translate-x-0'}
                 border-r border-[var(--theme-border-primary)]`}
      style={
        {
          '--sidebar-default-width': `${HISTORY_SIDEBAR_DEFAULT_WIDTH_PX}px`,
          '--sidebar-expanded-width': `${lastWideWidth.current}px`,
          '--sidebar-scrollbar-thumb':
            pointerInsideSidebar || isResizingSidebar ? 'var(--theme-scrollbar-thumb)' : 'transparent',
        } as React.CSSProperties
      }
      role="complementary"
      aria-label={t('historyTitle')}
    >
      <div
        ref={expandedPaneRef}
        data-history-sidebar-expanded-pane="true"
        role={isDrawer ? 'dialog' : undefined}
        aria-modal={isDrawer || undefined}
        aria-label={isDrawer ? t('historyTitle') : undefined}
        aria-hidden={!isOpen}
        tabIndex={isDrawer ? -1 : undefined}
        className={`w-full lg:w-(--sidebar-expanded-width) h-full flex flex-col shrink-0 lg:absolute lg:inset-0 transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-100 pointer-events-none lg:opacity-0'
        }`}
      >
        <SidebarItemContext.Provider value={sessionItemSharedProps}>
          <SidebarHeader
            isOpen={isOpen}
            onToggle={handleToggleClick}
            toggleRef={closeDrawerRef}
            themeId={themeId}
            brandHref={brandHref}
            onBrandClick={onBrandClick}
          />
          <SidebarActions
            onNewChat={onNewChat}
            onCloseSidebar={onAutoClose}
            onAddNewGroup={onAddNewGroup}
            isSearching={isSearching}
            setIsSearching={setIsSearching}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            searchInputRef={searchInputRef}
            newChatShortcut={newChatShortcut}
            searchChatsShortcut={searchChatsShortcut}
            activeSessionId={activeSessionId}
            searchOnExpand={searchOnExpand}
            displayMode={displayMode}
            onDisplayModeChange={onDisplayModeChange}
          />
          <div
            ref={scrollContainerRef}
            className="min-h-0 flex-1 cursor-ew-resize overflow-y-auto overscroll-contain px-3 pt-1.5 pb-2 quiet-scrollbar custom-scrollbar"
            onClick={handleEmptySpaceClick}
            onDragOver={handleScrollContainerDragOver}
            onDrop={stopEdgeScroll}
            onDragLeave={stopEdgeScroll}
            onDragEnd={stopEdgeScroll}
          >
            {hasSearchQuery ? (
              filteredSessions.length > 0 ? (
                <div className="cursor-auto">
                  <SessionListGroup sessions={filteredSessions} />
                </div>
              ) : (
                <p role="status" className="cursor-auto px-2.5 py-4 text-[13px] text-[var(--theme-text-secondary)]">
                  {t(searchPending ? 'historySearching' : 'historySearchNoResults')}
                </p>
              )
            ) : sessions.length === 0 && (displayMode === 'time' || groups.length === 0) ? (
              <p className="cursor-auto px-2.5 py-4 text-[13px] text-[var(--theme-text-secondary)]">
                {t('historyEmpty')}
              </p>
            ) : displayMode === 'time' ? (
              <div ref={listParentRef} className="rounded-lg min-h-[50px] cursor-auto">
                {categorizedTimeModePinned.length > 0 && (
                  <SessionListGroup
                    title={t('historyPinned')}
                    sessions={categorizedTimeModePinned}
                    isDragging={isDragging}
                  />
                )}
                {categoryOrder.map((categoryName) => (
                  <SessionListGroup
                    key={categoryName}
                    title={categoryName}
                    sessions={categories[categoryName]}
                    isDragging={isDragging}
                  />
                ))}
              </div>
            ) : (
              <div
                ref={listParentRef}
                onDragOver={handleDragOver}
                onDrop={(event) => handleDrop(event, 'all-conversations')}
                onDragEnter={(event) => {
                  if (!isSessionDrag(event)) return;
                  setDragOverId('all-conversations');
                }}
                onDragLeave={handleMainDragLeave}
                onDragEnd={handleSessionDragEnd}
                className={`rounded-lg transition-colors min-h-[50px] cursor-auto ${
                  dragOverId === 'all-conversations'
                    ? 'bg-[color-mix(in_srgb,var(--theme-bg-accent)_12%,transparent)] ring-2 ring-[color-mix(in_srgb,var(--theme-bg-accent)_50%,transparent)] ring-inset'
                    : ''
                }`}
              >
                <SidebarGroupSortDnd
                  sortedGroups={sortedGroups}
                  sessionsByGroupId={sessionsByGroupId}
                  dragOverId={dragOverId}
                  groupDropIndicator={groupDropIndicator}
                  isDragging={isDragging}
                  handleGroupDragOver={handleGroupDragOver}
                  handleGroupDragStart={handleGroupDragStart}
                  handleGroupDragEnd={handleGroupDragEnd}
                  onReorderGroups={onReorderGroups}
                  onToggleGroupExpansion={onToggleGroupExpansion}
                  onNewChatInGroup={onNewChatInGroup}
                  onAutoClose={onAutoClose}
                  handleGroupStartEdit={(item) => handleStartEdit('group', item)}
                  handleDrop={handleDrop}
                  handleDragOver={handleDragOver}
                  onDeleteGroup={onDeleteGroup}
                  onClearGroup={onClearGroup}
                />

                {pinnedUngrouped.length > 0 && (
                  <SessionListGroup title={t('historyPinned')} sessions={pinnedUngrouped} isDragging={isDragging} />
                )}

                <SessionListGroup sessions={unpinnedUngroupedSessions} isDragging={isDragging} />
              </div>
            )}
          </div>
          <div className="mx-3 shrink-0 py-2">
            <button type="button" onClick={onOpenSettingsModal} className={SIDEBAR_SECONDARY_ACTION_CLASS}>
              <Settings size={16} strokeWidth={1.9} className="shrink-0" />
              <span>{t('settingsTitle')}</span>
            </button>
          </div>
        </SidebarItemContext.Provider>
      </div>

      <div
        ref={collapsedRailRef}
        aria-hidden={isOpen}
        className={`hidden lg:flex absolute inset-0 flex-col items-center pt-2 pb-2 h-full gap-2 w-full min-w-14 cursor-ew-resize transition-opacity duration-200 ${
          isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
        }`}
        onClick={onToggle}
      >
        <SidebarCollapsedRail
          onToggle={handleToggleClick}
          toggleRef={expandToggleRef}
          isVisible={isDocked && !isOpen}
          onNewChat={onNewChat}
          newChatShortcut={newChatShortcut}
          brandHref={brandHref}
          activeView={activeView}
          setActiveView={setActiveView}
          onMiniSearchClick={handleMiniSearchClick}
          searchChatsShortcut={searchChatsShortcut}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSessionSelect}
          onOpenSettingsModal={onOpenSettingsModal}
        />
      </div>

      <SidebarResizeHandle
        isOpen={isOpen}
        sidebarWidth={sidebarWidth}
        isResizingSidebar={isResizingSidebar}
        startSidebarResize={startSidebarResize}
        resetSidebarWidth={resetSidebarWidth}
        onKeyDown={handleResizeKeyDown}
      />
    </aside>
  );
};
