import React from 'react';
import { Copy, Download, Eye, MessageSquarePlus, MoreHorizontal, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { toastSuccess } from '@/stores/toastStore';
import type { LibraryItem } from '@/types';
import { copyTextToClipboard } from '@/utils/clipboard';

export interface LibraryItemActionHandlers {
  onPreviewItem: (item: LibraryItem) => void;
  onStartChatWithItem: (item: LibraryItem) => void;
  onDownloadItem: (item: LibraryItem) => void;
  onDeleteItem: (item: LibraryItem) => void;
}

interface LibraryItemActionsProps extends LibraryItemActionHandlers {
  item: LibraryItem;
  className?: string;
}

export const LibraryItemActions: React.FC<LibraryItemActionsProps> = ({
  item,
  onPreviewItem,
  onStartChatWithItem,
  onDownloadItem,
  onDeleteItem,
  className = '',
}) => {
  const { t } = useI18n();
  const label = interpolate(t('libraryFileActions'), { name: item.name });
  const fileApiName = item.fileApiName;

  const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();
  const handleCopyApiName = async (name: string) => {
    if (await copyTextToClipboard(name)) toastSuccess(t('selectedFileIdCopied'));
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={stopPropagation}
          onDoubleClick={stopPropagation}
          className={`inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] data-[state=open]:bg-[var(--theme-bg-tertiary)] ${className}`}
        >
          <MoreHorizontal size={19} strokeWidth={2} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onClick={stopPropagation}
        onDoubleClick={stopPropagation}
        onKeyDown={stopPropagation}
      >
        <DropdownMenuItem className="min-h-10" onSelect={() => onPreviewItem(item)}>
          <Eye size={16} /> {t('libraryPreview')}
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-10" onSelect={() => onStartChatWithItem(item)}>
          <MessageSquarePlus size={16} /> {t('libraryStartChat')}
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-10" onSelect={() => onDownloadItem(item)}>
          <Download size={16} /> {t('libraryDownload')}
        </DropdownMenuItem>
        {fileApiName && (
          <DropdownMenuItem className="min-h-10" onSelect={() => void handleCopyApiName(fileApiName)}>
            <Copy size={16} /> {t('selectedFileCopyFileId')}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10" variant="danger" onSelect={() => onDeleteItem(item)}>
          <Trash2 size={16} /> {t('libraryDelete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
