import React, { useRef } from 'react';
import { SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import type { ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { ProviderEndpointPreview } from './ProviderEndpointPreview';
import { ModelSyncModal } from './ModelSyncModal';
import { ProviderModelListSection } from './models/ProviderModelListSection';
import { useProviderDetailLogic } from './provider-detail/useProviderDetailLogic';
import { ProviderDetailHeader } from './provider-detail/ProviderDetailHeader';
import { ProviderConnectionCredentials } from './provider-detail/ProviderConnectionCredentials';
import { ProviderProbeSummaryBanner } from './provider-detail/ProviderProbeSummaryBanner';

interface ProviderDetailProps {
  connection: ThirdPartyConnection;
  onUpdateConnection: (updates: Partial<ThirdPartyConnection>) => void;
  onDuplicateConnection?: () => void;
  onOpenEdit: () => void;
}

export const ProviderDetail: React.FC<ProviderDetailProps> = ({
  connection,
  onUpdateConnection,
  onDuplicateConnection,
  onOpenEdit,
}) => {
  const { t } = useI18n();
  const syncButtonRef = useRef<HTMLButtonElement>(null);
  const logic = useProviderDetailLogic({
    connection,
    onUpdateConnection,
  });

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-[var(--theme-bg-primary)] overflow-hidden">
      <ProviderDetailHeader
        connection={connection}
        onUpdateConnection={onUpdateConnection}
        onDuplicateConnection={onDuplicateConnection}
        onOpenEdit={onOpenEdit}
      />

      <div className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        <ProviderConnectionCredentials
          connection={connection}
          onUpdateConnection={onUpdateConnection}
          templateLinks={logic.templateLinks}
          showApiKey={logic.showApiKey}
          setShowApiKey={logic.setShowApiKey}
          healthStatus={logic.healthStatus}
          healthResult={logic.healthResult}
          setConnectionHealthResult={logic.setConnectionHealthResult}
          onTestConnection={logic.handleTestConnection}
          onOpenEdit={onOpenEdit}
          endpointPreview={<ProviderEndpointPreview protocol={connection.protocol} baseUrl={connection.baseUrl} />}
        />

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1 py-1 text-xs text-[var(--theme-text-secondary)]">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal size={14} className="text-[var(--theme-text-link)] shrink-0" />
            <span>{t('thirdPartyGenerationSettingsHint')}</span>
          </div>
          <button
            type="button"
            onClick={() => useSettingsUiStore.getState().setActiveTab('models')}
            className="shrink-0 flex items-center gap-1 font-medium text-[var(--theme-text-link)] hover:underline hover:text-[var(--theme-text-primary)] transition-colors cursor-pointer"
          >
            <span>{t('settingsTabModels')}</span>
            <ArrowUpRight size={13} />
          </button>
        </div>

        <ProviderProbeSummaryBanner
          batchSummary={logic.batchSummary}
          onDisableFailedModels={logic.handleDisableFailedModels}
          onDismiss={logic.dismissBatchSummary}
        />

        <ProviderModelListSection
          providerId={connection.id}
          providerName={connection.name}
          protocol={connection.protocol}
          templateId={connection.templateId}
          models={connection.models}
          onUpdateModels={logic.handleUpdateModels}
          onProbeSingleModel={logic.handleSingleModelProbe}
          onProbeBatchModels={logic.handleBatchHealthCheck}
          isProbingBatch={logic.isCheckingBatch}
          probingModelIds={logic.probingModelIds}
          modelProbeResults={logic.modelProbeResults}
          onStopProbe={logic.handleStopBatchHealthCheck}
          batchProgress={logic.batchProgress}
          onSyncRemoteModels={logic.handleSyncModels}
          syncButtonRef={syncButtonRef}
          isSyncingRemoteModels={logic.isSyncingModels}
        />
      </div>

      {logic.syncRemoteModels !== null && (
        <ModelSyncModal
          isOpen
          onClose={logic.closeSyncModal}
          connectionName={connection.name}
          templateId={connection.templateId}
          remoteModels={logic.syncRemoteModels}
          existingModels={connection.models}
          onApply={logic.handleApplySyncModels}
          returnFocusRef={syncButtonRef}
        />
      )}
    </div>
  );
};
