import React, { useEffect, useRef } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { useLibraryStore } from '@/stores/libraryStore';
import type { LibraryItem } from '@/types';
import { formatLibraryDate } from '@/utils/library/libraryFiles';
import { formatFileSize } from '@/utils/file/fileSize';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { LibraryItemActions, type LibraryItemActionHandlers } from './LibraryItemActions';
import { LibraryItemThumbnail } from './LibraryItemThumbnail';
import { interpolate } from '@/i18n/interpolate';

interface LibraryListViewProps extends LibraryItemActionHandlers {
  items: LibraryItem[];
  onJumpToSession?: (sessionId: string) => void;
  onToggleSelect?: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
}

interface LibraryListRowProps extends LibraryItemActionHandlers {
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
const checkboxClass =
  'size-4 cursor-pointer rounded border-[var(--theme-border-secondary)] accent-[var(--theme-accent)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]';

const LibraryListRow = React.memo<LibraryListRowProps>(
  ({ item, isSelected, hasSelection, onToggleSelect, onJumpToSession, t, language, ...actions }) => {
    const date = formatLibraryDate(item.timestamp, language);
    const size = formatFileSize(item.size);
    const sessionId = item.sessionId;
    const source = item.sessionTitle && interpolate(t('libraryFromSession'), { title: item.sessionTitle });

    return (
      <tr
        role="row"
        tabIndex={0}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection) {
            onToggleSelect(item.id, event);
          } else {
            actions.onPreviewItem(item);
          }
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          if (event.key === ' ' && (event.metaKey || event.ctrlKey || event.shiftKey || hasSelection)) {
            onToggleSelect(item.id, event);
          } else {
            actions.onPreviewItem(item);
          }
        }}
        onDoubleClick={hasSelection ? () => actions.onPreviewItem(item) : undefined}
        className={`${rowLayout} min-h-16 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--theme-border-focus)] ${
          isSelected ? 'bg-[var(--theme-bg-accent)]/8' : 'hover:bg-[var(--theme-bg-tertiary)]/45'
        }`}
      >
        <td
          role="cell"
          className="h-full py-1 text-center"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelect(item.id, event);
          }}
        >
          <span className="inline-flex h-full min-h-10 w-full items-center justify-center align-middle">
            <input
              type="checkbox"
              checked={isSelected}
              readOnly
              onClick={(event) => {
                event.stopPropagation();
                onToggleSelect(item.id, event);
              }}
              aria-label={`Select ${item.name}`}
              className={checkboxClass}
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
                    className="hidden shrink-0 rounded border border-[var(--theme-text-link)]/20 bg-[var(--theme-text-link)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--theme-text-link)] @min-[46rem]/library:inline-flex"
                    title={`Files API: ${item.fileApiName}`}
                  >
                    Files API
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xs text-[var(--theme-text-secondary)]">
                <span className="shrink-0 @min-[46rem]/library:hidden">
                  {date} · {size}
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
      </tr>
    );
  },
);

LibraryListRow.displayName = 'LibraryListRow';

export const LibraryListView: React.FC<LibraryListViewProps> = ({
  items,
  onJumpToSession,
  onToggleSelect,
  ...actions
}) => {
  const { t, language } = useI18n();
  const selectedFileIds = useLibraryStore((state) => state.selectedFileIds);
  const storeToggleSelect = useLibraryStore((state) => state.toggleSelectFile);
  const selectAllFiles = useLibraryStore((state) => state.selectAllFiles);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  const allSelected = items.length > 0 && items.every((item) => selectedFileIds.has(item.id));
  const someSelected = items.some((item) => selectedFileIds.has(item.id)) && !allSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected;
  }, [someSelected]);

  return (
    <table role="table" className="block w-full table-fixed border-collapse text-left @min-[46rem]/library:table">
      <thead role="rowgroup" className="block @min-[46rem]/library:table-header-group">
        <tr
          role="row"
          className={`${rowLayout} border-b border-[var(--theme-border-primary)] text-xs text-[var(--theme-text-secondary)]`}
        >
          <th role="columnheader" className="w-full text-center @min-[46rem]/library:w-16">
            <label className="inline-flex h-10 w-full cursor-pointer items-center justify-center">
              <input
                ref={headerCheckboxRef}
                type="checkbox"
                checked={allSelected}
                onChange={() => selectAllFiles(items.map((item) => item.id))}
                aria-label={t('librarySelectAll')}
                className={checkboxClass}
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
      </thead>
      <tbody
        role="rowgroup"
        className="block divide-y divide-[var(--theme-border-secondary)]/50 @min-[46rem]/library:table-row-group"
      >
        {items.map((item) => (
          <LibraryListRow
            key={item.id}
            item={item}
            isSelected={selectedFileIds.has(item.id)}
            hasSelection={selectedFileIds.size > 0}
            onJumpToSession={onJumpToSession}
            onToggleSelect={onToggleSelect ?? storeToggleSelect}
            t={t}
            language={language}
            {...actions}
          />
        ))}
      </tbody>
    </table>
  );
};
