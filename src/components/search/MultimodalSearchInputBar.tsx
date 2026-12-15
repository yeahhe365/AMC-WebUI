import React, { type ChangeEvent, type DragEvent, type KeyboardEvent, type RefObject } from 'react';
import { Search, X, Image as ImageIcon, RotateCw } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { MultimodalMediaCategory } from '@/services/embedding/embeddingTypes';

export interface MultimodalSearchInputBarProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchImagePreviewUrl: string | null;
  clearSearchImage: () => void;
  categoryFilter: MultimodalMediaCategory | 'all';
  setCategoryFilter: (category: MultimodalMediaCategory | 'all') => void;
  isSearching: boolean;
  isDragOver: boolean;
  handleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  handleImageSelect: (event: ChangeEvent<HTMLInputElement>) => void;
  handleDragOver: (event: DragEvent) => void;
  handleDragLeave: () => void;
  handleDrop: (event: DragEvent) => void;
  executeSearch: () => void | Promise<void>;
}

export const MultimodalSearchInputBar: React.FC<MultimodalSearchInputBarProps> = ({
  searchInputRef,
  fileInputRef,
  searchQuery,
  setSearchQuery,
  searchImagePreviewUrl,
  clearSearchImage,
  categoryFilter,
  setCategoryFilter,
  isSearching,
  isDragOver,
  handleKeyDown,
  handleImageSelect,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  executeSearch,
}) => {
  const { t } = useI18n();

  const categories: { key: MultimodalMediaCategory | 'all'; label: string }[] = [
    { key: 'all', label: t('multimodalSearchAll') },
    { key: 'image', label: t('libraryTabImages') },
    { key: 'document', label: t('libraryTabDocuments') },
    { key: 'audio', label: t('libraryTabAudio') },
    { key: 'video', label: t('libraryTabVideo') },
  ];

  return (
    <div
      className={`flex shrink-0 flex-col gap-2 border-b border-[var(--theme-border-primary)] px-4 py-3 transition-colors sm:px-6 ${
        isDragOver ? 'bg-[var(--theme-bg-tertiary)]' : ''
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex items-center gap-2">
        <div className="relative flex min-w-0 flex-1 items-center rounded-full bg-[var(--theme-bg-tertiary)] py-1 pr-1 pl-3 transition-all focus-within:ring-1 focus-within:ring-[var(--theme-border-focus)] sm:py-2 sm:pr-3">
          <Search size={18} className="mr-2.5 hidden shrink-0 text-[var(--theme-text-tertiary)] sm:block" />
          <input
            ref={searchInputRef}
            type="text"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label={t('multimodalSearchPlaceholder')}
            placeholder={t('multimodalSearchPlaceholder')}
            className="min-w-0 flex-1 border-none bg-transparent text-base text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)] sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
                void executeSearch();
              }}
              aria-label={t('clear')}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--theme-text-tertiary)] transition-colors hover:text-[var(--theme-text-primary)] sm:mr-1 sm:size-auto sm:p-1"
            >
              <X size={15} />
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--theme-text-tertiary)] transition-colors hover:text-[var(--theme-text-primary)] sm:size-auto sm:p-1"
            title={t('multimodalSearchByImage')}
            aria-label={t('multimodalSearchByImage')}
          >
            <ImageIcon size={17} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void executeSearch()}
          disabled={isSearching}
          title={t('search')}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--theme-text-primary)] text-sm font-medium text-[var(--theme-bg-primary)] shadow-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 sm:size-auto sm:px-4 sm:py-2"
        >
          {isSearching ? <RotateCw size={15} className="animate-spin" /> : <Search size={15} />}
          <span className="max-sm:sr-only">{t('search')}</span>
        </button>
      </div>

      {searchImagePreviewUrl && (
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--theme-bg-secondary)] border border-[var(--theme-border-primary)] w-fit text-xs">
          <img
            src={searchImagePreviewUrl}
            alt="Search reference"
            className="w-8 h-8 object-cover rounded-lg border border-[var(--theme-border-primary)]"
          />
          <span className="font-medium text-[var(--theme-text-primary)]">
            {searchQuery.trim() ? t('multimodalSearchCombinedQuery') : t('multimodalSearchByImage')}
          </span>
          <button
            type="button"
            onClick={clearSearchImage}
            className="p-1 rounded-full text-[var(--theme-text-tertiary)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
            title={t('multimodalSearchRemoveImage')}
            aria-label={t('multimodalSearchRemoveImage')}
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1">
        {categories.map((cat) => {
          const isActive = categoryFilter === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              aria-pressed={isActive}
              className={`px-3 py-1 text-xs sm:text-sm font-medium rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]'
                  : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
