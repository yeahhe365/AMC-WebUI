import { useCallback } from 'react';
import type { ChatSearchTarget } from '@/stores/chatStore';
import type { SavedChatSession, ChatGroup } from '@/types';
import { useWindowContext } from '@/contexts/WindowContext';
import { useI18n } from '@/contexts/I18nContext';
import { HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX } from '@/constants/layout';
import type { HistoryDisplayMode } from '@/stores/uiStore';
import { useSidebarRenameAndMenu } from './useSidebarRenameAndMenu';
import { useSidebarDragAndDrop } from './useSidebarDragAndDrop';
import { useSidebarAutoTitle } from './useSidebarAutoTitle';
import { useSidebarSearchAndFilter } from './useSidebarSearchAndFilter';

export type { HistoryDisplayMode };

interface UseHistorySidebarLogicProps {
  isOpen: boolean;
  onToggle: () => void;
  onAutoClose: () => void;
  sessions: SavedChatSession[];
  groups: ChatGroup[];
  generatingTitleSessionIds: Set<string>;
  displayMode?: HistoryDisplayMode;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onRenameGroup: (groupId: string, newTitle: string) => void;
  onMoveSessionToGroup: (sessionId: string, groupId: string | null, placement?: 'top' | 'end') => void;
  onSelectSession: (sessionId: string, searchTarget?: ChatSearchTarget) => void;
  onRegenerateTitleSession?: (sessionId: string) => void | Promise<void>;
}

export const useHistorySidebarLogic = ({
  isOpen,
  onToggle,
  onAutoClose,
  sessions,
  groups,
  generatingTitleSessionIds,
  displayMode = 'group',
  onRenameSession,
  onRenameGroup,
  onMoveSessionToGroup,
  onSelectSession,
  onRegenerateTitleSession: onRegenerateTitleSessionProp,
}: UseHistorySidebarLogicProps) => {
  const { t, language } = useI18n();
  const { window: targetWindow } = useWindowContext();

  const {
    editingItem,
    setEditingItem,
    activeMenu,
    setActiveMenu,
    menuRef,
    editInputRef,
    handleStartEdit,
    handleRenameConfirm,
    handleRenameCancel,
    handleRenameKeyDown,
  } = useSidebarRenameAndMenu({
    onRenameSession,
    onRenameGroup,
  });

  const {
    dragOverId,
    setDragOverId,
    draggingSessionId,
    setDraggingSessionId,
    draggingGroupId,
    setDraggingGroupId,
    sessionDropIndicator,
    groupDropIndicator,
    isDragging,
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
  } = useSidebarDragAndDrop({
    sessions,
    onMoveSessionToGroup,
  });

  const { newlyTitledSessionIds, handleRegenerateTitle } = useSidebarAutoTitle({
    sessions,
    generatingTitleSessionIds,
    language,
    t,
    onRegenerateTitleSessionProp,
  });

  const {
    searchQuery,
    searchMatches,
    searchPending,
    setSearchQuery,
    isSearching,
    openSearch,
    closeSearch,
    searchInputRef,
    filteredSessions,
    sessionsByGroupId,
    sortedGroups,
    categorizedUngroupedSessions,
    unpinnedUngroupedSessions,
    categorizedTimeModePinned,
  } = useSidebarSearchAndFilter({
    isOpen,
    onToggle,
    sessions,
    groups,
    displayMode,
    language,
    t,
  });

  const handleEmptySpaceClick = useCallback(
    (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) {
        onToggle();
      }
    },
    [onToggle],
  );

  const handleSessionSelect = useCallback(
    (sessionId: string, searchTarget?: ChatSearchTarget) => {
      if (searchTarget) onSelectSession(sessionId, searchTarget);
      else onSelectSession(sessionId);
      if (targetWindow.innerWidth < HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX) {
        onAutoClose();
      }
    },
    [onAutoClose, onSelectSession, targetWindow],
  );

  return {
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
    setDraggingSessionId,
    draggingGroupId,
    setDraggingGroupId,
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
    handleRenameCancel,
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
  };
};
