import React from 'react';
import type { ChatSearchTarget } from '@/stores/chatStore';
import { Modal } from '@/components/shared/Modal';
import { useI18n } from '@/contexts/I18nContext';
import { useMultimodalSearchLogic } from './useMultimodalSearchLogic';
import { MultimodalSearchHeader } from './MultimodalSearchHeader';
import { MultimodalSearchInputBar } from './MultimodalSearchInputBar';
import { MultimodalSearchResultsView } from './MultimodalSearchResultsView';
import { MultimodalSearchActionBar } from './MultimodalSearchActionBar';

export const MultimodalSearchModal: React.FC<{
  onSelectSession: (sessionId: string, searchTarget?: ChatSearchTarget) => void;
}> = ({ onSelectSession }) => {
  const { t } = useI18n();
  const logic = useMultimodalSearchLogic(onSelectSession);

  if (!logic.isOpen) return null;

  return (
    <Modal
      isOpen={logic.isOpen}
      onClose={logic.closeModal}
      initialFocusRef={logic.searchInputRef}
      contentClassName="flex max-h-[88dvh] w-[94vw] max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl"
      ariaLabel={t('multimodalSearchTitle')}
    >
      <div className="custom-scrollbar contents overscroll-contain [@media(max-height:560px)]:block [@media(max-height:560px)]:overflow-y-auto">
        <MultimodalSearchHeader
          isAutoIndexEnabled={logic.isAutoIndexEnabled}
          setIsAutoIndexEnabled={logic.setIsAutoIndexEnabled}
          isIndexing={logic.isIndexing}
          onTriggerIndexing={logic.triggerIndexing}
          onClose={logic.closeModal}
        />

        <MultimodalSearchInputBar
          searchInputRef={logic.searchInputRef}
          fileInputRef={logic.fileInputRef}
          searchQuery={logic.searchQuery}
          setSearchQuery={logic.setSearchQuery}
          searchImagePreviewUrl={logic.searchImagePreviewUrl}
          clearSearchImage={logic.clearSearchImage}
          categoryFilter={logic.categoryFilter}
          setCategoryFilter={logic.setCategoryFilter}
          isSearching={logic.isSearching}
          isDragOver={logic.isDragOver}
          handleKeyDown={logic.handleKeyDown}
          handleImageSelect={logic.handleImageSelect}
          handleDragOver={logic.handleDragOver}
          handleDragLeave={logic.handleDragLeave}
          handleDrop={logic.handleDrop}
          executeSearch={logic.executeSearch}
        />

        <MultimodalSearchResultsView
          isIndexing={logic.isIndexing}
          indexProgress={logic.indexProgress}
          indexedCount={logic.indexedCount}
          searchError={logic.searchError}
          indexError={logic.indexError}
          isSearching={logic.isSearching}
          hasSearched={logic.hasSearched}
          results={logic.results}
          selectedResultIds={logic.selectedResultIds}
          isInserting={logic.isInserting}
          onToggleSelect={logic.handleToggleSelect}
          onInsertSingleItem={logic.handleInsertSingleItem}
          onDownloadItem={logic.handleDownloadItem}
          onJumpToSession={logic.handleJumpToSession}
        />
      </div>

      <MultimodalSearchActionBar
        selectedCount={logic.results.length > 0 ? logic.selectedResultIds.size : 0}
        totalResultsCount={logic.results.length}
        isInserting={logic.isInserting}
        onSelectAllToggle={logic.handleSelectAllToggle}
        onClearSelection={() => logic.setSelectedResultIds(new Set())}
        onBatchInsert={logic.handleBatchInsert}
      />
    </Modal>
  );
};
