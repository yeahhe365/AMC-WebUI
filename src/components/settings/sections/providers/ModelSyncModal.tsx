import React, { useId, type RefObject } from 'react';
import { Search } from 'lucide-react';
import type { ModelOption } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { Virtuoso } from 'react-virtuoso';
import { Modal } from '@/components/shared/Modal';
import { useModelSyncLogic } from './model-sync/useModelSyncLogic';
import { ModelSyncHeader } from './model-sync/ModelSyncHeader';
import { ModelSyncFilterBar } from './model-sync/ModelSyncFilterBar';
import { ModelSyncBatchActionsBar } from './model-sync/ModelSyncBatchActionsBar';
import { ModelSyncItemRow } from './model-sync/ModelSyncItemRow';
import { ModelSyncFooter } from './model-sync/ModelSyncFooter';

export interface ModelSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  connectionName: string;
  templateId?: string;
  remoteModels: ModelOption[];
  existingModels: ModelOption[];
  onApply: (reconciledModels: ModelOption[]) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

export const ModelSyncModal: React.FC<ModelSyncModalProps> = ({
  isOpen,
  onClose,
  connectionName,
  templateId,
  remoteModels,
  existingModels,
  onApply,
  returnFocusRef,
}) => {
  const { t } = useI18n();
  const titleId = useId();

  const {
    filterTab,
    setFilterTab,
    searchQuery,
    setSearchQuery,
    stats,
    newModels,
    staleModels,
    selectedNewIds,
    selectedStaleRemoveIds,
    displayItems,
    toggleNewModel,
    toggleStaleModel,
    toggleAllNew,
    selectAllStaleForRemoval,
    handleConfirm,
  } = useModelSyncLogic({
    remoteModels,
    existingModels,
    onApply,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      returnFocusRef={returnFocusRef}
      contentClassName="@container/model-sync flex h-[min(40rem,calc(100dvh-1rem))] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] shadow-2xl sm:h-[min(40rem,calc(100dvh-2rem))]"
    >
      <ModelSyncHeader
        titleId={titleId}
        connectionName={connectionName}
        totalRemote={stats.totalRemote}
        onClose={onClose}
      />

      <ModelSyncFilterBar
        filterTab={filterTab}
        setFilterTab={setFilterTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        totalRemote={stats.totalRemote}
        newCount={stats.newCount}
        existingCount={stats.existingCount}
        staleCount={stats.staleCount}
      />

      <ModelSyncBatchActionsBar
        newModelsCount={newModels.length}
        staleModelsCount={staleModels.length}
        selectedNewCount={selectedNewIds.size}
        selectedStaleCount={selectedStaleRemoveIds.size}
        displayItemsCount={displayItems.length}
        toggleAllNew={toggleAllNew}
        selectAllStaleForRemoval={selectAllStaleForRemoval}
      />

      <div className="min-h-0 flex-1 px-3 py-1.5 sm:px-4">
        {displayItems.length === 0 ? (
          <div className="flex h-full items-center justify-center gap-2 text-center text-[var(--theme-text-secondary)]">
            <Search size={16} aria-hidden="true" />
            <p className="text-sm">{t('thirdPartyNoMatchingModels')}</p>
          </div>
        ) : (
          <Virtuoso
            className="custom-scrollbar h-full overscroll-contain"
            aria-label={t('thirdPartyModelsLabel')}
            tabIndex={0}
            data={displayItems}
            initialItemCount={Math.min(displayItems.length, 50)}
            computeItemKey={(_index, item) => `${item.status}-${item.model.id}`}
            itemContent={(_index, { model, status }) => (
              <ModelSyncItemRow
                model={model}
                status={status}
                templateId={templateId}
                isNewChecked={status === 'new' && selectedNewIds.has(model.id)}
                isStaleChecked={status === 'stale' && selectedStaleRemoveIds.has(model.id)}
                onToggleNew={toggleNewModel}
                onToggleStale={toggleStaleModel}
              />
            )}
          />
        )}
      </div>

      <ModelSyncFooter
        selectedStaleCount={selectedStaleRemoveIds.size}
        selectedNewCount={selectedNewIds.size}
        onClose={onClose}
        onConfirm={handleConfirm}
      />
    </Modal>
  );
};
