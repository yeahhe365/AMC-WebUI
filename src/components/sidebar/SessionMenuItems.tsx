import React, { useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import {
  SquarePen,
  Trash2,
  Pin,
  PinOff,
  Download,
  Copy,
  FolderInput,
  Folder,
  Check,
  Sparkles,
  Link,
} from 'lucide-react';
import { type ChatGroup, type SavedChatSession } from '@/types';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';
import { cycleTabFocus } from '@/hooks/ui/useFocusTrap';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { toastSuccess } from '@/stores/toastStore';
import { SIDEBAR_MENU_CLASS } from './sidebarStyles';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/shared/DropdownMenu';
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
} from '@/components/shared/ContextMenu';

export interface SessionMenuItemsProps {
  variant: 'dropdown' | 'context';
  session: SavedChatSession;
  groups: ChatGroup[];
  onMoveSessionToGroup: (sessionId: string, groupId: string | null) => void;
  onStartEdit?: () => void;
  onTogglePin: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onDelete: () => void;
  onRegenerateTitle?: () => void;
  isGeneratingTitle?: boolean;
}

export const SessionMenuItems: React.FC<SessionMenuItemsProps> = ({
  variant,
  session,
  groups,
  onMoveSessionToGroup,
  onStartEdit,
  onTogglePin,
  onDuplicate,
  onExport,
  onDelete,
  onRegenerateTitle,
  isGeneratingTitle = false,
}) => {
  const { t } = useI18n();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const deleteItemRef = React.useRef<HTMLDivElement>(null);
  const { copyToClipboard } = useCopyToClipboard();

  const handleCopyLink = async () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/chat/${session.id}` : `/chat/${session.id}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      toastSuccess(t('historyLinkCopied'));
    }
  };

  const Item = variant === 'dropdown' ? DropdownMenuItem : ContextMenuItem;
  const Separator = variant === 'dropdown' ? DropdownMenuSeparator : ContextMenuSeparator;
  const Sub = variant === 'dropdown' ? DropdownMenuSub : ContextMenuSub;
  const SubTrigger = variant === 'dropdown' ? DropdownMenuSubTrigger : ContextMenuSubTrigger;
  const SubContent = variant === 'dropdown' ? DropdownMenuSubContent : ContextMenuSubContent;

  return (
    <>
      <Item onSelect={onStartEdit} disabled={!onStartEdit}>
        <SquarePen size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span>{t('edit')}</span>
      </Item>

      {onRegenerateTitle && (
        <Item onSelect={onRegenerateTitle} disabled={isGeneratingTitle}>
          <Sparkles size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
          <span>{t('regenerateTitle')}</span>
        </Item>
      )}

      <Separator />

      <Item onSelect={onTogglePin}>
        {session.isPinned ? (
          <PinOff size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        ) : (
          <Pin size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        )}
        <span>{session.isPinned ? t('historyUnpin') : t('historyPin')}</span>
      </Item>

      <Item onSelect={handleCopyLink} title={t('historyCopyLink')}>
        <Link size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span>{t('historyCopyLink')}</span>
      </Item>

      <Item onSelect={onDuplicate}>
        <Copy size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span>{t('historyDuplicate')}</span>
      </Item>

      <Item onSelect={onExport} title={t('exportChat')}>
        <Download size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
        <span>{t('exportChat')}</span>
      </Item>

      <Sub>
        <SubTrigger>
          <span className="flex items-center gap-2">
            <FolderInput size={14} className="text-[var(--theme-text-secondary)] shrink-0" />
            <span>{t('historyMoveToGroup')}</span>
          </span>
        </SubTrigger>
        <SubContent
          className={`${SIDEBAR_MENU_CLASS} w-48 p-1 data-[side=right]:translate-x-[min(0px,calc(var(--radix-popper-available-width)-100%))] data-[side=left]:translate-x-[max(0px,calc(100%-var(--radix-popper-available-width)))]`}
          style={{ maxHeight: 'min(14rem, var(--radix-popper-available-height))' }}
        >
          <Item onSelect={() => onMoveSessionToGroup(session.id, null)}>
            <Folder size={13} className="text-[var(--theme-text-secondary)] shrink-0" />
            <span className="truncate">{t('historyMoveToUngrouped')}</span>
            {session.groupId == null && <Check className="ml-auto h-3.5 w-3.5 text-[var(--theme-text-link)]" />}
          </Item>
          {groups.map((group) => (
            <Item key={group.id} onSelect={() => onMoveSessionToGroup(session.id, group.id)} title={group.title}>
              <Folder size={13} className="shrink-0 text-[var(--theme-text-secondary)]" />
              <span className="truncate">{group.title}</span>
              {session.groupId === group.id && <Check className="ml-auto h-3.5 w-3.5 text-[var(--theme-text-link)]" />}
            </Item>
          ))}
        </SubContent>
      </Sub>

      <Separator />

      {isConfirmingDelete ? (
        <div
          data-testid="inline-delete-confirm"
          role="group"
          aria-label={t('historyConfirmDelete')}
          className="flex flex-col gap-1.5 px-2 py-1.5 rounded-lg bg-[var(--theme-bg-danger)]/15 border border-[var(--theme-text-danger)]/30 text-xs animate-in fade-in zoom-in-95 duration-100"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (!['Tab', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            cycleTabFocus(event.currentTarget, event.shiftKey || event.key === 'ArrowLeft');
          }}
        >
          <span className="font-medium text-[var(--theme-text-danger)]">{t('historyConfirmDelete')}</span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              autoFocus
              onClick={(event) => {
                event.stopPropagation();
                setIsConfirmingDelete(false);
                requestAnimationFrame(() => deleteItemRef.current?.focus());
              }}
              className={`min-h-7 rounded-md font-medium text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors cursor-pointer [@media(hover:none)]:min-h-10 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
              className={`min-h-7 rounded-md font-semibold bg-[var(--theme-text-danger)] text-white hover:opacity-90 transition-opacity cursor-pointer shadow-xs [@media(hover:none)]:min-h-10 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
            >
              {t('delete')}
            </button>
          </div>
        </div>
      ) : (
        <Item
          ref={deleteItemRef}
          variant="danger"
          onSelect={(event: Event) => {
            event.preventDefault();
            setIsConfirmingDelete(true);
          }}
        >
          <Trash2 size={14} className="shrink-0" />
          <span>{t('delete')}</span>
        </Item>
      )}
    </>
  );
};
