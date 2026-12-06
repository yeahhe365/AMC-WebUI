import React from 'react';
import type { File as GeminiFile } from '@google/genai';
import { Cloud, Loader2 } from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { formatFileSize } from '@/utils/file/fileSize';
import type { AppSettings, ChatSettings } from '@/types';
import { useCloudFilesLogic, type CloudFileCategoryFilter } from './useCloudFilesLogic';
import { CloudFilesHeader } from './CloudFilesHeader';
import { CloudFilesDirectInput } from './CloudFilesDirectInput';
import { CloudFilesToolbar } from './CloudFilesToolbar';
import { CloudFilesTable } from './CloudFilesTable';
import { CloudFilesErrorState } from './CloudFilesErrorState';
import { CloudFilesFooter } from './CloudFilesFooter';

export type { CloudFileCategoryFilter };

export interface CloudFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddFiles?: (files: GeminiFile[]) => void;
  onAddFileById?: (fileId: string) => Promise<void>;
  appSettings: AppSettings;
  currentChatSettings: ChatSettings;
}

export const CloudFilesModal: React.FC<CloudFilesModalProps> = (props) => {
  const { isOpen, onClose } = props;
  const { t } = useI18n();

  const {
    files,
    isLoading,
    isRefreshing,
    fetchError,
    showErrorDetails,
    setShowErrorDetails,
    isNoKeyWarning,
    isPermissionOrProxyError,
    searchQuery,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    selectedFileNames,
    toggleSelectFile,
    allFilteredSelected,
    handleSelectAllToggle,
    directInputId,
    setDirectInputId,
    isAddingDirect,
    directAddError,
    directAddSuccess,
    handleDirectAdd,
    copiedFileName,
    handleCopyId,
    fileToDelete,
    setFileToDelete,
    isBatchDeleteModalOpen,
    setIsBatchDeleteModalOpen,
    isDeleting,
    handleDeleteSingle,
    handleBatchDelete,
    handleConfirmInsert,
    handleRowDoubleClick,
    loadFiles,
    totalBytesUsed,
    quotaPercent,
    filteredFiles,
    searchInputRef,
  } = useCloudFilesLogic(props);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        contentClassName="flex h-[min(760px,calc(100dvh-1rem))] w-full min-w-0 max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl sm:h-[min(760px,calc(100dvh-2rem))]"
        ariaLabel={t('cloudFilesModalTitle')}
      >
        <CloudFilesHeader
          isLoading={isLoading}
          isRefreshing={isRefreshing}
          onRefresh={() => void loadFiles(true)}
          onClose={onClose}
        />

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex min-h-full min-w-0 flex-col">
            <div className="border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/40 px-3 py-2 sm:px-4 [@media(max-height:460px)]:order-last [@media(max-height:460px)]:border-t [@media(max-height:460px)]:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-[var(--theme-text-secondary)]">
                <span className="font-medium">
                  {interpolate(t('cloudFilesStorageQuota'), {
                    used: formatFileSize(totalBytesUsed) || '0 B',
                    total: '20 GB',
                    percent: quotaPercent.toFixed(1),
                  })}
                </span>
                <span className="whitespace-nowrap">
                  {interpolate(t('cloudFilesTotalCount'), { count: files.length.toString() })}
                </span>
              </div>
              <div aria-hidden="true" className="my-1.5 h-1 rounded-full bg-[var(--theme-bg-tertiary)]">
                <div
                  className={`h-full rounded-full transition-[width] ${
                    quotaPercent > 90 ? 'bg-rose-500' : quotaPercent > 75 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
              <p className="text-xs leading-snug text-[var(--theme-text-secondary)]">
                {t('cloudFilesStorageLimitHint')}
              </p>
            </div>

            <CloudFilesDirectInput
              directInputId={directInputId}
              setDirectInputId={setDirectInputId}
              isAddingDirect={isAddingDirect}
              directAddError={directAddError}
              directAddSuccess={directAddSuccess}
              onSubmit={handleDirectAdd}
            />

            <CloudFilesToolbar
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              searchInputRef={searchInputRef}
            />

            <div className="flex min-w-0 flex-1 flex-col px-3 py-2 sm:px-4 sm:py-3">
              {isLoading ? (
                <div
                  role="status"
                  className="flex flex-1 flex-col items-center justify-center gap-2 py-5 text-[var(--theme-text-secondary)]"
                >
                  <Loader2 size={24} className="animate-spin text-[var(--theme-text-link)]" />
                  <p className="text-sm font-medium">{t('cloudFilesRefreshing')}</p>
                </div>
              ) : fetchError ? (
                <CloudFilesErrorState
                  fetchError={fetchError}
                  isNoKeyWarning={isNoKeyWarning}
                  isPermissionOrProxyError={isPermissionOrProxyError}
                  isRefreshing={isRefreshing}
                  showErrorDetails={showErrorDetails}
                  setShowErrorDetails={setShowErrorDetails}
                  onRetry={() => void loadFiles(true)}
                  onCopyId={handleCopyId}
                  copiedFileName={copiedFileName}
                />
              ) : filteredFiles.length === 0 ? (
                <div
                  role="status"
                  className="flex flex-1 flex-col items-center justify-center gap-2 px-2 py-4 text-center"
                >
                  <span className="grid size-9 place-items-center rounded-xl bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)]">
                    <Cloud size={18} aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium text-[var(--theme-text-primary)]">
                    {t(files.length === 0 ? 'cloudFilesEmpty' : 'cloudFilesNoMatches')}
                  </p>
                </div>
              ) : (
                <CloudFilesTable
                  files={filteredFiles}
                  selectedFileNames={selectedFileNames}
                  allFilteredSelected={allFilteredSelected}
                  onSelectAllToggle={handleSelectAllToggle}
                  onToggleSelectFile={toggleSelectFile}
                  onRowDoubleClick={handleRowDoubleClick}
                  onCopyId={handleCopyId}
                  copiedFileName={copiedFileName}
                  onSetFileToDelete={setFileToDelete}
                />
              )}
            </div>
          </div>
        </div>

        <CloudFilesFooter
          selectedCount={selectedFileNames.size}
          onOpenBatchDeleteModal={() => setIsBatchDeleteModalOpen(true)}
          onClose={onClose}
          onConfirmInsert={handleConfirmInsert}
        />
      </Modal>

      {fileToDelete && (
        <ConfirmationModal
          isOpen={!!fileToDelete}
          onClose={() => setFileToDelete(null)}
          onConfirm={() => void handleDeleteSingle()}
          title={t('cloudFilesDelete')}
          message={t('cloudFilesDeleteConfirm')}
          confirmLabel={isDeleting ? t('cloudFilesRefreshing') : t('delete')}
          isDanger
        />
      )}

      {isBatchDeleteModalOpen && (
        <ConfirmationModal
          isOpen={isBatchDeleteModalOpen}
          onClose={() => setIsBatchDeleteModalOpen(false)}
          onConfirm={() => void handleBatchDelete()}
          title={t('cloudFilesDelete')}
          message={interpolate(t('cloudFilesDeleteBatchConfirm'), {
            count: selectedFileNames.size.toString(),
          })}
          confirmLabel={isDeleting ? t('cloudFilesRefreshing') : t('delete')}
          isDanger
        />
      )}
    </>
  );
};
