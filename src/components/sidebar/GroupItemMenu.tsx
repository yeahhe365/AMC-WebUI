import React, { useRef, type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { MessageSquarePlus, SquarePen, Trash2, Eraser } from 'lucide-react';
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/shared/DropdownMenu';
import { SIDEBAR_MENU_CLASS } from './sidebarStyles';

export interface GroupItemMenuProps {
  menuRef?: RefObject<HTMLDivElement | null>;
  onNewChat: () => void;
  onStartEdit: () => void;
  onDelete: () => void;
  onClear?: () => void;
  hasSessions?: boolean;
}

export const GroupItemMenu: React.FC<GroupItemMenuProps> = ({
  menuRef,
  onNewChat,
  onStartEdit,
  onDelete,
  onClear,
  hasSessions = true,
}) => {
  const { t } = useI18n();
  const isStartingEdit = useRef(false);

  return (
    <DropdownMenuContent
      ref={menuRef}
      align="end"
      sideOffset={4}
      className={`${SIDEBAR_MENU_CLASS} w-48 p-1`}
      onClick={(event) => event.stopPropagation()}
      onCloseAutoFocus={(event) => {
        if (isStartingEdit.current) {
          // 菜单实例随关闭卸载，不重置标记：重复的关闭回调也不能把焦点抢回触发按钮
          event.preventDefault();
        }
      }}
    >
      <DropdownMenuItem onClick={onNewChat} className="[@media(hover:none)]:min-h-10">
        <MessageSquarePlus size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span className="truncate">{t('historyNewChatInGroup')}</span>
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          isStartingEdit.current = true;
          onStartEdit();
        }}
        className="[@media(hover:none)]:min-h-10"
      >
        <SquarePen size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span>{t('edit')}</span>
      </DropdownMenuItem>
      {onClear && (
        <DropdownMenuItem onClick={onClear} disabled={!hasSessions} className="[@media(hover:none)]:min-h-10">
          <Eraser size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
          <span className="truncate">{t('historyClearGroup')}</span>
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator className="my-1 -mx-1 h-px bg-[var(--theme-border-secondary)]" />
      <DropdownMenuItem onClick={onDelete} variant="danger" className="[@media(hover:none)]:min-h-10">
        <Trash2 size={14} className="shrink-0" />
        <span>{t('delete')}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
};
