import { createContext, useContext, type RefCallback, type RefObject } from 'react';
import type { ChatGroup, SavedChatSession } from '@/types';

export interface SidebarItemContextValue {
  activeSessionId: string | null;
  showCurrentSession?: boolean;
  privacyEnabled?: boolean;
  editingItem: { type: 'session' | 'group'; id: string; title: string } | null;
  activeMenu: string | null;
  loadingSessionIds: Set<string>;
  generatingTitleSessionIds: Set<string>;
  newlyTitledSessionIds: ReadonlySet<string>;
  groups: ChatGroup[];
  editInputRef: RefObject<HTMLInputElement | null>;
  menuRef: RefObject<HTMLDivElement | null>;
  onSelectSession: (sessionId: string) => void;
  revealSearchSelection?: RefCallback<HTMLLIElement>;
  onTogglePinSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onDuplicateSession: (sessionId: string) => void;
  onOpenExportModal: (sessionId?: string) => void | Promise<void>;
  onMoveSessionToGroup: (sessionId: string, groupId: string | null) => void;
  onRegenerateTitleSession?: (sessionId: string) => void;
  handleStartEdit: (item: SavedChatSession) => void;
  handleRenameConfirm: () => void;
  handleRenameKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  setEditingItem: (item: { type: 'session' | 'group'; id: string; title: string } | null) => void;
  setActiveMenu: (id: string | null) => void;
  setDragOverId: (id: string | null) => void;
  draggingSessionId: string | null;
  draggingGroupId?: string | null;
  dropIndicator?: { id: string; position: 'before' | 'after'; willPin?: boolean } | null;
  onSessionDragStart: (sessionId: string) => void;
  onSessionDragEnd: () => void;
  onSessionDragOver?: (event: React.DragEvent, sessionId: string) => void;
  onSessionDropIndicatorClear?: () => void;
  onReorderSession?: (activeId: string, overId: string, position: 'before' | 'after') => void;
  /** 时间视图和搜索结果暂不支持拖动排序。 */
  disableNativeDrag?: boolean;
  /** 侧边栏实际滚动父容器引用，供虚拟列表首帧直接使用以消除多轮渲染。 */
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
  searchQuery?: string;
  searchMatches?: ReadonlyMap<string, string | null>;
}

export const SidebarItemContext = createContext<SidebarItemContextValue | null>(null);

export const useSidebarItemContext = (): SidebarItemContextValue | null => {
  return useContext(SidebarItemContext);
};
