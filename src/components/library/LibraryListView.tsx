import React, { useEffect, useRef } from 'react';
import { TableVirtuoso, type TableComponents } from 'react-virtuoso';
import { useI18n } from '@/contexts/I18nContext';
import { useLibraryStore } from '@/stores/libraryStore';
import type { LibraryItem } from '@/types';
import { formatLibraryDate } from '@/utils/library/libraryFiles';
import { formatFileSize } from '@/utils/file/fileSize';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { Checkbox } from '@/components/shared/Checkbox';
import { LibraryItemActions, type LibraryItemActionHandlers } from './LibraryItemActions';
import { LibraryItemThumbnail } from './LibraryItemThumbnail';
import { interpolate } from '@/i18n/interpolate';

interface LibraryListViewProps extends LibraryItemActionHandlers {
  items: LibraryItem[];
  onJumpToSession?: (sessionId: string) => void;
  onToggleSelect?: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
  /** When set, the virtual scroller reuses this scroll parent instead of owning its scroll. */
  scrollParent?: HTMLElement | null;
}

interface LibraryListCellsProps extends LibraryItemActionHandlers {
  item: LibraryItem;
  isSelected: boolean;
  hasSelection: boolean;
  onToggleSelect: NonNullable<LibraryListViewProps['onToggleSelect']>;
  onJumpToSession?: LibraryListViewProps['onJumpToSession'];
  t: ReturnType<typeof useI18n>['t'];
  language: string;
}

const rowLayout =
  'grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-x-2 px-3 @min-[46rem]/library:table-row';
const wideCell = 'hidden @min-[46rem]/library:table-cell';

/** Rows rendered before DOM measurement kicks in; keeps short lists fully visible in tests and first paint. */
const INITIAL_ITEM_COUNT = 50;

const LibraryListCells = React.memo<LibraryListCellsProps>(
  ({ item, isSelected, onToggleSelect, onJumpToSession, t, language, ...actions }) => {
    const date = formatLibraryDate(item.timestamp, language);
    const size = formatFileSize(item.size);
    const sessionId = item.sessionId;
    const source = item.sessionTitle && interpolate(t('libraryFromSession'), { title: item.sessionTitle });

    return (
      <>
        <td
          role="cell"
          className="h-full py-1 text-center"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelect(item.id, event);
          }}
        >
          <span className="inline-flex h-full min-h-10 w-full items-center justify-center align-middle">
            <Checkbox
              checked={isSelected}
              readOnly
              onClick={(event) => {
                event.stopPropagation();
                onToggleSelect(item.id, event);
              }}
              aria-label={`Select ${item.name}`}
            />
          </span>
        </td>
        <td role="cell" className="min-w-0 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <LibraryItemThumbnail item={item} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <FileNameLabel
                  name={item.name}
                  className="min-w-0 text-sm font-medium text-[var(--theme-text-primary)]"
                />
                {item.fileApiName && (
                  <span
                    className="hidden shrink-0 rounded border border-[var(--theme-text-link)]/20 bg-[var(--theme-text-link)]/10 px-1.5 py-0.5 font-mono text-nano text-[var(--theme-text-link)] @min-[46rem]/library:inline-flex"
                    title={`Files API: ${item.fileApiName}`}
                  >
                    Files API
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xs text-[var(--theme-text-secondary)]">
                <span className="min-w-0 break-keep text-balance @max-[22.5rem]/library:text-micro @max-[22.5rem]/library:tracking-tight @min-[46rem]/library:hidden">
                  {[date, size].filter(Boolean).join(' · ')}
                </span>
                {source &&
                  (onJumpToSession && sessionId ? (
                    <button
                      type="button"
                      className="min-w-0 truncate text-left text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-link)] hover:underline focus-visible:underline"
                      title={item.sessionTitle}
                      onClick={(event) => {
                        event.stopPropagation();
                        onJumpToSession(sessionId);
                      }}
                    >
                      {source}
                    </button>
                  ) : (
                    <span className="min-w-0 truncate text-[var(--theme-text-tertiary)]" title={item.sessionTitle}>
                      {source}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </td>
        <td role="cell" className={`${wideCell} px-3 text-sm text-[var(--theme-text-secondary)]`}>
          {date}
        </td>
        <td role="cell" className={`${wideCell} px-3 text-sm tabular-nums text-[var(--theme-text-secondary)]`}>
          {size}
        </td>
        <td role="cell" className="text-center">
          <LibraryItemActions item={item} {...actions} />
        </td>
      </>
    );
  },
);

LibraryListCells.displayName = 'LibraryListCells';

interface LibraryListTableRowProps extends Omit<React.HTMLAttributes<HTMLTableRowElement>, 'onDoubleClick'> {
  item: LibraryItem;
  context: LibraryListTableContext;
}

const LibraryListTableRow = React.forwardRef<HTMLTableRowElement, LibraryListTableRowProps>(
  ({ children, item, context, ...props }, ref) => {
    const { selectedFileIds, hasSelection, onToggleSelect, onPreviewItem } = context;
    return (
      <tr
        {...props}
        ref={ref}
        role="row"
        tabIndex={0}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection) {
            onToggleSelect(item.id, event);
          } else {
            onPreviewItem(item);
          }
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          if (event.key === ' ' && (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection)) {
            onToggleSelect(item.id, event);
          } else {
            onPreviewItem(item);
          }
        }}
        onDoubleClick={hasSelection ? () => onPreviewItem(item) : undefined}
        className={`${rowLayout} min-h-16 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--theme-border-focus)] ${
          selectedFileIds.has(item.id) ? 'bg-[var(--theme-bg-accent)]/8' : 'hover:bg-[var(--theme-bg-tertiary)]/45'
        }`}
      >
        {children}
      </tr>
    );
  },
);
LibraryListTableRow.displayName = 'LibraryListTableRow';

interface LibraryListTableContextValue {
  selectedFileIds: Set<string>;
  hasSelection: boolean;
  onToggleSelect: NonNullable<LibraryListViewProps['onToggleSelect']>;
  onPreviewItem: LibraryItemActionHandlers['onPreviewItem'];
}

type LibraryListTableContext = LibraryListTableContextValue;

const LibraryListTable = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ style, ...props }, ref) => (
    <table
      {...props}
      ref={ref}
      style={style}
      className="block w-full table-fixed border-collapse text-left @min-[46rem]/library:table"
    />
  ),
);
LibraryListTable.displayName = 'LibraryListTable';

const LibraryListTableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', ...props }, ref) => (
    <thead
      {...props}
      ref={ref}
      className={`block bg-[var(--theme-bg-primary)] @min-[46rem]/library:table-header-group ${className}`}
    />
  ),
);
LibraryListTableHead.displayName = 'LibraryListTableHead';

const LibraryListTableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', ...props }, ref) => (
    <tbody
      {...props}
      ref={ref}
      className={`block divide-y divide-[var(--theme-border-secondary)]/50 @min-[46rem]/library:table-row-group ${className}`}
    />
  ),
);
LibraryListTableBody.displayName = 'LibraryListTableBody';

export const LibraryListView: React.FC<LibraryListViewProps> = ({
  items,
  onJumpToSession,
  onToggleSelect,
  scrollParent,
  ...actions
}) => {
  const { t, language } = useI18n();
  const selectedFileIds = useLibraryStore((state) => state.selectedFileIds);
  const storeToggleSelect = useLibraryStore((state) => state.toggleSelectFile);
  const selectAllFiles = useLibraryStore((state) => state.selectAllFiles);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  const allSelected = items.length > 0 && items.every((item) => selectedFileIds.has(item.id));
  const someSelected = items.some((item) => selectedFileIds.has(item.id)) && !allSelected;
  const toggleSelect = onToggleSelect ?? storeToggleSelect;

  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const fixedHeaderContent = React.useCallback(() => {
    return (
      <tr
        role="row"
        className={`${rowLayout} border-b border-[var(--theme-border-primary)] text-xs text-[var(--theme-text-secondary)]`}
      >
        <th role="columnheader" className="w-full text-center @min-[46rem]/library:w-16">
          <label className="inline-flex h-10 w-full cursor-pointer items-center justify-center">
            <Checkbox
              ref={headerCheckboxRef}
              checked={allSelected}
              onChange={() => selectAllFiles(items.map((item) => item.id))}
              aria-label={t('librarySelectAll')}
            />
          </label>
        </th>
        <th role="columnheader" className="font-medium">
          {t('libraryName')}
        </th>
        <th role="columnheader" className={`${wideCell} w-32 px-3 font-medium`}>
          {t('libraryModifiedTime')}
        </th>
        <th role="columnheader" className={`${wideCell} w-24 px-3 font-medium`}>
          {t('librarySize')}
        </th>
        <th role="columnheader" aria-hidden="true" className="w-full @min-[46rem]/library:w-16" />
      </tr>
    );
  }, [allSelected, items, selectAllFiles, t]);

  const tableContext = React.useMemo<LibraryListTableContextValue>(
    () => ({
      selectedFileIds,
      hasSelection: selectedFileIds.size > 0,
      onToggleSelect: (id, event) => toggleSelect(id, event),
      onPreviewItem: actions.onPreviewItem,
    }),
    [actions.onPreviewItem, selectedFileIds, toggleSelect],
  );

  const tableComponents = React.useMemo<TableComponents<LibraryItem, LibraryListTableContextValue>>(
    () => ({
      Table: LibraryListTable,
      TableHead: LibraryListTableHead,
      TableBody: LibraryListTableBody,
      TableRow: LibraryListTableRow,
    }),
    [],
  );

  const itemContent = React.useCallback(
    (_index: number, item: LibraryItem) => (
      <LibraryListCells
        item={item}
        isSelected={selectedFileIds.has(item.id)}
        hasSelection={selectedFileIds.size > 0}
        onJumpToSession={onJumpToSession}
        onToggleSelect={toggleSelect}
        t={t}
        language={language}
        {...actions}
      />
    ),
    [actions, language, onJumpToSession, selectedFileIds, t, toggleSelect],
  );

  if (scrollParent) {
    return (
      <TableVirtuoso
        customScrollParent={scrollParent}
        data={items}
        initialItemCount={Math.min(INITIAL_ITEM_COUNT, items.length)}
        computeItemKey={(_index, item) => item.id}
        context={tableContext}
        components={tableComponents}
        fixedHeaderContent={fixedHeaderContent}
        itemContent={itemContent}
      />
    );
  }

  return (
    <TableVirtuoso
      className="custom-scrollbar min-h-0 flex-1"
      style={{ height: '100%' }}
      data={items}
      initialItemCount={Math.min(INITIAL_ITEM_COUNT, items.length)}
      computeItemKey={(_index, item) => item.id}
      context={tableContext}
      components={tableComponents}
      fixedHeaderContent={fixedHeaderContent}
      itemContent={itemContent}
    />
  );
};
