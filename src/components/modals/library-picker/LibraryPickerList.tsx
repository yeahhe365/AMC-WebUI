import React from 'react';
import { TableVirtuoso, type TableComponents } from 'react-virtuoso';
import { Eye } from 'lucide-react';
import { LibraryItemThumbnail } from '@/components/library/LibraryItemThumbnail';
import { Checkbox } from '@/components/shared/Checkbox';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { interpolate } from '@/i18n/interpolate';
import { formatFileSize } from '@/utils/file/fileSize';
import { formatLibraryDate } from '@/utils/library/libraryFiles';
import type { LibraryItem } from '@/types';

/** Rows rendered before DOM measurement kicks in; keeps short lists fully visible on first paint and in tests. */
const INITIAL_ITEM_COUNT = 50;

export interface LibraryPickerListProps {
  filteredItems: LibraryItem[];
  selectedIds: Set<string>;
  allFilteredSelected: boolean;
  handleSelectAllToggle: () => void;
  toggleSelectItem: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
  handleItemDoubleClick: (item: LibraryItem) => void;
  handlePreviewItem: (item: LibraryItem) => void;
  /** When set, the virtual scroller reuses this scroll parent instead of owning its scroll. */
  scrollParent?: HTMLElement | null;
  /** Set `false` when the table should span the full height of its flex parent. */
  fillHeight?: boolean;
  language: string;
  t: (key: string) => string;
}

interface LibraryPickerCellsProps {
  item: LibraryItem;
  isSelected: boolean;
  toggleSelectItem: LibraryPickerListProps['toggleSelectItem'];
  handlePreviewItem: LibraryPickerListProps['handlePreviewItem'];
  language: string;
  t: LibraryPickerListProps['t'];
}

const LibraryPickerCells = React.memo<LibraryPickerCellsProps>(
  ({ item, isSelected, toggleSelectItem, handlePreviewItem, language, t }) => {
    const date = formatLibraryDate(item.timestamp, language);
    const size = formatFileSize(item.size);

    return (
      <>
        <td
          className="py-2 text-center"
          onClick={(event) => {
            event.stopPropagation();
            toggleSelectItem(item.id, event);
          }}
        >
          <Checkbox
            checked={isSelected}
            readOnly
            aria-label={item.name}
            onClick={(event) => {
              event.stopPropagation();
              toggleSelectItem(item.id, event);
            }}
          />
        </td>
        <td className="min-w-0 py-2 pr-2">
          <div className="flex min-w-0 items-center gap-2">
            <LibraryItemThumbnail item={item} size="sm" className="w-8 h-8 rounded-lg" />
            <div className="min-w-0 flex-1">
              <FileNameLabel name={item.name} className="font-medium text-[var(--theme-text-primary)]" />
              <p className="truncate text-micro tabular-nums text-[var(--theme-text-secondary)] @min-[36rem]/picker-list:hidden">
                {date} · {size}
              </p>
              {item.sessionTitle && (
                <p className="text-micro text-[var(--theme-text-tertiary)] truncate">
                  {interpolate(t('libraryFromSession'), { title: item.sessionTitle })}
                </p>
              )}
            </div>
          </div>
        </td>
        <td className="hidden whitespace-nowrap px-3 py-2.5 text-[var(--theme-text-secondary)] @min-[36rem]/picker-list:table-cell">
          {date}
        </td>
        <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-[var(--theme-text-secondary)] @min-[36rem]/picker-list:table-cell">
          {size}
        </td>
        <td className="py-1 text-center" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void handlePreviewItem(item);
            }}
            title={t('libraryPreview')}
            aria-label={t('libraryPreview')}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg align-middle text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)]"
          >
            <Eye size={16} strokeWidth={2} />
          </button>
        </td>
      </>
    );
  },
);
LibraryPickerCells.displayName = 'LibraryPickerCells';

interface LibraryPickerTableContextValue {
  selectedIds: Set<string>;
  toggleSelectItem: LibraryPickerListProps['toggleSelectItem'];
  handleItemDoubleClick: LibraryPickerListProps['handleItemDoubleClick'];
}

interface LibraryPickerTableRowProps extends Omit<React.HTMLAttributes<HTMLTableRowElement>, 'onDoubleClick'> {
  item: LibraryItem;
  context: LibraryPickerTableContextValue;
}

const LibraryPickerTableRow = React.forwardRef<HTMLTableRowElement, LibraryPickerTableRowProps>(
  ({ children, item, context, ...props }, ref) => {
    const { selectedIds, toggleSelectItem, handleItemDoubleClick } = context;
    const isSelected = selectedIds.has(item.id);
    return (
      <tr
        {...props}
        ref={ref}
        tabIndex={0}
        onClick={(event) => toggleSelectItem(item.id, event)}
        onDoubleClick={() => handleItemDoubleClick(item)}
        onKeyDown={(event) => {
          if (event.target === event.currentTarget && (event.key === ' ' || event.key === 'Enter')) {
            event.preventDefault();
            toggleSelectItem(item.id, event);
          }
        }}
        className={`group cursor-pointer transition-colors focus:outline-none focus-visible:bg-[var(--theme-bg-accent)]/10 ${
          isSelected
            ? 'bg-[var(--theme-bg-accent)]/10 hover:bg-[var(--theme-bg-accent)]/15'
            : 'hover:bg-[var(--theme-bg-secondary)]'
        }`}
      >
        {children}
      </tr>
    );
  },
);
LibraryPickerTableRow.displayName = 'LibraryPickerTableRow';

const LibraryPickerTable = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ style, ...props }, ref) => (
    <table {...props} ref={ref} style={style} className="w-full table-fixed border-collapse text-left" />
  ),
);
LibraryPickerTable.displayName = 'LibraryPickerTable';

const LibraryPickerTableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ ...props }, ref) => <thead {...props} ref={ref} />,
);
LibraryPickerTableHead.displayName = 'LibraryPickerTableHead';

const LibraryPickerTableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', ...props }, ref) => (
    <tbody {...props} ref={ref} className={`divide-y divide-[var(--theme-border-secondary)]/50 text-xs ${className}`} />
  ),
);
LibraryPickerTableBody.displayName = 'LibraryPickerTableBody';

const pickerTableComponents: TableComponents<LibraryItem, LibraryPickerTableContextValue> = {
  Table: LibraryPickerTable,
  TableHead: LibraryPickerTableHead,
  TableBody: LibraryPickerTableBody,
  TableRow: LibraryPickerTableRow,
};

export const LibraryPickerList: React.FC<LibraryPickerListProps> = ({
  filteredItems,
  selectedIds,
  allFilteredSelected,
  handleSelectAllToggle,
  toggleSelectItem,
  handleItemDoubleClick,
  handlePreviewItem,
  scrollParent,
  fillHeight = true,
  language,
  t,
}) => {
  const tableContext = React.useMemo<LibraryPickerTableContextValue>(
    () => ({ selectedIds, toggleSelectItem, handleItemDoubleClick }),
    [handleItemDoubleClick, selectedIds, toggleSelectItem],
  );

  const fixedHeaderContent = React.useCallback(() => {
    return (
      <tr className="border-b border-[var(--theme-border-secondary)] text-xs text-[var(--theme-text-tertiary)] font-medium">
        <th scope="col" className="w-10 py-2.5 text-center">
          <Checkbox checked={allFilteredSelected} onChange={handleSelectAllToggle} aria-label={t('librarySelectAll')} />
        </th>
        <th scope="col" className="py-2.5 pr-2 font-normal">
          {t('libraryName')}
        </th>
        <th scope="col" className="hidden w-28 px-3 py-2.5 font-normal @min-[36rem]/picker-list:table-cell">
          {t('libraryModifiedTime')}
        </th>
        <th scope="col" className="hidden w-24 px-3 py-2.5 text-right font-normal @min-[36rem]/picker-list:table-cell">
          {t('librarySize')}
        </th>
        <th scope="col" className="w-11">
          <span className="sr-only">{t('libraryPreview')}</span>
        </th>
      </tr>
    );
  }, [allFilteredSelected, handleSelectAllToggle, t]);

  const itemContent = React.useCallback(
    (_index: number, item: LibraryItem) => (
      <LibraryPickerCells
        item={item}
        isSelected={selectedIds.has(item.id)}
        toggleSelectItem={toggleSelectItem}
        handlePreviewItem={handlePreviewItem}
        language={language}
        t={t}
      />
    ),
    [handlePreviewItem, language, selectedIds, t, toggleSelectItem],
  );

  const table = (withOwnScroll: boolean) => (
    <TableVirtuoso
      {...(scrollParent
        ? { customScrollParent: scrollParent }
        : withOwnScroll
          ? { className: 'custom-scrollbar min-h-0 flex-1', style: { height: '100%' } }
          : {})}
      data={filteredItems}
      initialItemCount={Math.min(INITIAL_ITEM_COUNT, filteredItems.length)}
      computeItemKey={(_index, item) => item.id}
      context={tableContext}
      components={pickerTableComponents}
      fixedHeaderContent={fixedHeaderContent}
      itemContent={itemContent}
    />
  );

  return (
    <div className="@container/picker-list flex min-h-0 w-full min-w-0 flex-1 flex-col">
      {scrollParent ? table(false) : table(fillHeight)}
    </div>
  );
};
