import React from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
import { Check } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { useLibraryStore } from '@/stores/libraryStore';
import type { LibraryItem } from '@/types';
import { formatLibraryDate } from '@/utils/library/libraryFiles';
import { formatFileSize } from '@/utils/file/fileSize';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { LibraryItemActions, type LibraryItemActionHandlers } from './LibraryItemActions';
import { LibraryItemThumbnail } from './LibraryItemThumbnail';

/** Cards rendered before DOM measurement kicks in; keeps short grids fully visible on first paint and in tests. */
const INITIAL_ITEM_COUNT = 60;

const libraryGridListClassName =
  'grid grid-cols-1 gap-3 p-3 @min-[22.5rem]/library:grid-cols-2 @min-[42rem]/library:grid-cols-3 @min-[46rem]/library:gap-5 @min-[46rem]/library:p-6 @min-[64rem]/library:grid-cols-4';

interface LibraryGridViewProps extends LibraryItemActionHandlers {
  items: LibraryItem[];
  onJumpToSession?: (sessionId: string) => void;
  onToggleSelect?: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
  /** When set, the virtual scroller reuses this scroll parent instead of owning its scroll. */
  scrollParent?: HTMLElement | null;
}

interface LibraryGridCardProps extends LibraryItemActionHandlers {
  item: LibraryItem;
  isSelected: boolean;
  hasSelection: boolean;
  onToggleSelect: NonNullable<LibraryGridViewProps['onToggleSelect']>;
  onJumpToSession?: LibraryGridViewProps['onJumpToSession'];
}

const LibraryGridCard = React.memo<LibraryGridCardProps>(
  ({ item, isSelected, hasSelection, onToggleSelect, onJumpToSession, ...actions }) => {
    const { t, language } = useI18n();
    const sessionId = item.sessionId;
    const source = item.sessionTitle && interpolate(t('libraryFromSession'), { title: item.sessionTitle });

    return (
      <article
        className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-[var(--theme-bg-secondary)] transition-colors ${
          isSelected
            ? 'border-[var(--theme-border-focus)]'
            : 'border-[var(--theme-border-primary)] hover:border-[var(--theme-border-secondary)]'
        }`}
      >
        <button
          type="button"
          aria-label={item.name}
          className="absolute inset-0 z-10 cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--theme-border-focus)]"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection) {
              onToggleSelect(item.id, event);
            } else {
              actions.onPreviewItem(item);
            }
          }}
          onDoubleClick={hasSelection ? () => actions.onPreviewItem(item) : undefined}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (event.key === ' ' && (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection)) {
              onToggleSelect(item.id, event);
            } else {
              actions.onPreviewItem(item);
            }
          }}
        />
        <div className="relative flex h-24 items-center justify-center overflow-hidden bg-[var(--theme-bg-tertiary)] @min-[46rem]/library:aspect-[16/10] @min-[46rem]/library:h-auto">
          <LibraryItemThumbnail item={item} size="full" className="w-full h-full" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col px-2.5 pt-2.5 sm:px-3">
          <h4 className="min-w-0 text-sm font-medium text-[var(--theme-text-primary)]">
            <FileNameLabel name={item.name} />
          </h4>
          {source &&
            (onJumpToSession && sessionId ? (
              <button
                type="button"
                title={item.sessionTitle}
                onClick={() => onJumpToSession(sessionId)}
                className="relative z-20 mt-0.5 max-w-full truncate self-start text-left text-xs text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-link)] hover:underline focus-visible:underline"
              >
                {source}
              </button>
            ) : (
              <div className="mt-0.5 truncate text-xs text-[var(--theme-text-tertiary)]" title={item.sessionTitle}>
                {source}
              </div>
            ))}
          <div className="mt-auto flex items-center gap-0.5">
            <button
              type="button"
              aria-pressed={isSelected}
              aria-label={`Select ${item.name}`}
              className="relative z-20 -ml-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
              onClick={(event) => onToggleSelect(item.id, event)}
            >
              <span
                className={`grid size-[18px] place-items-center rounded-sm border ${
                  isSelected
                    ? 'border-[var(--theme-bg-accent)] bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)]'
                    : 'border-[var(--theme-text-tertiary)]/70 bg-[var(--theme-bg-primary)]'
                }`}
                aria-hidden="true"
              >
                {isSelected && <Check size={13} strokeWidth={2.5} />}
              </span>
            </button>
            <div className="mr-auto flex min-w-0 flex-wrap gap-x-1.5 text-xs tabular-nums text-[var(--theme-text-secondary)]">
              <span className="whitespace-nowrap">{formatLibraryDate(item.timestamp, language)}</span>
              <span className="whitespace-nowrap">{formatFileSize(item.size)}</span>
              {item.fileApiName && (
                <span
                  className="hidden shrink-0 font-mono text-nano text-[var(--theme-text-link)] @min-[46rem]/library:inline"
                  title={`Files API: ${item.fileApiName}`}
                >
                  Files API
                </span>
              )}
            </div>
            <LibraryItemActions item={item} className="relative z-20 -mr-1" {...actions} />
          </div>
        </div>
      </article>
    );
  },
);

LibraryGridCard.displayName = 'LibraryGridCard';

export const LibraryGridView: React.FC<LibraryGridViewProps> = ({
  items,
  onJumpToSession,
  onToggleSelect,
  scrollParent,
  ...actions
}) => {
  const selectedFileIds = useLibraryStore((state) => state.selectedFileIds);
  const storeToggleSelect = useLibraryStore((state) => state.toggleSelectFile);

  const itemContent = React.useCallback(
    (_index: number, item: LibraryItem) => (
      <LibraryGridCard
        item={item}
        isSelected={selectedFileIds.has(item.id)}
        hasSelection={selectedFileIds.size > 0}
        onJumpToSession={onJumpToSession}
        onToggleSelect={onToggleSelect ?? storeToggleSelect}
        {...actions}
      />
    ),
    [actions, onJumpToSession, onToggleSelect, selectedFileIds, storeToggleSelect],
  );

  if (scrollParent) {
    return (
      <VirtuosoGrid
        customScrollParent={scrollParent}
        data={items}
        initialItemCount={Math.min(INITIAL_ITEM_COUNT, items.length)}
        computeItemKey={(_index, item) => item.id}
        listClassName={libraryGridListClassName}
        itemContent={itemContent}
      />
    );
  }

  return (
    <VirtuosoGrid
      className="custom-scrollbar min-h-0 flex-1"
      style={{ height: '100%' }}
      data={items}
      initialItemCount={Math.min(INITIAL_ITEM_COUNT, items.length)}
      computeItemKey={(_index, item) => item.id}
      listClassName={libraryGridListClassName}
      itemContent={itemContent}
    />
  );
};
