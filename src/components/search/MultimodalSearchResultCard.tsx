import React, { type MouseEvent } from 'react';
import { Check, Plus, Download, Loader2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { formatFileSize } from '@/utils/file/fileSize';
import { LibraryItemThumbnail } from '@/components/library/LibraryItemThumbnail';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import type { MultimodalSearchResult } from '@/services/embedding/embeddingTypes';
import { toLibraryItemFromSearchResult } from './useMultimodalSearchLogic';

export interface MultimodalSearchResultCardProps {
  result: MultimodalSearchResult;
  isSelected: boolean;
  isInserting: boolean;
  onToggleSelect: (id: string, event?: MouseEvent) => void;
  onInsertSingleItem: (result: MultimodalSearchResult) => void | Promise<void>;
  onDownloadItem: (result: MultimodalSearchResult) => void | Promise<void>;
  onJumpToSession: (sessionId?: string, messageId?: string) => void;
}

export const MultimodalSearchResultCard: React.FC<MultimodalSearchResultCardProps> = ({
  result,
  isSelected,
  isInserting,
  onToggleSelect,
  onInsertSingleItem,
  onDownloadItem,
  onJumpToSession,
}) => {
  const { t } = useI18n();
  const item = result.item;
  const libraryItem = toLibraryItemFromSearchResult(item);
  const selectLabel = interpolate(t('multimodalSearchSelectItem'), { name: item.name });
  const sessionTitle = item.sessionTitle || t('newChat');

  return (
    <div
      className={`group flex flex-col rounded-2xl border transition-all duration-200 overflow-hidden ${
        isSelected
          ? 'border-blue-500 ring-2 ring-blue-500/50 bg-[var(--theme-bg-secondary)]'
          : 'border-[var(--theme-border-primary)] hover:border-[var(--theme-border-secondary)] hover:shadow-sm bg-[var(--theme-bg-secondary)]'
      }`}
    >
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[var(--theme-bg-tertiary)] [@media(max-height:480px)]:max-h-28">
        <LibraryItemThumbnail item={libraryItem} size="full" className="w-full h-full object-contain" />

        <button
          type="button"
          onClick={(event) => onToggleSelect(item.id, event)}
          className={`absolute top-2.5 left-2.5 z-10 flex size-9 cursor-pointer items-center justify-center rounded-lg shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border-focus)] ${
            isSelected ? 'bg-blue-600 text-white' : 'bg-black/65 text-white/90 hover:bg-black/80'
          }`}
          aria-label={selectLabel}
          aria-pressed={isSelected}
        >
          {isSelected ? (
            <Check size={14} strokeWidth={2.5} />
          ) : (
            <div className="w-3.5 h-3.5 rounded border border-white/60" />
          )}
        </button>

        <span className="absolute top-2.5 right-2.5 rounded-full bg-black/60 px-2 py-0.5 text-micro font-medium text-white shadow-sm backdrop-blur-xs">
          {Math.round(result.similarity * 100)}%
        </span>
      </div>

      <div className="p-3 sm:p-3.5 flex flex-col justify-between flex-1 gap-2">
        <div>
          <h4 className="min-w-0 text-sm font-medium text-[var(--theme-text-primary)]">
            <FileNameLabel name={item.name} />
          </h4>
          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--theme-text-tertiary)]">
            <span>{formatFileSize(item.size || 0)}</span>
            <span>•</span>
            <span className="uppercase">{item.category}</span>
          </div>
        </div>

        {(item.sessionId || item.sessionTitle) && (
          <button
            type="button"
            disabled={!item.sessionId}
            onClick={() => onJumpToSession(item.sessionId, item.messageId)}
            className="min-w-0 cursor-pointer truncate rounded-md text-start text-xs text-[var(--theme-text-tertiary)] transition-colors enabled:hover:text-[var(--theme-text-link)] enabled:hover:underline focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:cursor-default pointer-coarse:min-h-11"
            title={sessionTitle}
          >
            {interpolate(t('libraryFromSession'), { title: sessionTitle })}
          </button>
        )}

        <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--theme-border-secondary)]">
          <button
            type="button"
            onClick={() => void onInsertSingleItem(result)}
            disabled={isInserting}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--theme-bg-tertiary)] hover:bg-[var(--theme-text-primary)] hover:text-[var(--theme-bg-primary)] text-xs font-medium text-[var(--theme-text-secondary)] transition-colors cursor-pointer disabled:opacity-50"
            title={t('multimodalSearchInsertIntoChat')}
            aria-label={t('multimodalSearchInsertIntoChat')}
          >
            {isInserting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} strokeWidth={2} />}
            <span>{t('multimodalSearchInsertIntoChat')}</span>
          </button>

          <button
            type="button"
            onClick={() => void onDownloadItem(result)}
            className="p-1.5 rounded-lg bg-[var(--theme-bg-tertiary)] hover:bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] transition-colors cursor-pointer"
            title={t('libraryDownload')}
            aria-label={t('libraryDownload')}
          >
            <Download size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
