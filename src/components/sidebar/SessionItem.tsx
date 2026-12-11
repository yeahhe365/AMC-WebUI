import React, { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Folder, Pin, PinOff, MoreHorizontal } from 'lucide-react';
import { type ChatGroup, type SavedChatSession } from '@/types';
import { SessionItemMenu } from './SessionItemMenu';
import { SessionItemContextMenu } from './SessionItemContextMenu';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/shared/DropdownMenu';
import { ContextMenu, ContextMenuTrigger } from '@/components/shared/ContextMenu';
import { InlineRenameInput } from './InlineRenameInput';
import { LoadingDots } from '@/components/shared/LoadingDots';
import { useChatStore } from '@/stores/chatStore';
import { SESSION_DRAG_TYPE, isSessionDrag, resolveDropPosition } from './sidebarDragTypes';
import { Z_INDEX_TOPMOST_OVERLAY } from '@/constants/layout';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { useSidebarItemContext, type SidebarItemContextValue } from './SidebarItemContext';
import { formatRelativeTime, formatDateTime } from '@/utils/relativeTime';
import { useTitleMarquee } from './useTitleMarquee';
import { HoverCard } from '@/components/shared/HoverCard';
import { SearchHighlight } from '@/utils/searchHighlight';
import { extractSearchSnippet } from '@/utils/chat/searchSnippet';
import { SIDEBAR_DRAFT_LABEL_CLASS } from './sidebarStyles';
import { useSidebarDraftPreview } from './useSidebarDraftPreview';
import { HiddenSessionTitle } from './HiddenSessionTitle';

export interface SessionItemProps extends Partial<SidebarItemContextValue> {
  session: SavedChatSession;
}

const RIGHT_CLICK_MENU_FEEDBACK_MS = 200;
const SEARCH_MATCH_CLASS = 'rounded-sm bg-[var(--theme-bg-accent)]/20 text-[var(--theme-text-primary)]';
const SESSION_ACTION_CLASS = `grid size-8 cursor-pointer place-items-center rounded-md text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-primary)] hover:text-[var(--theme-text-primary)] [@media(hover:none)]:size-10 ${FOCUS_VISIBLE_RING_INSET_CLASS}`;
const EMPTY_SET = new Set<string>();
const EMPTY_GROUPS: ChatGroup[] = [];
const NOOP = () => {};
const FALLBACK_INPUT_REF: RefObject<HTMLInputElement | null> = { current: null };
const FALLBACK_MENU_REF: RefObject<HTMLDivElement | null> = { current: null };

export const SessionItem: React.FC<SessionItemProps> = (props) => {
  const { t } = useI18n();
  const context = useSidebarItemContext();

  const session = props.session;
  const activeSessionId =
    props.activeSessionId !== undefined ? props.activeSessionId : (context?.activeSessionId ?? null);
  const editingItem = props.editingItem !== undefined ? props.editingItem : (context?.editingItem ?? null);
  const activeMenu = props.activeMenu !== undefined ? props.activeMenu : (context?.activeMenu ?? null);
  const loadingSessionIds = props.loadingSessionIds ?? context?.loadingSessionIds ?? EMPTY_SET;
  const generatingTitleSessionIds = props.generatingTitleSessionIds ?? context?.generatingTitleSessionIds ?? EMPTY_SET;
  const newlyTitledSessionIds = props.newlyTitledSessionIds ?? context?.newlyTitledSessionIds ?? EMPTY_SET;
  const groups = props.groups ?? context?.groups ?? EMPTY_GROUPS;
  const editInputRef = props.editInputRef ?? context?.editInputRef ?? FALLBACK_INPUT_REF;
  const menuRef = props.menuRef ?? context?.menuRef ?? FALLBACK_MENU_REF;
  const onSelectSession = props.onSelectSession ?? context?.onSelectSession ?? NOOP;
  const onTogglePinSession = props.onTogglePinSession ?? context?.onTogglePinSession ?? NOOP;
  const onDeleteSession = props.onDeleteSession ?? context?.onDeleteSession ?? NOOP;
  const onDuplicateSession = props.onDuplicateSession ?? context?.onDuplicateSession ?? NOOP;
  const onOpenExportModal = props.onOpenExportModal ?? context?.onOpenExportModal ?? NOOP;
  const onMoveSessionToGroup = props.onMoveSessionToGroup ?? context?.onMoveSessionToGroup ?? NOOP;
  const onRegenerateTitleSession = props.onRegenerateTitleSession ?? context?.onRegenerateTitleSession;
  const handleStartEdit = props.handleStartEdit ?? context?.handleStartEdit ?? NOOP;
  const handleRenameConfirm = props.handleRenameConfirm ?? context?.handleRenameConfirm ?? NOOP;
  const handleRenameKeyDown = props.handleRenameKeyDown ?? context?.handleRenameKeyDown ?? NOOP;
  const setEditingItem = props.setEditingItem ?? context?.setEditingItem ?? NOOP;
  const setActiveMenu = props.setActiveMenu ?? context?.setActiveMenu ?? NOOP;
  const draggingSessionId =
    props.draggingSessionId !== undefined ? props.draggingSessionId : (context?.draggingSessionId ?? null);
  const draggingGroupId =
    props.draggingGroupId !== undefined ? props.draggingGroupId : (context?.draggingGroupId ?? null);
  const dropIndicator = props.dropIndicator !== undefined ? props.dropIndicator : (context?.dropIndicator ?? null);
  const onSessionDragStart = props.onSessionDragStart ?? context?.onSessionDragStart ?? NOOP;
  const onSessionDragEnd = props.onSessionDragEnd ?? context?.onSessionDragEnd ?? NOOP;
  const onSessionDragOver = props.onSessionDragOver ?? context?.onSessionDragOver;
  const onSessionDropIndicatorClear = props.onSessionDropIndicatorClear ?? context?.onSessionDropIndicatorClear;
  const onReorderSession = props.onReorderSession ?? context?.onReorderSession;
  const disableNativeDrag =
    props.disableNativeDrag !== undefined ? props.disableNativeDrag : (context?.disableNativeDrag ?? false);
  const isActiveSession = session.id === activeSessionId;
  const isSelected = isActiveSession && (props.showCurrentSession ?? context?.showCurrentSession ?? true);
  const isTitleHidden = !isSelected && (props.privacyEnabled ?? context?.privacyEnabled ?? false);
  const searchQuery = props.searchQuery !== undefined ? props.searchQuery : (context?.searchQuery ?? '');
  const isSearchActive = Boolean(searchQuery && searchQuery.trim().length > 0);
  const searchDetailsId = useId();
  const searchMatches = props.searchMatches ?? context?.searchMatches;
  const searchSnippet =
    isSearchActive && !isTitleHidden
      ? (searchMatches?.get(session.id) ?? extractSearchSnippet(session.messages, searchQuery))
      : null;
  const searchDescription = isSearchActive
    ? [`${searchDetailsId}-group`, `${searchDetailsId}-time`, searchSnippet && `${searchDetailsId}-excerpt`]
        .filter(Boolean)
        .join(' ')
    : undefined;

  const [isRightClickAnimating, setIsRightClickAnimating] = useState(false);
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const isActive = activeMenu === session.id;
  const isBeingDragged = draggingSessionId === session.id;
  const completedOutcome = useChatStore((state) => state.completedSessions[session.id]);
  const activeMessages = useChatStore((state) => state.activeMessages);
  const titleRef = useRef<HTMLSpanElement>(null);
  const marquee = useTitleMarquee(titleRef);
  const isGeneratingTitle = generatingTitleSessionIds.has(session.id);
  const isLoading = loadingSessionIds.has(session.id);

  const isBlank = React.useMemo(() => {
    if (session.blank !== undefined) {
      if (!session.blank) return false;
      if (session.id === activeSessionId && activeMessages && activeMessages.some((m) => !m.isInternalToolMessage)) {
        return false;
      }
      return true;
    }
    const isNewChatTitle = session.title === 'New Chat' || session.titleSource === 'default';
    if (!isNewChatTitle) return false;

    if (session.id === activeSessionId) {
      return !activeMessages || activeMessages.length === 0 || !activeMessages.some((m) => !m.isInternalToolMessage);
    }
    return (
      !session.messages || session.messages.length === 0 || !session.messages.some((m) => !m.isInternalToolMessage)
    );
  }, [
    session.blank,
    session.title,
    session.titleSource,
    session.id,
    activeSessionId,
    activeMessages,
    session.messages,
  ]);
  const draftPreview = useSidebarDraftPreview(isBlank && !isTitleHidden ? session.id : null);
  const sessionTitle = session.title === 'New Chat' ? t(isBlank ? 'historyBlankChatTitle' : 'newChat') : session.title;
  const displayTitle = draftPreview && session.title === 'New Chat' ? draftPreview : sessionTitle;
  const hasSessionActions = !isBlank && !isGeneratingTitle;

  const startRenameFromMenu = () => {
    handleStartEdit(session);
    setActiveMenu(null);
  };

  const dragLifecycleRef = useRef({ isBeingDragged, onSessionDragEnd });

  useEffect(() => {
    dragLifecycleRef.current = { isBeingDragged, onSessionDragEnd };
  }, [isBeingDragged, onSessionDragEnd]);

  // 兜底：承载“被拖动”样式的那一行如果在拖动途中被卸载（虚拟列表回收、筛选、删除……），
  // 浏览器就不会再派发 dragend，拖拽状态会永久卡住（表现为该行一直灰着直到刷新）。
  // 卸载即收尾，保证状态不可能活得比它所装饰的行更久。
  useEffect(
    () => () => {
      if (dragLifecycleRef.current.isBeingDragged) {
        dragLifecycleRef.current.onSessionDragEnd();
      }
    },
    [],
  );

  // A slight pointer move (< 10px) while pressing is a jittery click, not a
  // drag. Native HTML5 drag has a ~5px threshold, so a 6px wiggle triggers
  // dragstart/end but never fires click. Treat such a micro-drag as a click so
  // the session still activates, without disturbing real drag-to-group.
  const isMicroDrag = (event: React.DragEvent<HTMLAnchorElement>) => {
    const start = dragStartRef.current;
    if (!start) return false;
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10 && event.timeStamp - start.t < 500;
  };

  // During a double-click the second press-and-release is also a micro-drag
  // (same spot, < 500ms). Recognising it by timestamp lets the dblclick reach
  // the title (browser skips dblclick once a drag fires) and keeps the second
  // release from activating the session on top of the rename.
  const isDoubleClickDrag = (event: React.MouseEvent<HTMLAnchorElement> | React.DragEvent<HTMLAnchorElement>) => {
    const start = dragStartRef.current;
    if (!start) return false;
    return event.timeStamp - start.t < 500 && start.x === event.clientX && start.y === event.clientY;
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    setIsRightClickAnimating(true);
    setTimeout(() => setIsRightClickAnimating(false), RIGHT_CLICK_MENU_FEEDBACK_MS);
  };

  const handleDragStart = (event: React.DragEvent<HTMLAnchorElement>) => {
    dragStartRef.current = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    event.dataTransfer.setData(SESSION_DRAG_TYPE, session.id);
    event.dataTransfer.setData('text/plain', session.id);
    event.dataTransfer.effectAllowed = 'move';
    onSessionDragStart(session.id);

    // Cherry-style overlay: subtle border + stronger shadow so ghost floats above recessed buckets.
    const ghost = document.createElement('div');
    ghost.className = `fixed top-0 left-0 ${Z_INDEX_TOPMOST_OVERLAY} pointer-events-none flex items-center gap-2 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-3 py-2 text-sm font-medium text-[var(--theme-text-primary)] shadow-xl`;
    if (session.isPinned) {
      const pinIcon = document.createElement('span');
      pinIcon.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z"/></svg>';
      ghost.appendChild(pinIcon);
    }
    const label = document.createElement('span');
    label.textContent = isTitleHidden ? t('historyHiddenChatTitle') : displayTitle;
    ghost.appendChild(label);
    document.body.appendChild(ghost);

    event.dataTransfer.setDragImage(ghost, 12, 12);

    // A drop landing outside the app never fires onDragEnd, so schedule the
    // removal here regardless.
    window.setTimeout(() => ghost.remove(), 0);
  };

  const handleDragEnd = (event: React.DragEvent<HTMLAnchorElement>) => {
    if (isDoubleClickDrag(event)) {
      // 双击的第二下被浏览器当成拖拽，点击已被吞掉 —— 此处不放行选中，
      // 让 dblclick 专心进入重命名。
      dragStartRef.current = null;
    } else if (isMicroDrag(event)) {
      dragStartRef.current = null;
      useChatStore.getState().markSessionViewed(session.id);
      onSelectSession(session.id);
    }
    onSessionDragEnd();
  };

  const handleItemDrop = (event: React.DragEvent) => {
    onSessionDropIndicatorClear?.();
    if (!isSessionDrag(event)) return;
    event.preventDefault();
    event.stopPropagation();
    // drop 就是这次拖拽的终点。浏览器不保证随后一定派发 dragend（源节点已被卸载时就不会），
    // 所以在这里主动收尾，别把“被拖动”的变暗样式留给下一次刷新去清。
    onSessionDragEnd();
    const draggedId = event.dataTransfer.getData(SESSION_DRAG_TYPE) || event.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === session.id) return;
    onReorderSession?.(draggedId, session.id, resolveDropPosition(event));
  };

  const showBefore = dropIndicator?.id === session.id && dropIndicator.position === 'before';
  const showAfter = dropIndicator?.id === session.id && dropIndicator.position === 'after';
  const showPinHint = !!dropIndicator?.willPin && dropIndicator.id === session.id;
  const isBlockedByGroupDrag = !!draggingGroupId;
  const isEditing = !isTitleHidden && editingItem?.type === 'session' && editingItem.id === session.id;
  const groupName = groups.find((group) => group.id === session.groupId)?.title || t('historyMoveToUngrouped');
  const relativeTime =
    isSearchActive || (hasSessionActions && !isLoading) ? formatRelativeTime(session.timestamp, t) : '';
  const dateTime = formatDateTime(session.timestamp);

  const hoverCardContent = !isTitleHidden && (
    <div className="flex flex-col gap-2 min-w-[220px] max-w-[290px]">
      <div className="font-semibold text-sm leading-snug break-words text-[var(--theme-text-primary)]">
        {displayTitle}
      </div>
      <div className="flex items-center justify-between text-xs text-[var(--theme-text-secondary)] border-t border-[var(--theme-border-secondary)]/70 pt-2 mt-0.5">
        <span className="truncate max-w-[130px]">{groupName}</span>
        <span className="shrink-0">{dateTime}</span>
      </div>
      <div className="text-[11px] text-[var(--theme-text-link)] opacity-90 pt-0.5 text-right font-medium">
        {t('historyCopyTitleAction')}
      </div>
    </div>
  );

  return (
    <ContextMenu
      onOpenChange={(open) => {
        if (isBlank) return;
        setIsContextMenuOpen(open);
        if (open) {
          setIsRightClickAnimating(true);
          setTimeout(() => setIsRightClickAnimating(false), RIGHT_CLICK_MENU_FEEDBACK_MS);
          if (activeMenu === session.id) {
            setActiveMenu(null);
          }
        }
      }}
    >
      <ContextMenuTrigger asChild disabled={isBlank}>
        <li
          ref={isSelected ? context?.revealSearchSelection : undefined}
          data-row-key={`session:${session.id}`}
          onContextMenu={isBlank ? (event) => event.preventDefault() : handleContextMenu}
          onDragOver={
            disableNativeDrag
              ? undefined
              : onSessionDragOver
                ? (event) => onSessionDragOver(event, session.id)
                : undefined
          }
          onDragLeave={disableNativeDrag ? undefined : onSessionDropIndicatorClear}
          onDrop={disableNativeDrag ? undefined : handleItemDrop}
          data-selected={isSelected ? 'true' : undefined}
          className={`group relative my-0.5 list-none rounded-lg transition-colors duration-150 ease-out ${
            isSelected || isRightClickAnimating || isContextMenuOpen
              ? 'bg-[var(--theme-bg-tertiary)]'
              : 'hover:bg-[var(--theme-bg-tertiary)]/65'
          } ${newlyTitledSessionIds.has(session.id) ? 'title-update-animate' : ''} ${isSelected || isActive || isContextMenuOpen ? 'z-20' : ''} ${isBlockedByGroupDrag ? 'opacity-50 pointer-events-none' : ''}`}
        >
          {showBefore && (
            <div className="absolute -top-[1px] left-1 right-1 h-0.5 rounded-full bg-[var(--theme-bg-accent)] shadow-[0_0_8px_var(--theme-bg-accent)] pointer-events-none z-10 animate-in fade-in duration-100 flex items-center">
              <div className="h-1.5 w-1.5 -ml-0.5 rounded-full bg-[var(--theme-bg-accent)] shadow-[0_0_6px_var(--theme-bg-accent)]" />
            </div>
          )}
          {showAfter && (
            <div className="absolute -bottom-[1px] left-1 right-1 h-0.5 rounded-full bg-[var(--theme-bg-accent)] shadow-[0_0_8px_var(--theme-bg-accent)] pointer-events-none z-10 animate-in fade-in duration-100 flex items-center">
              <div className="h-1.5 w-1.5 -ml-0.5 rounded-full bg-[var(--theme-bg-accent)] shadow-[0_0_6px_var(--theme-bg-accent)]" />
            </div>
          )}
          {showPinHint && (showBefore || showAfter) && (
            <div className="pointer-events-none absolute right-1 top-0 z-10 flex items-center gap-1 rounded-md bg-[var(--theme-bg-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-bg-primary)] shadow-sm">
              <Pin size={10} strokeWidth={2.4} />
              <span>{t('historyDropToPin')}</span>
            </div>
          )}
          <div
            className={`relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-0.5 rounded-lg pr-1 text-sm leading-snug transition-colors ${
              isBeingDragged
                ? 'opacity-35 scale-[0.98] border border-dashed border-[var(--theme-border-focus)]/60 bg-[var(--theme-bg-tertiary)]/40 shadow-xs'
                : ''
            } ${isBlockedByGroupDrag ? 'opacity-40' : ''}`}
          >
            {isEditing ? (
              <div className="col-span-2 py-1.5 pl-2.5">
                <InlineRenameInput
                  editInputRef={editInputRef}
                  title={editingItem.title}
                  onTitleChange={(event) => setEditingItem({ ...editingItem, title: event.target.value })}
                  onBlur={handleRenameConfirm}
                  onKeyDown={handleRenameKeyDown}
                  className="w-full rounded-md border border-[var(--theme-border-focus)] bg-transparent px-1 py-0 text-[13px]"
                />
              </div>
            ) : (
              <HoverCard
                anchor={
                  <a
                    href={`/chat/${session.id}`}
                    draggable={!disableNativeDrag}
                    onDragStart={disableNativeDrag ? undefined : handleDragStart}
                    onDragEnd={disableNativeDrag ? undefined : handleDragEnd}
                    onPointerEnter={isSearchActive || isTitleHidden ? undefined : marquee.onPointerEnter}
                    onPointerLeave={isSearchActive ? undefined : marquee.onPointerLeave}
                    onClick={(event) => {
                      if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
                        event.preventDefault();
                        if (event.detail > 1) {
                          // 双击的第二下：只进 onDoubleClick（重命名），不再重复选中。
                          return;
                        }
                        // 双击第一下会先触发一次 micro-drag，click 被吞掉；这里不能把它
                        // 当成普通单击放行，否则双击后会话仍被选中一次。跳过它，让第二下
                        // 的 dblclick 专心处理。
                        if (isDoubleClickDrag(event)) {
                          return;
                        }
                        useChatStore.getState().markSessionViewed(session.id);
                        onSelectSession(session.id);
                      }
                    }}
                    onDoubleClick={(event) => {
                      if (isBlank || isTitleHidden) return;
                      event.preventDefault();
                      event.stopPropagation();
                      handleStartEdit(session);
                    }}
                    // Stretch the link under the passive status area. Action buttons sit above it.
                    className={`flex min-h-9 w-full min-w-0 cursor-pointer items-center pr-1 pl-2.5 text-inherit no-underline outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[var(--theme-border-focus)] [@media(hover:none)]:min-h-11 ${isSearchActive ? 'py-2.5' : 'py-1.5'}`}
                    aria-current={isSelected ? 'page' : undefined}
                    aria-labelledby={isSearchActive ? `${searchDetailsId}-title` : undefined}
                    aria-describedby={searchDescription}
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div
                        id={isSearchActive ? `${searchDetailsId}-title` : undefined}
                        className="flex items-center min-w-0"
                      >
                        {isTitleHidden ? (
                          <HiddenSessionTitle />
                        ) : (
                          <>
                            <span
                              ref={titleRef}
                              title={draftPreview ? displayTitle : undefined}
                              className={`${isBlank && !isSelected ? 'text-[var(--theme-text-secondary)]' : 'text-[var(--theme-text-primary)]'} ${isSelected || isSearchActive ? 'font-medium' : ''} ${isSearchActive ? 'line-clamp-2 wrap-anywhere' : 'truncate marquee-title [@media(hover:none)]:line-clamp-2 [@media(hover:none)]:whitespace-normal [@media(hover:none)]:wrap-anywhere'}`}
                            >
                              {isGeneratingTitle ? (
                                <div className="flex items-center gap-2 text-xs text-[var(--theme-text-secondary)]">
                                  <LoadingDots />
                                  <span>{t('generatingTitle')}</span>
                                </div>
                              ) : isSearchActive ? (
                                <SearchHighlight
                                  text={displayTitle}
                                  query={searchQuery}
                                  highlightClassName={SEARCH_MATCH_CLASS}
                                />
                              ) : (
                                displayTitle
                              )}
                            </span>
                            {draftPreview && <span className={SIDEBAR_DRAFT_LABEL_CLASS}>{t('historyDraft')}</span>}
                          </>
                        )}
                      </div>
                      {isSearchActive && (
                        <div className="mt-1 grid gap-1.5 text-[var(--theme-text-secondary)]">
                          <div className="flex items-center gap-1.5 text-[11px] leading-snug">
                            <Folder size={12} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                            <span id={`${searchDetailsId}-group`} className="min-w-0 truncate" title={groupName}>
                              {groupName}
                            </span>
                            <span className="shrink-0" aria-hidden="true">
                              ·
                            </span>
                            <span id={`${searchDetailsId}-time`} className="shrink-0 tabular-nums" title={dateTime}>
                              {relativeTime}
                            </span>
                          </div>
                          {searchSnippet && (
                            <div
                              id={`${searchDetailsId}-excerpt`}
                              title={searchSnippet}
                              className="line-clamp-2 text-xs leading-snug wrap-anywhere"
                            >
                              <SearchHighlight
                                text={searchSnippet}
                                query={searchQuery.replace(/\s+/g, ' ')}
                                highlightClassName={SEARCH_MATCH_CLASS}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </a>
                }
                content={hoverCardContent}
                openDelayMs={800}
                disabled={
                  isTitleHidden ||
                  isBlank ||
                  isActive ||
                  isContextMenuOpen ||
                  isBeingDragged ||
                  isEditing ||
                  isBlockedByGroupDrag
                }
                copyText={isTitleHidden ? undefined : displayTitle}
                copyLabel={t('historyCopyTitleAction')}
                copiedLabel={t('historyTitleCopied')}
              />
            )}
            {!isEditing && (isLoading || hasSessionActions) && (
              <div className={`flex items-center gap-1 ${isSearchActive ? 'mt-1 self-start' : ''}`}>
                {isLoading ? (
                  isActiveSession ? (
                    <span className="pointer-events-none px-1">
                      <LoadingDots />
                    </span>
                  ) : (
                    <span
                      data-testid="session-running-dot"
                      className="pointer-events-none relative mx-1 flex size-2 items-center justify-center"
                      title={t('sessionRunning')}
                      aria-label={t('sessionRunning')}
                    >
                      <span className="absolute inset-0 rounded-full bg-blue-400 opacity-75 motion-safe:animate-ping" />
                      <span className="relative size-full rounded-full bg-blue-500" />
                    </span>
                  )
                ) : hasSessionActions && completedOutcome ? (
                  <span
                    className={`pointer-events-none mx-1 h-2 w-2 rounded-full ${
                      completedOutcome === 'error' ? 'bg-[var(--theme-text-danger)]' : 'bg-[var(--theme-text-success)]'
                    }`}
                    title={t(completedOutcome === 'error' ? 'sessionCompletedWithError' : 'sessionCompleted')}
                    aria-label={t(completedOutcome === 'error' ? 'sessionCompletedWithError' : 'sessionCompleted')}
                  />
                ) : null}
                {hasSessionActions && (
                  <div className="grid grid-cols-[auto_auto] items-center justify-items-end gap-x-0.5 [@media(hover:hover)]:grid-cols-1">
                    {!isLoading && (!isSearchActive || session.isPinned) && (
                      <div
                        data-testid={isSearchActive ? undefined : 'session-relative-time'}
                        className={`pointer-events-none col-start-1 row-start-1 flex min-w-0 items-center gap-1 px-1 select-none [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:duration-150 motion-reduce:transition-none [@media(hover:none)]:px-0 ${
                          isActive || isContextMenuOpen
                            ? '[@media(hover:hover)]:opacity-0'
                            : '[@media(hover:hover)]:group-hover:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-0'
                        }`}
                      >
                        {!isSearchActive && (
                          <span className="max-w-11 truncate text-[11px] tabular-nums text-[var(--theme-text-secondary)] [@media(hover:none)]:sr-only">
                            {relativeTime}
                          </span>
                        )}
                        {session.isPinned && (
                          <span
                            data-testid="session-pinned-indicator"
                            className="inline-flex items-center justify-center text-[var(--theme-text-secondary)]"
                            title={t('historyPinned')}
                            aria-label={t('historyPinned')}
                          >
                            <Pin size={11} strokeWidth={2} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    )}
                    <div
                      className={`relative z-10 col-start-2 row-start-1 flex items-center gap-0.5 transition-opacity duration-150 motion-reduce:transition-none [@media(hover:hover)]:col-start-1 ${
                        isActive || isContextMenuOpen
                          ? ''
                          : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto'
                      }`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        title={session.isPinned ? t('historyUnpin') : t('historyPin')}
                        aria-label={session.isPinned ? t('historyUnpin') : t('historyPin')}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onTogglePinSession(session.id);
                        }}
                        className={`${SESSION_ACTION_CLASS} [@media(hover:none)]:hidden`}
                      >
                        {session.isPinned ? (
                          <PinOff size={14} strokeWidth={1.8} aria-hidden="true" />
                        ) : (
                          <Pin size={14} strokeWidth={1.8} aria-hidden="true" />
                        )}
                      </button>
                      <DropdownMenu
                        open={activeMenu === session.id}
                        onOpenChange={(open) => setActiveMenu(open ? session.id : null)}
                      >
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            title={t('sessionMoreOptions')}
                            aria-label={t('sessionMoreOptions')}
                            className={`${SESSION_ACTION_CLASS} [@media(hover:none)]:size-10`}
                          >
                            <MoreHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <SessionItemMenu
                          session={session}
                          menuRef={menuRef}
                          groups={groups}
                          onMoveSessionToGroup={onMoveSessionToGroup}
                          onStartEdit={isTitleHidden ? undefined : startRenameFromMenu}
                          onTogglePin={() => {
                            onTogglePinSession(session.id);
                            setActiveMenu(null);
                          }}
                          onDuplicate={() => {
                            onDuplicateSession(session.id);
                            setActiveMenu(null);
                          }}
                          onExport={() => {
                            onOpenExportModal(session.id);
                            setActiveMenu(null);
                          }}
                          onDelete={() => {
                            onDeleteSession(session.id);
                            setActiveMenu(null);
                          }}
                          onRegenerateTitle={
                            onRegenerateTitleSession
                              ? () => {
                                  onRegenerateTitleSession(session.id);
                                  setActiveMenu(null);
                                }
                              : undefined
                          }
                          isGeneratingTitle={generatingTitleSessionIds.has(session.id)}
                        />
                      </DropdownMenu>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          {showAfter && (
            <div className="absolute -bottom-[1px] left-1 right-1 h-0.5 rounded-full bg-[var(--theme-bg-accent)] pointer-events-none z-10" />
          )}
        </li>
      </ContextMenuTrigger>
      <SessionItemContextMenu
        session={session}
        groups={groups}
        onMoveSessionToGroup={onMoveSessionToGroup}
        onStartEdit={isTitleHidden ? undefined : startRenameFromMenu}
        onTogglePin={() => {
          onTogglePinSession(session.id);
          setActiveMenu(null);
        }}
        onDuplicate={() => {
          onDuplicateSession(session.id);
          setActiveMenu(null);
        }}
        onExport={() => {
          onOpenExportModal(session.id);
          setActiveMenu(null);
        }}
        onDelete={() => {
          onDeleteSession(session.id);
          setActiveMenu(null);
        }}
        onRegenerateTitle={
          onRegenerateTitleSession
            ? () => {
                onRegenerateTitleSession(session.id);
                setActiveMenu(null);
              }
            : undefined
        }
        isGeneratingTitle={isGeneratingTitle}
      />
    </ContextMenu>
  );
};
