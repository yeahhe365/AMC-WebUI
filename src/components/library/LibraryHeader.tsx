import React, { useRef } from 'react';
import { Search, X, ChevronDown, ChevronLeft, Upload, Image as ImageIcon, FileText, Sparkles } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useLibraryStore } from '@/stores/libraryStore';
import { useMultimodalSearchStore } from '@/stores/multimodalSearchStore';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/shared/DropdownMenu';

interface LibraryHeaderProps {
  onUploadFiles: (files: File[]) => void;
  onCreateNote?: () => void;
  onClose?: () => void;
}

export const LibraryHeader: React.FC<LibraryHeaderProps> = ({ onUploadFiles, onCreateNote, onClose }) => {
  const { t } = useI18n();
  const searchQuery = useLibraryStore((state) => state.searchQuery);
  const setSearchQuery = useLibraryStore((state) => state.setSearchQuery);
  const isNewDropdownOpen = useLibraryStore((state) => state.isNewDropdownOpen);
  const setIsNewDropdownOpen = useLibraryStore((state) => state.setIsNewDropdownOpen);
  const openMultimodalSearch = useMultimodalSearchStore((state) => state.openModal);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onUploadFiles(Array.from(event.target.files));
      event.target.value = '';
      setIsNewDropdownOpen(false);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-8 pt-4 sm:pt-6 pb-4 flex-shrink-0 [@media(max-height:480px)]:py-2">
      <div className="flex items-center gap-2 sm:gap-3">
        {onClose && (
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center p-1.5 -ml-1 pointer-coarse:size-11 rounded-full text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors"
            title={t('back')}
            aria-label={t('back')}
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
        )}
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--theme-text-primary)]">
          {t('libraryTitle')}
        </h1>
      </div>

      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-initial">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--theme-text-tertiary)]">
            <Search size={16} strokeWidth={2} />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label={t('librarySearchPlaceholder')}
            placeholder={t('librarySearchPlaceholder')}
            className="w-full pl-9 pr-11 pointer-coarse:min-h-11 placeholder-shown:pr-2 py-1.5 text-ellipsis text-sm bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] placeholder:text-[var(--theme-text-tertiary)] rounded-full border border-transparent focus:border-[var(--theme-border-focus)] focus:bg-[var(--theme-bg-primary)] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t('historySearchClearAria')}
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-full text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <button
          onClick={() => openMultimodalSearch(searchQuery)}
          className="flex shrink-0 items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-sm font-medium rounded-full border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          title={t('multimodalSearchButtonTooltip')}
          aria-label={t('multimodalSearchTitle')}
        >
          <Sparkles size={15} strokeWidth={2} />
          <span className="hidden @min-[52rem]/library:inline">{t('multimodalSearchTitle')}</span>
        </button>

        <DropdownMenu open={isNewDropdownOpen} onOpenChange={setIsNewDropdownOpen}>
          <DropdownMenuTrigger asChild>
            <button className="flex shrink-0 items-center gap-1.5 px-3.5 py-1.5 pointer-coarse:min-h-11 text-sm font-medium rounded-full bg-[var(--theme-text-primary)] text-[var(--theme-bg-primary)] hover:opacity-90 active:scale-95 transition-all shadow-sm cursor-pointer">
              <span>{t('libraryNew')}</span>
              <ChevronDown
                size={14}
                strokeWidth={2.5}
                className={isNewDropdownOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            sideOffset={6}
            portalled={false}
            className="w-44 rounded-2xl bg-[var(--theme-bg-primary)] border border-[var(--theme-border-secondary)] shadow-xl p-1.5 text-sm pointer-coarse:[&>[role=menuitem]]:min-h-11"
          >
            <DropdownMenuItem
              onClick={() => {
                imageInputRef.current?.click();
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors rounded-lg cursor-pointer"
            >
              <ImageIcon size={16} className="text-[var(--theme-text-secondary)]" />
              <span>{t('libraryUploadImage')}</span>
            </DropdownMenuItem>

            {onCreateNote && (
              <DropdownMenuItem
                onClick={() => {
                  setIsNewDropdownOpen(false);
                  onCreateNote();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors rounded-lg cursor-pointer"
              >
                <FileText size={16} className="text-[var(--theme-text-secondary)]" />
                <span>{t('libraryNote')}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator className="my-1 -mx-1.5 h-px bg-[var(--theme-border-secondary)]" />

            <DropdownMenuItem
              onClick={() => {
                fileInputRef.current?.click();
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors rounded-lg cursor-pointer"
            >
              <Upload size={16} className="text-[var(--theme-text-secondary)]" />
              <span>{t('libraryUpload')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>

          <input ref={fileInputRef} type="file" multiple onChange={handleFileChange} className="hidden" />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
        </DropdownMenu>
      </div>
    </div>
  );
};
