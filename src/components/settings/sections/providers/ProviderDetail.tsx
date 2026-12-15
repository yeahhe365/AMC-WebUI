import React, { useRef } from 'react';
import type { ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { GenerationSettingsLink } from './GenerationSettingsLink';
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

        <GenerationSettingsLink hint={t('thirdPartyGenerationSettingsHint')} />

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
