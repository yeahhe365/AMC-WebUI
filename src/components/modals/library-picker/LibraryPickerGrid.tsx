import React from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
import { Check, Eye } from 'lucide-react';
import { LibraryItemThumbnail } from '@/components/library/LibraryItemThumbnail';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { formatFileSize } from '@/utils/file/fileSize';
import type { LibraryItem } from '@/types';

/** Cards rendered before DOM measurement kicks in; keeps short grids fully visible on first paint and in tests. */
const INITIAL_ITEM_COUNT = 60;

export interface LibraryPickerGridProps {
  filteredItems: LibraryItem[];
  selectedIds: Set<string>;
  toggleSelectItem: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
  handleItemDoubleClick: (item: LibraryItem) => void;
  handlePreviewItem: (item: LibraryItem) => void;
  /** When set, the virtual scroller reuses this scroll parent instead of owning its scroll. */
  scrollParent?: HTMLElement | null;
  /** Set `false` when the grid should span the full height of its flex parent. */
  fillHeight?: boolean;
  t: (key: string) => string;
}

const LibraryPickerGridCard = React.memo<{
  item: LibraryItem;
  isSelected: boolean;
  onToggleSelectItem: LibraryPickerGridProps['toggleSelectItem'];
  onItemDoubleClick: LibraryPickerGridProps['handleItemDoubleClick'];
  onPreviewItem: LibraryPickerGridProps['handlePreviewItem'];
  t: LibraryPickerGridProps['t'];
}>(({ item, isSelected, onToggleSelectItem, onItemDoubleClick, onPreviewItem, t }) => {
  const ext = item.name.includes('.') ? item.name.split('.').pop()?.toUpperCase() : '';

  return (
    <div
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
      aria-label={item.name}
      onClick={(event) => onToggleSelectItem(item.id, event)}
      onDoubleClick={() => onItemDoubleClick(item)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === ' ' || event.key === 'Enter')) {
          event.preventDefault();
          onToggleSelectItem(item.id, event);
        }
      }}
      className={`group relative flex h-full flex-col rounded-xl border transition-all duration-150 cursor-pointer overflow-hidden select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] ${
        isSelected
          ? 'border-[var(--theme-bg-accent)] ring-2 ring-[var(--theme-bg-accent)]/40 bg-[var(--theme-bg-accent)]/5 shadow-sm'
          : 'border-[var(--theme-border-secondary)] hover:border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)]/50 hover:bg-[var(--theme-bg-secondary)]'
      }`}
    >
      <div className="relative w-full aspect-[4/3] bg-[var(--theme-bg-tertiary)]/40 overflow-hidden flex items-center justify-center">
        <LibraryItemThumbnail item={item} size="full" className="w-full h-full object-contain" />

        <div
          className={`absolute bottom-2 right-2 w-5 h-5 rounded-full flex items-center justify-center transition-all shadow-sm ${
            isSelected
              ? 'bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)] scale-100 opacity-100'
              : 'bg-black/30 border border-white/70 text-transparent group-hover:opacity-100 group-focus-within:opacity-100 opacity-0 scale-90 group-hover:scale-100'
          }`}
        >
          <Check size={12} strokeWidth={3} />
        </div>

        <div className="absolute top-1.5 right-1.5 z-10" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void onPreviewItem(item);
            }}
            title={t('libraryPreview')}
            aria-label={t('libraryPreview')}
            className="flex size-9 cursor-pointer items-center justify-center rounded-lg bg-black/65 text-white transition-colors hover:bg-black/80"
          >
            <Eye size={16} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="p-2.5 flex flex-col gap-1 flex-1 justify-between bg-[var(--theme-bg-secondary)]/40">
        <FileNameLabel name={item.name} className="text-xs font-medium text-[var(--theme-text-primary)]" />
        <div className="flex items-center justify-between text-micro text-[var(--theme-text-tertiary)]">
          {ext ? (
            <span className="px-1.5 py-0.5 rounded bg-[var(--theme-bg-tertiary)] font-mono text-nano font-semibold uppercase">
              {ext}
            </span>
          ) : (
            <span>-</span>
          )}
          <span>{formatFileSize(item.size)}</span>
        </div>
      </div>
    </div>
  );
});
LibraryPickerGridCard.displayName = 'LibraryPickerGridCard';

export const LibraryPickerGrid: React.FC<LibraryPickerGridProps> = ({
  filteredItems,
  selectedIds,
  toggleSelectItem,
  handleItemDoubleClick,
  handlePreviewItem,
  scrollParent,
  fillHeight = true,
  t,
}) => {
  const itemContent = React.useCallback(
    (_index: number, item: LibraryItem) => (
      <LibraryPickerGridCard
        item={item}
        isSelected={selectedIds.has(item.id)}
        onToggleSelectItem={toggleSelectItem}
        onItemDoubleClick={handleItemDoubleClick}
        onPreviewItem={handlePreviewItem}
        t={t}
      />
    ),
    [handleItemDoubleClick, handlePreviewItem, selectedIds, t, toggleSelectItem],
  );

  if (scrollParent) {
    return (
      <VirtuosoGrid
        customScrollParent={scrollParent}
        data={filteredItems}
        initialItemCount={Math.min(INITIAL_ITEM_COUNT, filteredItems.length)}
        computeItemKey={(_index, item) => item.id}
        listClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4"
        itemContent={itemContent}
      />
    );
  }

  return (
    <VirtuosoGrid
      className={fillHeight ? 'custom-scrollbar min-h-0 flex-1' : undefined}
      style={fillHeight ? { height: '100%' } : undefined}
      data={filteredItems}
      initialItemCount={Math.min(INITIAL_ITEM_COUNT, filteredItems.length)}
      computeItemKey={(_index, item) => item.id}
      listClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4"
      itemContent={itemContent}
    />
  );
};
