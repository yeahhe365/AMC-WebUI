import React, { useState, useCallback } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ModelOption, ThirdPartyApiProtocol, ThirdPartyTemplateId } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { useLatestCallback } from '@/hooks/ui/useLatestCallback';
import { interpolate } from '@/i18n/interpolate';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { toastSuccess, toastWarning } from '@/stores/toastStore';
import { enrichModelMetadata } from '@/utils/model/knownModelsCatalog';
import type { StoredModelProbeResult } from '@/stores/providerUiStore';
import { ProviderModelToolbar } from './ProviderModelToolbar';
import { ProviderBatchActionBar } from './ProviderBatchActionBar';
import { ProviderModelRow } from './ProviderModelRow';
import { ProviderAddModelForm } from './ProviderAddModelForm';
import { ProviderNoModelsCard } from './ProviderNoModelsCard';
import { ModelConfigModal } from '@/components/settings/sections/providers/ModelConfigModal';
import { useProviderModelFilter } from './useProviderModelFilter';
import { useProviderBatchActions } from './useProviderBatchActions';

const EMPTY_PROBE_RESULTS: Record<string, StoredModelProbeResult> = {};

export interface ProviderModelListSectionProps {
  providerId: string;
  providerName: string;
  protocol?: ThirdPartyApiProtocol | 'gemini';
  templateId?: ThirdPartyTemplateId;
  models: ModelOption[];
  onUpdateModels: (updated: ModelOption[]) => void;
  onProbeSingleModel: (modelId: string) => Promise<void>;
  onProbeBatchModels: (models: ModelOption[]) => Promise<void>;
  isProbingBatch?: boolean;
  probingModelIds?: Set<string>;
  modelProbeResults?: Record<string, StoredModelProbeResult>;
  onStopProbe?: () => void;
  batchProgress?: { completed: number; total: number } | null;
  onSyncRemoteModels?: () => void;
  syncButtonRef?: React.Ref<HTMLButtonElement>;
  isSyncingRemoteModels?: boolean;
  onResetDefaultModels?: () => void;
}

export const ProviderModelListSection: React.FC<ProviderModelListSectionProps> = ({
  providerId,
  providerName,
  protocol = providerId === 'gemini' ? undefined : 'openai-compatible',
  templateId,
  models,
  onUpdateModels,
  onProbeSingleModel,
  onProbeBatchModels,
  isProbingBatch = false,
  probingModelIds = new Set(),
  modelProbeResults = EMPTY_PROBE_RESULTS,
  onStopProbe = () => {},
  batchProgress = null,
  onSyncRemoteModels,
  syncButtonRef,
  isSyncingRemoteModels = false,
  onResetDefaultModels,
}) => {
  const { t } = useI18n();

  const [configModalModel, setConfigModalModel] = useState<ModelOption | null>(null);
  const [isAddingModel, setIsAddingModel] = useState(false);

  const {
    modelSearch,
    setModelSearch,
    isModelSearchOpen,
    setIsModelSearchOpen,
    activeCapabilityTab,
    setActiveCapabilityTab,
    capabilityCounts,
    filteredModels,
    groupedModels,
    groupsCollapsed,
    toggleGroupCollapse,
    toggleAllGroups,
  } = useProviderModelFilter({
    providerId,
    providerName,
    models,
  });

  const {
    isBatchMode,
    setIsBatchMode,
    selectedModelIds,
    setSelectedModelIds,
    isAllVisibleSelected,
    isPartialSelected,
    handleToggleSelectAll,
    handleInvertSelection,
    handleBatchSetVisible,
    handleBatchDelete,
    handleBatchProbeSelected,
    handleToggleSelectModel,
    handleExitBatchMode,
  } = useProviderBatchActions({
    providerId,
    models,
    filteredModels,
    onUpdateModels,
    onProbeBatchModels,
  });

  const [modelPendingDelete, setModelPendingDelete] = useState<ModelOption | null>(null);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState(false);

  const probeSingleModel = useLatestCallback(onProbeSingleModel);
  const updateSingleModel = useLatestCallback((modelId: string, updates: Partial<ModelOption>) => {
    const updated = models.map((model) => (model.id === modelId ? { ...model, ...updates } : model));
    onUpdateModels(updated);
  });

  const deleteSingleModel = useCallback(
    (modelId: string) => {
      const updated = models.filter((model) => model.id !== modelId);
      onUpdateModels(updated);
      toastSuccess(t('thirdPartyToastDeleted') || 'Model deleted');
    },
    [models, onUpdateModels, t],
  );

  const handleConfirmDeleteSingle = useCallback(() => {
    if (!modelPendingDelete) return;
    deleteSingleModel(modelPendingDelete.id);
    setModelPendingDelete(null);
  }, [deleteSingleModel, modelPendingDelete]);

  const handleConfirmAddModel = useCallback(
    (trimmedId: string, trimmedName: string) => {
      const existing = models.find((model) => model.id === trimmedId);
      if (existing) {
        toastWarning(t('thirdPartyToastModelIdExists') || 'Model ID already exists');
        return;
      }

      const displayName = trimmedName || trimmedId;
      const newOption = enrichModelMetadata({
        id: trimmedId,
        name: displayName,
      });

      onUpdateModels([...models, newOption]);
      setIsAddingModel(false);
      toastSuccess(t('thirdPartyToastModelAdded', { name: displayName }) || `Model ${displayName} added`);
    },
    [models, onUpdateModels, t],
  );

  return (
    <div
      className="@container/model-catalog space-y-1.5"
      data-settings-item={protocol === 'gemini' ? 'gemini-models' : 'providers-models'}
    >
      <ProviderModelToolbar
        modelsCount={models.length}
        activeCapabilityTab={activeCapabilityTab}
        onSelectCapabilityTab={setActiveCapabilityTab}
        capabilityCounts={capabilityCounts}
        onToggleCollapseAll={toggleAllGroups}
        isSearchOpen={isModelSearchOpen}
        onToggleSearchOpen={() => {
          if (isModelSearchOpen) setModelSearch('');
          setIsModelSearchOpen(!isModelSearchOpen);
        }}
        searchQuery={modelSearch}
        onSearchChange={setModelSearch}
        isBatchMode={isBatchMode}
        onToggleBatchMode={() => {
          const next = !isBatchMode;
          setIsBatchMode(next);
          if (!next) setSelectedModelIds(new Set());
        }}
        hasSelectedBatch={selectedModelIds.size > 0}
        isCheckingBatch={isProbingBatch}
        batchProgress={batchProgress}
        onProbeAll={() => onProbeBatchModels(models)}
        onStopProbe={onStopProbe}
        onSyncModels={onSyncRemoteModels}
        syncButtonRef={syncButtonRef}
        isSyncingModels={isSyncingRemoteModels}
        onOpenAddModel={() => setIsAddingModel(true)}
        onResetDefaultModels={onResetDefaultModels}
      />

      {(isBatchMode || selectedModelIds.size > 0) && (
        <ProviderBatchActionBar
          selectedCount={selectedModelIds.size}
          totalCount={models.length}
          isAllSelected={isAllVisibleSelected}
          isPartialSelected={isPartialSelected}
          onToggleSelectAll={handleToggleSelectAll}
          onInvertSelection={handleInvertSelection}
          onBatchSetVisible={handleBatchSetVisible}
          onBatchProbeSelected={handleBatchProbeSelected}
          onBatchDelete={() => setIsBatchDeleteConfirmOpen(true)}
          onExitBatchMode={handleExitBatchMode}
          isCheckingBatch={isProbingBatch}
        />
      )}

      <ProviderAddModelForm
        isOpen={isAddingModel}
        onClose={() => setIsAddingModel(false)}
        onAddModel={handleConfirmAddModel}
      />

      <div className="space-y-2">
        {Object.keys(groupedModels).length === 0 ? (
          <ProviderNoModelsCard
            totalModelsCount={models.length}
            onSyncRemoteModels={onSyncRemoteModels}
            isSyncingRemoteModels={isSyncingRemoteModels}
            isProbingBatch={isProbingBatch}
            onOpenAddModel={() => setIsAddingModel(true)}
          />
        ) : (
          (Object.entries(groupedModels) as Array<[string, ModelOption[]]>).map(([groupKey, groupModels]) => {
            const isCollapsed = groupsCollapsed[groupKey] ?? false;

            return (
              <div key={groupKey}>
                <button
                  type="button"
                  onClick={() => toggleGroupCollapse(groupKey)}
                  aria-expanded={!isCollapsed}
                  className={`flex w-full min-h-8 items-center gap-1.5 rounded-lg px-1 text-left text-xs font-semibold text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-secondary)] hover:text-[var(--theme-text-primary)] [@media(pointer:coarse)]:min-h-11 ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
                >
                  {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  <span className="truncate uppercase tracking-wide">{groupKey}</span>
                  <span className="font-normal tabular-nums text-[var(--theme-text-tertiary)]">
                    {groupModels.length}
                  </span>
                </button>
                {!isCollapsed && (
                  <div className="divide-y divide-[var(--theme-border-secondary)]/40">
                    {groupModels.map((model) => (
                      <ProviderModelRow
                        key={model.id}
                        model={model}
                        protocol={protocol}
                        templateId={templateId}
                        isSelected={selectedModelIds.has(model.id)}
                        isBatchMode={isBatchMode}
                        onToggleSelect={handleToggleSelectModel}
                        onUpdate={updateSingleModel}
                        onProbeSingle={probeSingleModel}
                        isProbing={probingModelIds.has(model.id)}
                        probeResult={modelProbeResults[model.id]}
                        onOpenConfig={setConfigModalModel}
                        onDelete={setModelPendingDelete}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ModelConfigModal
        isOpen={Boolean(configModalModel)}
        model={configModalModel}
        protocol={protocol}
        existingModelIds={models.map((model) => model.id)}
        onClose={() => setConfigModalModel(null)}
        onSave={(updates) => {
          if (configModalModel) {
            updateSingleModel(configModalModel.id, updates);
          }
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(modelPendingDelete)}
        onClose={() => setModelPendingDelete(null)}
        onConfirm={handleConfirmDeleteSingle}
        title={t('thirdPartyDeleteModelConfirmTitle') || '删除模型'}
        message={interpolate(t('thirdPartyDeleteModelConfirmMessage'), {
          name: modelPendingDelete?.name || modelPendingDelete?.id || '',
        })}
        confirmLabel={t('delete') || '删除'}
        cancelLabel={t('cancel') || '取消'}
        isDanger={true}
      />

      <ConfirmationModal
        isOpen={isBatchDeleteConfirmOpen}
        onClose={() => setIsBatchDeleteConfirmOpen(false)}
        onConfirm={() => {
          handleBatchDelete();
          setIsBatchDeleteConfirmOpen(false);
        }}
        title={t('thirdPartyBatchDeleteModelConfirmTitle') || '批量删除模型'}
        message={interpolate(t('thirdPartyBatchDeleteModelConfirmMessage'), {
          count: selectedModelIds.size.toString(),
        })}
        confirmLabel={t('delete') || '删除'}
        cancelLabel={t('cancel') || '取消'}
        isDanger={true}
      />
    </div>
  );
};
