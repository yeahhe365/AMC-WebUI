import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import { type AppSettings, type ThirdPartyApiSettings, type ThirdPartyConnection } from '@/types';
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
import { useProviderListLogic } from './provider-list/useProviderListLogic';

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
  const previousDetailState = useRef(isDetailOpen);
  const listPaneRef = useRef<HTMLDivElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);

  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const editingConnection = connections.find((connection) => connection.id === editingConnectionId);
  const pendingDeleteConnection = connections.find((connection) => connection.id === pendingDeleteId);

  const updateThirdPartyApi = (next: ThirdPartyApiSettings) => {
    onUpdateSettings({ thirdPartyApi: next });
  };

  const list = useProviderListLogic({
    connections,
    onReorder: (orderedIds) => updateThirdPartyApi(reorderThirdPartyConnections(currentSettings, orderedIds)),
  });
  const { filteredConnections, filteredPresets, setSearch, setFilterMode } = list;

  React.useEffect(() => {
    if (initialSelectedId && initialSelectedId !== 'gemini') {
      setSearch('');
      setFilterMode('all');
      setSelectedConnectionId(initialSelectedId);
      setIsDetailOpen(true);
    }
  }, [initialSelectedId, setSearch, setFilterMode, setSelectedConnectionId]);

  useLayoutEffect(() => {
    if (previousDetailState.current === isDetailOpen) return;
    previousDetailState.current = isDetailOpen;

    if (isDetailOpen) {
      const back = backButtonRef.current;
      if (back?.getClientRects().length) back.focus();
    } else {
      const list = listPaneRef.current;
      const target = list?.querySelector<HTMLElement>('button[aria-current="true"]') ?? list?.querySelector('input');
      target?.focus();
    }
  }, [isDetailOpen]);

  const preferredConnection = filteredConnections.find((connection) => connection.id === storedSelectedConnectionId);
  const preferredPreset = filteredPresets.find((preset) => `preset:${preset.id}` === storedSelectedConnectionId);
  const selectedPreset = preferredPreset ?? (filteredConnections.length === 0 ? filteredPresets[0] : undefined);
  const selectedConnection = useMemo<ThirdPartyConnection | null>(() => {
    if (!selectedPreset) return preferredConnection ?? filteredConnections[0] ?? null;
    return {
      ...createConnectionFromTemplate(selectedPreset.id, connections, `preset:${selectedPreset.id}`),
      enabled: false,
      apiKey: null,
    };
  }, [selectedPreset, connections, preferredConnection, filteredConnections]);

  const selectedConnectionId = selectedConnection?.id ?? null;
  const showDetailInSinglePane = isDetailOpen && Boolean(selectedConnection);

  const handleSelectConnection = (id: string) => {
    setSelectedConnectionId(id);
    setIsDetailOpen(true);
  };

  const handleCreateComplete = (newConnection: ThirdPartyConnection) => {
    updateThirdPartyApi(addThirdPartyConnection(currentSettings, newConnection));
    setSearch('');
    setFilterMode('all');
    handleSelectConnection(newConnection.id);
    setIsCreateDrawerOpen(false);
    toastSuccess(t('thirdPartyProviderAdded', { name: newConnection.name }));
  };

  const handleDuplicate = (conn: ThirdPartyConnection) => {
    const copySuffix = t('thirdPartyCopySuffix', { name: conn.name });
    const duplicated = duplicateThirdPartyConnection(conn, connections, copySuffix);
    updateThirdPartyApi(addThirdPartyConnection(currentSettings, duplicated));
    setSearch('');
    setFilterMode('all');
    handleSelectConnection(duplicated.id);
    toastSuccess(t('thirdPartyCopyCreated', { name: duplicated.name }));
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteConnection) return;
    const { id, name } = pendingDeleteConnection;
    updateThirdPartyApi(removeThirdPartyConnection(currentSettings, id));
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
          ref={listPaneRef}
          className={`h-full w-full shrink-0 @min-[42rem]/providers:flex @min-[42rem]/providers:w-[clamp(15rem,31cqw,18rem)] @min-[42rem]/providers:border-r @min-[42rem]/providers:border-[var(--theme-border-secondary)]/40 ${
            showDetailInSinglePane ? 'hidden' : 'flex'
          }`}
        >
          <ProviderList
            list={list}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={handleSelectConnection}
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
                  ref={backButtonRef}
                  type="button"
                  onClick={() => setIsDetailOpen(false)}
                  className="flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>{t('thirdPartyBackToList')}</span>
                </button>
              </div>

              {selectedPreset ? (
                <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                  <section className={`${SETTINGS_SECTION_CARD_CLASS} space-y-4`}>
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
