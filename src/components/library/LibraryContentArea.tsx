import React from 'react';
import type { LibraryItem } from '@/types';
import { LibraryEmptyState } from './LibraryEmptyState';
import { LibraryListView } from './LibraryListView';
import { LibraryGridView } from './LibraryGridView';

interface LibraryContentAreaProps {
  filteredItems: LibraryItem[];
  viewMode: 'grid' | 'list';
  isFiltered: boolean;
  onClearFilters: () => void;
  onUploadClick: () => void;
  onPreviewItem: (item: LibraryItem) => void;
  onStartChatWithItem: (item: LibraryItem) => void;
  onDownloadItem: (item: LibraryItem) => void;
  onDeleteItem: (item: LibraryItem) => void;
  onJumpToSession: (sessionId: string) => void;
  onToggleSelect?: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
}

export const LibraryContentArea: React.FC<LibraryContentAreaProps> = ({
  filteredItems,
  viewMode,
  isFiltered,
  onClearFilters,
  onUploadClick,
  onPreviewItem,
  onStartChatWithItem,
  onDownloadItem,
  onDeleteItem,
  onJumpToSession,
  onToggleSelect,
}) => {
  const scrollParentRef = React.useRef<HTMLDivElement>(null);

  // The virtual scrollers need the scroll element after mount; re-render once it exists.
  const [scrollParent, setScrollParent] = React.useState<HTMLElement | null>(null);
  const scrollParentCallback = React.useCallback((node: HTMLDivElement | null) => {
    scrollParentRef.current = node;
    setScrollParent(node);
  }, []);

  if (filteredItems.length === 0) {
    return <LibraryEmptyState isFiltered={isFiltered} onClearFilters={onClearFilters} onUploadClick={onUploadClick} />;
  }

  return (
    <div ref={scrollParentCallback} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
      {viewMode === 'list' ? (
        <LibraryListView
          items={filteredItems}
          scrollParent={scrollParent}
          onPreviewItem={onPreviewItem}
          onStartChatWithItem={onStartChatWithItem}
          onDownloadItem={onDownloadItem}
          onDeleteItem={onDeleteItem}
          onJumpToSession={onJumpToSession}
          onToggleSelect={onToggleSelect}
        />
      ) : (
        <LibraryGridView
          items={filteredItems}
          scrollParent={scrollParent}
          onPreviewItem={onPreviewItem}
          onStartChatWithItem={onStartChatWithItem}
          onDownloadItem={onDownloadItem}
          onDeleteItem={onDeleteItem}
          onJumpToSession={onJumpToSession}
          onToggleSelect={onToggleSelect}
        />
      )}
    </div>
  );
};
