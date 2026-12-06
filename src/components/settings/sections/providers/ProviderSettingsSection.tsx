import React, { useMemo, useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import {
  type AppSettings,
  type ThirdPartyApiSettings,
  type ThirdPartyConnection,
  type ThirdPartyTemplateId,
} from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import {
  createDefaultThirdPartyApiSettings,
  addThirdPartyConnection,
  removeThirdPartyConnection,
  updateThirdPartyConnection,
  reorderThirdPartyConnections,
  duplicateThirdPartyConnection,
  createConnectionFromTemplate,
  createConnectionId,
  TEMPLATE_PRESETS,
} from '@/utils/third-party/thirdPartyApiProviders';
import { probeThirdPartyConnection, formatLatency } from '@/utils/third-party/thirdPartyDiagnostics';
import { toastError, toastSuccess } from '@/stores/toastStore';
import { ProviderList } from './ProviderList';
import { ProviderDetail } from './ProviderDetail';
import { ProviderCreateDrawer } from './ProviderCreateDrawer';
import { ProviderEditDialog } from './ProviderEditDialog';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { SETTINGS_PRIMARY_ACTION_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
import { ProviderAvatar } from './ProviderAvatar';

interface ProviderSettingsSectionProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  initialSelectedId?: string;
  initialShowDetail?: boolean;
}

export const ProviderSettingsSection: React.FC<ProviderSettingsSectionProps> = ({
  settings,
  onUpdateSettings,
  initialSelectedId,
  initialShowDetail = false,
}) => {
  const { t } = useI18n();
  const currentSettings = settings.thirdPartyApi ?? createDefaultThirdPartyApiSettings();
  const connections = useMemo(() => currentSettings.connections ?? [], [currentSettings.connections]);

  const storedSelectedConnectionId = useProviderUiStore((state) => state.selectedConnectionId);
  const setSelectedConnectionId = useProviderUiStore((state) => state.setSelectedConnectionId);
  const [isDetailOpen, setIsDetailOpen] = useState(initialShowDetail || Boolean(initialSelectedId));

  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const editingConnection = connections.find((connection) => connection.id === editingConnectionId);
  const pendingDeleteConnection = connections.find((connection) => connection.id === pendingDeleteId);

  const configuredTemplateIds = useMemo(
    () => new Set(connections.map((connection) => connection.templateId)),
    [connections],
  );
  const unconfiguredPresets = useMemo(() => {
    return TEMPLATE_PRESETS.filter((preset) => !configuredTemplateIds.has(preset.id));
  }, [configuredTemplateIds]);

  const selectedConnectionId = useMemo(() => {
    if (initialSelectedId && initialSelectedId !== 'gemini') return initialSelectedId;
    if (storedSelectedConnectionId && storedSelectedConnectionId !== 'gemini') {
      if (unconfiguredPresets.some((preset) => `preset:${preset.id}` === storedSelectedConnectionId)) {
        return storedSelectedConnectionId;
      }
      if (connections.some((connection) => connection.id === storedSelectedConnectionId)) {
        return storedSelectedConnectionId;
      }
    }
    return connections[0]?.id || (unconfiguredPresets[0] ? `preset:${unconfiguredPresets[0].id}` : null);
  }, [initialSelectedId, storedSelectedConnectionId, connections, unconfiguredPresets]);

  React.useEffect(() => {
    if (initialSelectedId) {
      setSelectedConnectionId(initialSelectedId);
      setIsDetailOpen(true);
    }
  }, [initialSelectedId, setSelectedConnectionId]);

  React.useEffect(() => {
    if (selectedConnectionId !== storedSelectedConnectionId) {
      setSelectedConnectionId(selectedConnectionId);
    }
  }, [selectedConnectionId, storedSelectedConnectionId, setSelectedConnectionId]);

  const updateThirdPartyApi = (next: ThirdPartyApiSettings) => {
    onUpdateSettings({ thirdPartyApi: next });
  };

  const isVirtualPreset = Boolean(selectedConnectionId && selectedConnectionId.startsWith('preset:'));
  const virtualTemplateId =
    isVirtualPreset && selectedConnectionId
      ? (selectedConnectionId.replace('preset:', '') as ThirdPartyTemplateId)
      : null;

  const draftPresetConnection = useMemo<ThirdPartyConnection | null>(() => {
    if (!virtualTemplateId || !selectedConnectionId) return null;
    const templateConn = createConnectionFromTemplate(virtualTemplateId, connections, selectedConnectionId);
    return {
      ...templateConn,
      enabled: false,
      apiKey: null,
    };
  }, [virtualTemplateId, selectedConnectionId, connections]);

  const selectedConnection = useMemo(() => {
    if (isVirtualPreset) return draftPresetConnection;
    return connections.find((connection) => connection.id === selectedConnectionId) ?? null;
  }, [isVirtualPreset, draftPresetConnection, connections, selectedConnectionId]);

  const showDetailInSinglePane = isDetailOpen && Boolean(selectedConnection);

  const handleSelectConnection = (id: string) => {
    setSelectedConnectionId(id);
    setIsDetailOpen(true);
  };

  const handleCreateComplete = (newConnection: ThirdPartyConnection) => {
    updateThirdPartyApi(addThirdPartyConnection(currentSettings, newConnection));
    setSelectedConnectionId(newConnection.id);
    setIsDetailOpen(true);
    setIsCreateDrawerOpen(false);
    toastSuccess(t('thirdPartyProviderAdded', { name: newConnection.name }));
  };

  const handleDuplicate = (conn: ThirdPartyConnection) => {
    const copySuffix = t('thirdPartyCopySuffix', { name: conn.name });
    const duplicated = duplicateThirdPartyConnection(conn, connections, copySuffix);
    updateThirdPartyApi(addThirdPartyConnection(currentSettings, duplicated));
    setSelectedConnectionId(duplicated.id);
    setIsDetailOpen(true);
    toastSuccess(t('thirdPartyCopyCreated', { name: duplicated.name }));
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteConnection) return;
    const { id, name, templateId } = pendingDeleteConnection;
    updateThirdPartyApi(removeThirdPartyConnection(currentSettings, id));
    if (selectedConnectionId === id) {
      const remaining = connections.filter((connection) => connection.id !== id);
      const nextId = remaining[0]?.id || `preset:${templateId}`;
      setSelectedConnectionId(nextId);
    }
    if (editingConnectionId === id) setEditingConnectionId(null);
    useProviderUiStore.getState().cleanupConnectionUi(id);
    toastSuccess(t('thirdPartyProviderRemoved', { name }));
  };

  const handleUsePreset = (preset: ThirdPartyConnection) => {
    const id = createConnectionId();
    handleCreateComplete({
      ...preset,
      id,
      models: preset.models.map((model) => ({ ...model, providerId: id, connectionName: preset.name })),
    });
  };

  const handleUpdateConnection = (updates: Partial<ThirdPartyConnection>) => {
    if (selectedConnection) {
      updateThirdPartyApi(updateThirdPartyConnection(currentSettings, selectedConnection.id, updates));
    }
  };

  const handleReorder = (orderedIds: string[]) => {
    updateThirdPartyApi(reorderThirdPartyConnections(currentSettings, orderedIds));
  };

  const handleProbe = async (connection: ThirdPartyConnection) => {
    const revision = useProviderUiStore.getState().probeRevisionByConnection[connection.id];
    const isCurrentProbe = () => revision === useProviderUiStore.getState().probeRevisionByConnection[connection.id];
    try {
      const probeResult = await probeThirdPartyConnection(connection);
      if (!isCurrentProbe()) return;
      if (probeResult.status === 'success') {
        toastSuccess(
          t('thirdPartyTestSuccess', { name: connection.name, latency: formatLatency(probeResult.latencyMs) }),
        );
      } else {
        toastError(t('thirdPartyTestFailed', { name: connection.name, error: probeResult.errorMessage || '' }));
      }
    } catch (probeError) {
      if (!isCurrentProbe()) return;
      const errorMsg = probeError instanceof Error ? probeError.message : String(probeError);
      toastError(`${connection.name}: ${errorMsg}`);
    }
  };

  return (
    <div
      data-settings-item="providers-root"
      className="@container/providers flex h-full w-full flex-col overflow-hidden bg-[var(--theme-bg-primary)]"
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`h-full w-full shrink-0 @min-[42rem]/providers:flex @min-[42rem]/providers:w-56 @min-[42rem]/providers:border-r @min-[42rem]/providers:border-[var(--theme-border-secondary)]/40 ${
            showDetailInSinglePane ? 'hidden' : 'flex'
          }`}
        >
          <ProviderList
            connections={connections}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={handleSelectConnection}
            onReorder={handleReorder}
            onAddConnection={() => setIsCreateDrawerOpen(true)}
            onEditConnection={(connection) => setEditingConnectionId(connection.id)}
            onDuplicateConnection={handleDuplicate}
            onDeleteConnection={setPendingDeleteId}
            onProbeConnection={handleProbe}
          />
        </div>
        <div
          className={`h-full min-w-0 flex-1 flex-col @min-[42rem]/providers:flex ${
            showDetailInSinglePane ? 'flex' : 'hidden'
          }`}
        >
          {selectedConnection ? (
            <div className="flex-1 flex flex-col h-full min-h-0">
              <div className="shrink-0 border-b border-[var(--theme-border-secondary)]/30 px-3 py-1 @min-[42rem]/providers:hidden">
                <button
                  type="button"
                  onClick={() => setIsDetailOpen(false)}
                  className="flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
                >
                  <ChevronLeft size={14} />
                  <span>{t('thirdPartyBackToList')}</span>
                </button>
              </div>

              {isVirtualPreset ? (
                <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                  <section data-settings-item="providers-models" className={`${SETTINGS_SECTION_CARD_CLASS} space-y-4`}>
                    <div className="flex items-center gap-3">
                      <ProviderAvatar
                        name={selectedConnection.name}
                        templateId={selectedConnection.templateId}
                        size={32}
                      />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[var(--theme-text-primary)] wrap-anywhere">
                          {selectedConnection.name}
                        </h3>
                        <p className="text-xs text-[var(--theme-text-secondary)]">
                          {t('thirdPartyUnconfiguredPreset')}
                        </p>
                      </div>
                    </div>
                    {selectedConnection.baseUrl && (
                      <dl className="space-y-1">
                        <dt className="text-xs font-medium text-[var(--theme-text-secondary)]">
                          {t('thirdPartyApiUrlLabel')}
                        </dt>
                        <dd className="font-mono text-xs text-[var(--theme-text-primary)] wrap-anywhere">
                          {selectedConnection.baseUrl}
                        </dd>
                      </dl>
                    )}
                    <p className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
                      {t('thirdPartyUsePresetDescription')}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleUsePreset(selectedConnection)}
                      className={SETTINGS_PRIMARY_ACTION_BUTTON_CLASS}
                    >
                      <Plus size={14} aria-hidden="true" />
                      {t('thirdPartyUsePreset')}
                    </button>
                  </section>
                </div>
              ) : (
                <ProviderDetail
                  key={selectedConnection.id}
                  connection={selectedConnection}
                  onUpdateConnection={handleUpdateConnection}
                  onOpenEdit={() => setEditingConnectionId(selectedConnection.id)}
                  onDuplicateConnection={() => handleDuplicate(selectedConnection)}
                />
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[var(--theme-text-secondary)]">
              <p>{t('thirdPartySelectConnectionHelp')}</p>
            </div>
          )}
        </div>
      </div>
      {isCreateDrawerOpen && (
        <ProviderCreateDrawer onClose={() => setIsCreateDrawerOpen(false)} onComplete={handleCreateComplete} />
      )}
      {editingConnection && (
        <ProviderEditDialog
          key={editingConnection.id}
          connection={editingConnection}
          onClose={() => setEditingConnectionId(null)}
          onSave={(updates) =>
            updateThirdPartyApi(updateThirdPartyConnection(currentSettings, editingConnection.id, updates))
          }
          onDelete={() => setPendingDeleteId(editingConnection.id)}
        />
      )}
      <ConfirmationModal
        isOpen={Boolean(pendingDeleteConnection)}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={handleConfirmDelete}
        title={t('thirdPartyDeleteProvider')}
        message={t('thirdPartyDeleteProviderConfirm', { name: pendingDeleteConnection?.name ?? '' })}
        confirmLabel={t('delete')}
        isDanger
      />
    </div>
  );
};
