import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import type { SavedChatSession, ChatGroup } from '@/types';
import { useWindowContext } from '@/contexts/WindowContext';

interface UseSidebarRenameAndMenuProps {
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onRenameGroup: (groupId: string, newTitle: string) => void;
}

export const useSidebarRenameAndMenu = ({ onRenameSession, onRenameGroup }: UseSidebarRenameAndMenuProps) => {
  const [editingItem, setEditingItem] = useState<{ type: 'session' | 'group'; id: string; title: string } | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const returnFocusRow = useRef<HTMLElement | null>(null);

  const { document: targetDocument, window: targetWindow } = useWindowContext();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (
        target?.closest?.('[data-radix-menu-content]') ||
        target?.closest?.('[data-radix-popper-content-wrapper]') ||
        target?.closest?.('[role="menu"]') ||
        target?.closest?.('[role="menuitem"]')
      ) {
        return;
      }
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
      }
    };
    if (activeMenu) {
      targetDocument.addEventListener('mousedown', handleClickOutside);
    }
    return () => targetDocument.removeEventListener('mousedown', handleClickOutside);
  }, [activeMenu, targetDocument]);

  useEffect(() => {
    if (!editingItem?.id) return;
    const focusInput = () => editInputRef.current?.focus();
    focusInput();
    // A closing menu may restore focus to its trigger after the input mounts.
    const frameId = targetWindow.requestAnimationFrame(focusInput);
    return () => targetWindow.cancelAnimationFrame(frameId);
  }, [editingItem?.id, editingItem?.type, targetWindow]);

  const handleStartEdit = useCallback((type: 'session' | 'group', item: SavedChatSession | ChatGroup) => {
    const title = 'title' in item ? item.title : '';
    setEditingItem({ type, id: item.id, title });
    setActiveMenu(null);
  }, []);

  const handleRenameConfirm = useCallback(() => {
    if (!editingItem || !editingItem.title.trim()) {
      setEditingItem(null);
      return;
    }
    if (editingItem.type === 'session') {
      onRenameSession(editingItem.id, editingItem.title.trim());
    } else if (editingItem.type === 'group') {
      onRenameGroup(editingItem.id, editingItem.title.trim());
    }
    setEditingItem(null);
  }, [editingItem, onRenameGroup, onRenameSession]);

  const handleRenameCancel = useCallback(() => {
    setEditingItem(null);
  }, []);

  useLayoutEffect(() => {
    const row = returnFocusRow.current;
    if (!row || editingItem) return;
    returnFocusRow.current = null;
    // Session rows restore focus to their link. Group rows are <summary>
    // elements: focusing one right after the confirming Enter turns that
    // Enter into a summary activation and expands the group again.
    if (!row.matches('summary')) row.querySelector('a')?.focus({ preventScroll: true });
  }, [editingItem]);

  const handleRenameKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
      event.preventDefault();
      returnFocusRow.current = event.currentTarget.closest('summary, [data-row-key]');
      if (event.key === 'Enter') handleRenameConfirm();
      else handleRenameCancel();
    },
    [handleRenameCancel, handleRenameConfirm],
  );

  return {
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
  };
};
