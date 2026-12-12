import React from 'react';
import {
  SlidersHorizontal,
  LayoutGrid,
  List,
  MessageSquarePlus,
  Download,
  Trash2,
  Upload,
  Sparkles,
  FileText,
  FileSpreadsheet,
  Presentation,
  Check,
  RotateCcw,
  ArrowUpDown,
  Layers,
  X,
  CheckSquare,
  MoreHorizontal,
} from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useLibraryStore } from '@/stores/libraryStore';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/shared/Popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';
import { interpolate } from '@/i18n/interpolate';
import type { LibraryCategoryFilter, LibraryFileTypeFilter, LibrarySortOption } from '@/types';

interface LibraryToolbarProps {
  selectedCount: number;
  totalCount?: number;
  onStartChat: () => void;
  onDownloadSelected: () => void;
  onDeleteSelected: () => void;
  onSelectAll?: () => void;
  onInvertSelection?: () => void;
}

export const LibraryToolbar: React.FC<LibraryToolbarProps> = ({
  selectedCount,
  totalCount,
  onStartChat,
  onDownloadSelected,
  onDeleteSelected,
  onSelectAll,
  onInvertSelection,
}) => {
  const { t } = useI18n();
  const viewMode = useLibraryStore((state) => state.viewMode);
  const setViewMode = useLibraryStore((state) => state.setViewMode);
  const categoryFilter = useLibraryStore((state) => state.categoryFilter);
  const setCategoryFilter = useLibraryStore((state) => state.setCategoryFilter);
  const sourceFilter = useLibraryStore((state) => state.sourceFilter);
  const setSourceFilter = useLibraryStore((state) => state.setSourceFilter);
  const fileTypeFilter = useLibraryStore((state) => state.fileTypeFilter);
  const setFileTypeFilter = useLibraryStore((state) => state.setFileTypeFilter);
  const sortOption = useLibraryStore((state) => state.sortOption);
  const setSortOption = useLibraryStore((state) => state.setSortOption);
  const clearSelection = useLibraryStore((state) => state.clearSelection);
  const isFilterMenuOpen = useLibraryStore((state) => state.isFilterMenuOpen);
  const setIsFilterMenuOpen = useLibraryStore((state) => state.setIsFilterMenuOpen);

  const categories: {
    key: LibraryCategoryFilter;
    labelKey: 'libraryTabAll' | 'libraryTabImages' | 'libraryTabDocuments' | 'libraryTabAudio' | 'libraryTabVideo';
  }[] = [
    { key: 'all', labelKey: 'libraryTabAll' },
    { key: 'image', labelKey: 'libraryTabImages' },
    { key: 'document', labelKey: 'libraryTabDocuments' },
    { key: 'audio', labelKey: 'libraryTabAudio' },
    { key: 'video', labelKey: 'libraryTabVideo' },
  ];

  const hasAdvancedFilters = sourceFilter !== 'all' || fileTypeFilter !== 'all' || sortOption !== 'date_desc';

  const handleResetFilters = () => {
    setSourceFilter('all');
    setFileTypeFilter('all');
    setSortOption('date_desc');
    setIsFilterMenuOpen(false);
  };

  const handleSelectSubtype = (type: LibraryFileTypeFilter) => {
    setFileTypeFilter(type);
    if (type !== 'all' && (categoryFilter === 'image' || categoryFilter === 'audio' || categoryFilter === 'video')) {
      setCategoryFilter('document');
    }
    setIsFilterMenuOpen(false);
  };

  if (selectedCount > 0) {
    const selectionButtonClass =
      'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]';

    return (
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-primary)] px-3 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={clearSelection}
            aria-label={t('libraryDeselectAll')}
            title={t('libraryDeselectAll')}
            className={selectionButtonClass}
          >
            <X size={18} strokeWidth={2} />
          </button>
          <span role="status" className="min-w-0 truncate text-sm font-medium text-[var(--theme-text-primary)]">
            {interpolate(t('librarySelectedCount'), { count: selectedCount })}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onStartChat}
            aria-label={t('libraryStartChat')}
            title={t('libraryStartChat')}
            className="inline-flex h-10 min-w-10 max-w-[42vw] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--theme-text-primary)] px-3 text-sm font-medium text-[var(--theme-bg-primary)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-border-focus)]"
          >
            <MessageSquarePlus size={16} className="shrink-0" />
            <span className="truncate">{t('libraryStartChat')}</span>
          </button>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t('librarySelectionActions')}
                title={t('librarySelectionActions')}
                className={selectionButtonClass}
              >
                <MoreHorizontal size={19} strokeWidth={2} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="min-h-10" onSelect={onDownloadSelected}>
                <Download size={16} /> {t('libraryDownload')}
              </DropdownMenuItem>
              {onSelectAll && totalCount !== undefined && selectedCount < totalCount && (
                <DropdownMenuItem className="min-h-10" onSelect={onSelectAll}>
                  <CheckSquare size={16} /> {t('librarySelectAll')}
                </DropdownMenuItem>
              )}
              {onInvertSelection && totalCount !== undefined && totalCount > 0 && (
                <DropdownMenuItem className="min-h-10" onSelect={onInvertSelection}>
                  <RotateCcw size={16} /> {t('libraryInvertSelection')}
                </DropdownMenuItem>
              )}
              {viewMode === 'list' ? (
                <DropdownMenuItem className="min-h-10" onSelect={() => setViewMode('grid')}>
                  <LayoutGrid size={16} /> {t('libraryViewGrid')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem className="min-h-10" onSelect={() => setViewMode('list')}>
                  <List size={16} /> {t('libraryViewList')}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-10" variant="danger" onSelect={onDeleteSelected}>
                <Trash2 size={16} /> {t('libraryDelete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--theme-border-primary)] px-4 py-2 sm:px-8 sm:py-3">
      <div className="flex max-w-full flex-wrap items-center gap-1">
        {categories.map((cat) => {
          const isActive = categoryFilter === cat.key && fileTypeFilter === 'all';
          return (
            <button
              key={cat.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setCategoryFilter(cat.key);
                setFileTypeFilter('all');
              }}
              className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-2.5 text-sm font-medium transition-colors sm:px-3.5 ${
                isActive
                  ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                  : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'
              }`}
            >
              {t(cat.labelKey)}
            </button>
          );
        })}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-3">
        <Popover open={isFilterMenuOpen} onOpenChange={setIsFilterMenuOpen}>
          <PopoverTrigger asChild>
            <button
              aria-label={t('filter')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                hasAdvancedFilters || isFilterMenuOpen
                  ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                  : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)]'
              }`}
            >
              <SlidersHorizontal size={18} strokeWidth={2} />
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="end"
            sideOffset={8}
            className="max-h-[var(--radix-popover-content-available-height)] w-64 max-w-[var(--radix-popover-content-available-width)] overflow-y-auto overscroll-contain rounded-2xl p-2 text-sm custom-scrollbar"
          >
            <div className="px-2.5 py-1 text-xs font-semibold text-[var(--theme-text-tertiary)] uppercase tracking-wider">
              {t('librarySource')}
            </div>
            <button
              onClick={() => {
                setSourceFilter('all');
                setIsFilterMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <Layers size={14} className="text-[var(--theme-text-secondary)]" />
                <span>{t('librarySourceAll')}</span>
              </span>
              {sourceFilter === 'all' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>
            <button
              onClick={() => {
                setSourceFilter('uploaded');
                setIsFilterMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <Upload size={14} className="text-[var(--theme-text-secondary)]" />
                <span>{t('librarySourceUploaded')}</span>
              </span>
              {sourceFilter === 'uploaded' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>
            <button
              onClick={() => {
                setSourceFilter('generated');
                setIsFilterMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <Sparkles size={14} className="text-[var(--theme-text-secondary)]" />
                <span>{t('librarySourceGenerated')}</span>
              </span>
              {sourceFilter === 'generated' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>

            <div className="my-1.5 border-t border-[var(--theme-border-secondary)]" />

            <div className="px-2.5 py-1 text-xs font-semibold text-[var(--theme-text-tertiary)] uppercase tracking-wider">
              {t('libraryDocFormats')}
            </div>
            <button
              onClick={() => handleSelectSubtype('all')}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileText size={14} className="text-[var(--theme-text-secondary)]" />
                <span>{t('libraryDocFormatAll')}</span>
              </span>
              {fileTypeFilter === 'all' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>
            <button
              onClick={() => handleSelectSubtype('pdf')}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileText size={14} className="text-red-500" />
                <span>PDF</span>
              </span>
              {fileTypeFilter === 'pdf' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>
            <button
              onClick={() => handleSelectSubtype('spreadsheet')}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet size={14} className="text-emerald-500" />
                <span>{t('libraryFileTypeSpreadsheet')}</span>
              </span>
              {fileTypeFilter === 'spreadsheet' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>
            <button
              onClick={() => handleSelectSubtype('presentation')}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <Presentation size={14} className="text-amber-500" />
                <span>{t('libraryFileTypePresentation')}</span>
              </span>
              {fileTypeFilter === 'presentation' && <Check size={14} className="text-[var(--theme-text-link)]" />}
            </button>

            <div className="my-1.5 border-t border-[var(--theme-border-secondary)]" />

            <div className="px-2.5 py-1 text-xs font-semibold text-[var(--theme-text-tertiary)] uppercase tracking-wider flex items-center gap-1.5">
              <ArrowUpDown size={12} />
              <span>{t('librarySort')}</span>
            </div>
            {(
              [
                { key: 'date_desc', labelKey: 'librarySortDateDesc' },
                { key: 'date_asc', labelKey: 'librarySortDateAsc' },
                { key: 'size_desc', labelKey: 'librarySortSizeDesc' },
                { key: 'size_asc', labelKey: 'librarySortSizeAsc' },
                { key: 'name_asc', labelKey: 'librarySortNameAsc' },
                { key: 'name_desc', labelKey: 'librarySortNameDesc' },
              ] as { key: LibrarySortOption; labelKey: string }[]
            ).map((sort) => (
              <button
                key={sort.key}
                onClick={() => {
                  setSortOption(sort.key);
                  setIsFilterMenuOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
              >
                <span>{t(sort.labelKey)}</span>
                {sortOption === sort.key && <Check size={14} className="text-[var(--theme-text-link)]" />}
              </button>
            ))}

            {hasAdvancedFilters && (
              <>
                <div className="my-1.5 border-t border-[var(--theme-border-secondary)]" />
                <button
                  onClick={handleResetFilters}
                  className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--theme-text-secondary)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                >
                  <RotateCcw size={13} />
                  <span>{t('libraryResetFilters')}</span>
                </button>
              </>
            )}
          </PopoverContent>
        </Popover>

        <div className="flex items-center gap-1 border-l border-[var(--theme-border-secondary)] pl-2">
          <button
            onClick={() => setViewMode('grid')}
            aria-label={t('libraryViewGrid')}
            title={t('libraryViewGrid')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'grid'
                ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'
            }`}
          >
            <LayoutGrid size={18} strokeWidth={2} />
          </button>
          <button
            onClick={() => setViewMode('list')}
            aria-label={t('libraryViewList')}
            title={t('libraryViewList')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'list'
                ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'
            }`}
          >
            <List size={18} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
};
