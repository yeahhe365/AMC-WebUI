import React from 'react';
import type { ChatSearchTarget } from '@/stores/chatStore';
import { type SavedChatSession, type ChatGroup } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SidebarHeader } from './SidebarHeader';
import { SidebarActions } from './SidebarActions';
import { Inbox, Loader2, RotateCcw, SearchX, Settings } from 'lucide-react';
import { useHistorySidebarLogic, type HistoryDisplayMode } from './useHistorySidebarLogic';
import { useHistoryPrivacyStore } from '@/stores/historyPrivacyStore';
import { useUIStore } from '@/stores/uiStore';
import { isSessionDrag } from './sidebarDragTypes';
import { useSidebarResize } from './useSidebarResize';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import { useSidebarEdgeScroll } from './useSidebarEdgeScroll';
import { SessionListGroup } from './SessionListGroup';
import { lazyNamedComponent } from '@/utils/lazyNamedComponent';
import { SidebarCollapsedRail } from './SidebarCollapsedRail';
import { SidebarItemContext, type SidebarItemContextValue } from './SidebarItemContext';
import { HISTORY_SIDEBAR_DEFAULT_WIDTH_PX, HISTORY_SIDEBAR_ID } from '@/constants/layout';
import { useFocusTrap } from '@/hooks/ui/useFocusTrap';
import { useWindowContext } from '@/contexts/WindowContext';
import { SIDEBAR_SECONDARY_ACTION_CLASS } from './sidebarStyles';

const SidebarGroupSortDnd = lazyNamedComponent(() => import('./SidebarGroupSortDnd'), 'SidebarGroupSortDnd');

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
  onSelectSession: (sessionId: string, searchTarget?: ChatSearchTarget) => void;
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
  const { document: targetDocument } = useWindowContext();
  const activeView = useUIStore((state) => state.activeView);
  const setActiveView = useUIStore((state) => state.setActiveView);
  const privacyEnabled = useHistoryPrivacyStore((state) => state.isEnabled);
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
    openSearch,
    closeSearch,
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
    handleEmptySpaceClick,
    handleSessionSelect,
    handleRegenerateTitle,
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
  const pinFocusTarget = React.useRef<{ sessionId: string; fromMenu: boolean } | null>(null);

  // Pinning can move a row to a different list and replace the focused button.
  React.useLayoutEffect(() => {
    const pending = pinFocusTarget.current;
    if (!pending) return;
    pinFocusTarget.current = null;
    const row = scrollContainerRef.current?.querySelector(`[data-row-key="session:${CSS.escape(pending.sessionId)}"]`);
    const selector = pending.fromMenu ? 'button[aria-haspopup="menu"]' : 'button[data-session-pin]';
    row?.querySelector<HTMLButtonElement>(selector)?.focus();
  }, [scrollContainerRef, sessions]);

  const handleAddNewGroup = () => {
    onAddNewGroup();
    if (displayMode === 'time') onDisplayModeChange?.('group');
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
  };

  const handleHistorySessionSelect = (sessionId: string) => {
    searchSelectionToReveal.current = hasSearchQuery ? sessionId : null;
    if (hasSearchQuery) {
      if (displayMode === 'group') {
        const groupId = filteredSessions.find((session) => session.id === sessionId)?.groupId;
        const group = groups.find((candidate) => candidate.id === groupId);
        if (group?.isExpanded === false) onToggleGroupExpansion(group.id);
      }
      closeSearch();
    }
    handleSessionSelect(sessionId, hasSearchQuery ? { query: trimmedSearchQuery } : undefined);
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

  React.useEffect(() => {
    if (
      privacyEnabled &&
      editingItem?.type === 'session' &&
      (activeView !== 'chat' || editingItem.id !== activeSessionId)
    ) {
      setEditingItem(null);
    }
  }, [activeSessionId, activeView, editingItem, privacyEnabled, setEditingItem]);

  const sessionItemSharedProps: SidebarItemContextValue = {
    activeSessionId,
    showCurrentSession: activeView === 'chat',
    privacyEnabled,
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
    onTogglePinSession: (sessionId) => {
      const focused = targetDocument.activeElement;
      if (focused?.matches(':focus-visible')) {
        pinFocusTarget.current = { sessionId, fromMenu: !!focused.closest('[role="menu"]') };
      }
      onTogglePinSession(sessionId);
    },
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

  const expandedPaneRef = React.useRef<HTMLDivElement>(null);
  const collapsedRailRef = React.useRef<HTMLElement>(null);
  const closeDrawerRef = React.useRef<HTMLButtonElement>(null);
  const expandToggleRef = React.useRef<HTMLButtonElement>(null);
  const searchButtonRef = React.useRef<HTMLButtonElement>(null);
  const transferToggleFocus = React.useRef(false);
  const restoreSearchFocus = React.useRef(false);
  const previousIsOpen = React.useRef(isOpen);

  const handleDismissSearch = () => {
    restoreSearchFocus.current = true;
    closeSearch();
  };

  const handleToggleClick = (event: React.MouseEvent) => {
    transferToggleFocus.current = event.detail === 0;
    onToggle();
  };

  React.useLayoutEffect(() => {
    const departingView = isOpen ? collapsedRailRef.current : expandedPaneRef.current;
    const activeElement = targetDocument.activeElement as HTMLElement | null;
    const opening = !previousIsOpen.current && isOpen;
    const closing = previousIsOpen.current && !isOpen;
    previousIsOpen.current = isOpen;

    if (departingView?.contains(activeElement)) {
      activeElement?.blur();
    }
    expandedPaneRef.current?.toggleAttribute('inert', !isOpen);
    collapsedRailRef.current?.toggleAttribute('inert', isOpen);
    if (isDrawer) return;

    if (closing && transferToggleFocus.current) {
      expandToggleRef.current?.focus({ preventScroll: true });
    } else if (opening && transferToggleFocus.current) {
      closeDrawerRef.current?.focus({ preventScroll: true });
    }
    transferToggleFocus.current = false;
  }, [isDrawer, isOpen, targetDocument]);

  React.useLayoutEffect(() => {
    if (isSearching || !restoreSearchFocus.current) return;
    restoreSearchFocus.current = false;
    if (isOpen) searchButtonRef.current?.focus({ preventScroll: true });
  }, [isOpen, isSearching]);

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
                 duration-300 ease-[var(--ease-out-expo)] ${isResizingSidebar ? 'transition-none' : 'transition-transform lg:transition-[width]'} transform-gpu
                 absolute lg:relative top-0 left-0 z-50
                 overflow-hidden
                 ${isOpen ? 'lg:w-(--sidebar-expanded-width) translate-x-0' : 'lg:w-14 -translate-x-full lg:translate-x-0'}
                 border-r border-[color-mix(in_srgb,var(--theme-border-secondary)_72%,transparent)] shadow-[1px_0_0_color-mix(in_srgb,var(--theme-text-primary)_3%,transparent)]`}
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
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
            event.stopPropagation();
            return;
          }
          if (isSearching) {
            event.preventDefault();
            handleDismissSearch();
          }
        }}
        className={`w-full lg:w-(--sidebar-expanded-width) h-full flex flex-col shrink-0 lg:absolute lg:inset-0 transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-100 pointer-events-none lg:opacity-0'
        }`}
      >
        <SidebarItemContext.Provider value={sessionItemSharedProps}>
          <SidebarHeader
            isOpen={isOpen}
            onToggle={handleToggleClick}
            onOpenSettingsModal={onOpenSettingsModal}
            toggleRef={closeDrawerRef}
            themeId={themeId}
            brandHref={brandHref}
            onBrandClick={onBrandClick}
          />
          <SidebarActions
            onNewChat={onNewChat}
            onCloseSidebar={onAutoClose}
            onAddNewGroup={handleAddNewGroup}
            isSearching={isSearching}
            onOpenSearch={openSearch}
            onCloseSearch={handleDismissSearch}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchInputRef={searchInputRef}
            searchButtonRef={searchButtonRef}
            newChatShortcut={newChatShortcut}
            searchChatsShortcut={searchChatsShortcut}
            activeSessionId={activeSessionId}
            displayMode={displayMode}
            onDisplayModeChange={onDisplayModeChange}
          >
            <div
              ref={scrollContainerRef}
              className="min-h-0 flex-1 cursor-ew-resize overflow-y-auto overscroll-contain px-3 pt-1 pb-2 quiet-scrollbar custom-scrollbar"
              onClick={handleEmptySpaceClick}
              onDragOver={handleScrollContainerDragOver}
              onDrop={stopEdgeScroll}
              onDragLeave={stopEdgeScroll}
              onDragEnd={stopEdgeScroll}
            >
              {hasSearchQuery ? (
                filteredSessions.length > 0 ? (
                  <div className="cursor-auto">
                    <SessionListGroup
                      sessions={filteredSessions}
                      label={t('historySearchResults')}
                      animateExits={false}
                      listKey="history-search-results"
                    />
                  </div>
                ) : (
                  <div
                    role="status"
                    className="mx-auto flex cursor-auto flex-col items-center px-4 py-8 text-center text-[var(--theme-text-secondary)]"
                  >
                    <span className="mb-3 grid size-9 place-items-center rounded-full bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-tertiary)]">
                      {searchPending ? (
                        <Loader2 size={17} strokeWidth={2} className="motion-safe:animate-spin" aria-hidden="true" />
                      ) : (
                        <SearchX size={17} strokeWidth={2} aria-hidden="true" />
                      )}
                    </span>
                    <p className="text-body-sm font-medium text-[var(--theme-text-primary)]">
                      {t(searchPending ? 'historySearching' : 'historySearchNoResults')}
                    </p>
                    {!searchPending && (
                      <p className="mt-1 line-clamp-2 max-w-full break-words text-xs text-[var(--theme-text-tertiary)]">
                        “{trimmedSearchQuery}”
                      </p>
                    )}
                    {!searchPending && (
                      <button
                        type="button"
                        onClick={handleDismissSearch}
                        className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-2.5 text-xs font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] [@media(hover:none)]:min-h-10"
                      >
                        <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                        {t('historySearchClearAria')}
                      </button>
                    )}
                  </div>
                )
              ) : sessions.length === 0 && (displayMode === 'time' || groups.length === 0) ? (
                <div
                  role="status"
                  className="mx-auto flex cursor-auto flex-col items-center px-4 py-8 text-center text-[var(--theme-text-secondary)]"
                >
                  <span className="mb-3 grid size-9 place-items-center rounded-full bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-tertiary)]">
                    <Inbox size={17} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <p className="text-body-sm font-medium text-[var(--theme-text-primary)]">{t('historyEmpty')}</p>
                </div>
              ) : displayMode === 'time' ? (
                <div className="rounded-lg min-h-[50px] cursor-auto">
                  {categorizedTimeModePinned.length > 0 && (
                    <SessionListGroup
                      title={t('historyPinned')}
                      sessions={categorizedTimeModePinned}
                      variant="pinned"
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
                      ? 'bg-[color-mix(in_srgb,var(--theme-bg-accent)_8%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--theme-bg-accent)_45%,transparent)] ring-inset'
                      : ''
                  }`}
                >
                  {sortedGroups.length > 0 && (
                    <React.Suspense fallback={<div className="h-9" role="status" aria-label={t('loading')} />}>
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
                    </React.Suspense>
                  )}

                  {pinnedUngrouped.length > 0 && (
                    <SessionListGroup
                      title={t('historyPinned')}
                      sessions={pinnedUngrouped}
                      variant="pinned"
                      isDragging={isDragging}
                    />
                  )}

                  <SessionListGroup sessions={unpinnedUngroupedSessions} isDragging={isDragging} />
                </div>
              )}
            </div>
          </SidebarActions>
          <div className="mx-3 shrink-0 py-2 [@media(max-height:480px)]:hidden">
            <button type="button" onClick={onOpenSettingsModal} className={`${SIDEBAR_SECONDARY_ACTION_CLASS} pt-1.5`}>
              <Settings size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              <span>{t('settingsTitle')}</span>
            </button>
          </div>
        </SidebarItemContext.Provider>
      </div>

      <nav
        ref={collapsedRailRef}
        aria-hidden={isOpen}
        aria-label={t('sidebarPrimaryNavigation')}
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
          onMiniSearchClick={openSearch}
          searchChatsShortcut={searchChatsShortcut}
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={handleSessionSelect}
          onOpenSettingsModal={onOpenSettingsModal}
        />
      </nav>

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
