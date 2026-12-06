import React from 'react';
import { Eye } from 'lucide-react';
import { LibraryItemThumbnail } from '@/components/library/LibraryItemThumbnail';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { interpolate } from '@/i18n/interpolate';
import { formatFileSize } from '@/utils/file/fileSize';
import { formatLibraryDate } from '@/utils/library/libraryFiles';
import type { LibraryItem } from '@/types';

export interface LibraryPickerListProps {
  filteredItems: LibraryItem[];
  selectedIds: Set<string>;
  allFilteredSelected: boolean;
  handleSelectAllToggle: () => void;
  toggleSelectItem: (id: string, event?: React.MouseEvent | React.KeyboardEvent) => void;
  handleItemDoubleClick: (item: LibraryItem) => void;
  handlePreviewItem: (item: LibraryItem) => void;
  language: string;
  t: (key: string) => string;
}

export const LibraryPickerList: React.FC<LibraryPickerListProps> = ({
  filteredItems,
  selectedIds,
  allFilteredSelected,
  handleSelectAllToggle,
  toggleSelectItem,
  handleItemDoubleClick,
  handlePreviewItem,
  language,
  t,
}) => {
  return (
    <div className="@container/picker-list w-full min-w-0">
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--theme-border-secondary)] text-xs text-[var(--theme-text-tertiary)] font-medium">
            <th scope="col" className="w-10 py-2.5 text-center">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={handleSelectAllToggle}
                className="rounded border-[var(--theme-border-secondary)] text-[var(--theme-accent)] focus:ring-[var(--theme-accent)] cursor-pointer"
                aria-label={t('librarySelectAll')}
              />
            </th>
            <th scope="col" className="py-2.5 pr-2 font-normal">
              {t('libraryName')}
            </th>
            <th scope="col" className="hidden w-28 px-3 py-2.5 font-normal @min-[36rem]/picker-list:table-cell">
              {t('libraryModifiedTime')}
            </th>
            <th
              scope="col"
              className="hidden w-24 px-3 py-2.5 text-right font-normal @min-[36rem]/picker-list:table-cell"
            >
              {t('librarySize')}
            </th>
            <th scope="col" className="w-11">
              <span className="sr-only">{t('libraryPreview')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--theme-border-secondary)]/50 text-xs">
          {filteredItems.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const date = formatLibraryDate(item.timestamp, language);
            const size = formatFileSize(item.size);

            return (
              <tr
                key={item.id}
                tabIndex={0}
                onClick={(event) => toggleSelectItem(item.id, event)}
                onDoubleClick={() => handleItemDoubleClick(item)}
                onKeyDown={(event) => {
                  if (event.target === event.currentTarget && (event.key === ' ' || event.key === 'Enter')) {
                    event.preventDefault();
                    toggleSelectItem(item.id, event);
                  }
                }}
                className={`group cursor-pointer transition-colors focus:outline-none focus-visible:bg-[var(--theme-accent)]/10 ${
                  isSelected
                    ? 'bg-[var(--theme-accent)]/10 hover:bg-[var(--theme-accent)]/15'
                    : 'hover:bg-[var(--theme-bg-secondary)]'
                }`}
              >
                <td
                  className="py-2 text-center"
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleSelectItem(item.id, event);
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    readOnly
                    aria-label={item.name}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleSelectItem(item.id, event);
                    }}
                    className="rounded border-[var(--theme-border-secondary)] text-[var(--theme-accent)] focus:ring-[var(--theme-accent)] cursor-pointer"
                  />
                </td>
                <td className="min-w-0 py-2 pr-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <LibraryItemThumbnail item={item} size="sm" className="w-8 h-8 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <FileNameLabel name={item.name} className="font-medium text-[var(--theme-text-primary)]" />
                      <p className="truncate text-[11px] tabular-nums text-[var(--theme-text-secondary)] @min-[36rem]/picker-list:hidden">
                        {date} · {size}
                      </p>
                      {item.sessionTitle && (
                        <p className="text-[11px] text-[var(--theme-text-tertiary)] truncate">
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
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
