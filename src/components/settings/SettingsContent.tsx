import React from 'react';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { Blocks, Keyboard } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useHistoryPrivacyStore } from '@/stores/historyPrivacyStore';
import { useSettingsUiStore, type SettingsTab } from '@/stores/settingsUiStore';
import { GeneralSection } from './GeneralSection';
import { SettingsRow } from './SettingsRow';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { InterfaceToggles } from './sections/appearance/InterfaceToggles';
import { getCatalogModelId } from '@/utils/model/modelSorting';
import { getGeminiTranslationModels } from '@/utils/model/modelTranslation';
import { AppearanceSection } from './sections/AppearanceSection';
import { DataManagementSection } from './sections/DataManagementSection';
import { ModelsSection } from './sections/ModelsSection';
import { McpSection } from './sections/McpSection';
import { ShortcutsSection } from './sections/ShortcutsSection';
import { AboutSection } from './sections/AboutSection';
import { ProviderSettingsSection } from './sections/providers/ProviderSettingsSection';
import { GeminiProviderDetail } from './sections/providers/GeminiProviderDetail';
import { type SettingsTransferProps } from './settingsTypes';
import type { LogViewerProps } from '@/components/log-viewer/LogViewer';
import { resolveChatApiRoute } from '@/utils/chat/chatApiRoute';
import { buildProviderAwareModelList } from '@/utils/third-party/thirdPartyApiProviders';
interface SettingsContentProps extends SettingsTransferProps {
  activeTab: SettingsTab;
  onNavigate?: (tab: SettingsTab) => void;
  initialShowProviderDetails?: boolean;
  currentSettings: AppSettings;
  availableModels: ModelOption[];
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  handleModelChange: (modelId: string, providerId?: string) => void;
  setAvailableModels: (models: ModelOption[]) => void;
  onClearHistory: () => void;
  onClearCache: () => void;
  onOpenLogViewer: (state?: Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>) => void;
  onClearLogs: () => void;
  onReset: () => void;
  onImportScenarios: (file: File) => void;
  onExportScenarios: () => void;
  onImportSettings: (file: File) => void;
  onExportSettings: () => void;
  onImportHistory: (file: File) => void;
  onExportHistory: () => void;
  onCloseModal?: () => void;
}

const stripApiMode = (model: ModelOption): ModelOption => {
  const nextModel = { ...model };
  delete nextModel.apiMode;
  return nextModel;
};

const getGeminiModelsFromEditedList = (models: ModelOption[]): ModelOption[] =>
  models.filter((model) => model.apiMode !== 'third-party').map(stripApiMode);

export const SettingsContent: React.FC<SettingsContentProps> = ({
  activeTab,
  onNavigate = useSettingsUiStore.getState().setActiveTab,
  initialShowProviderDetails,
  currentSettings,
  availableModels,
  updateSetting,
  updateSettings,
  handleModelChange,
  setAvailableModels,
  onClearHistory,
  onClearCache,
  onOpenLogViewer,
  onClearLogs,
  onReset,
  onInstallPwa,
  installState,
  onImportSettings,
  onExportSettings,
  onImportHistory,
  onExportHistory,
  onImportScenarios,
  onExportScenarios,
  onCloseModal,
}) => {
  const animClass = 'animate-in fade-in duration-200 ease-out';
  const { t } = useI18n();
  const { modelId, providerId, apiMode } = resolveChatApiRoute(currentSettings, currentSettings);
  const isThirdPartyMode = apiMode === 'third-party';
  const { thirdPartyApi } = currentSettings;
  const nativeModels = React.useMemo<ModelOption[]>(
    () => availableModels.map((model) => ({ ...model, apiMode: 'gemini-native' })),
    [availableModels],
  );
  const pickerModels = React.useMemo(() => {
    if (activeTab !== 'general' && activeTab !== 'shortcuts') return [];
    const selection = activeTab === 'general' ? { modelId, providerId } : undefined;
    return buildProviderAwareModelList({ thirdPartyApi }, nativeModels, selection);
  }, [activeTab, thirdPartyApi, nativeModels, modelId, providerId]);

  const handleAvailableModelsChange = (models: ModelOption[]) => {
    const geminiModels = getGeminiModelsFromEditedList(models);

    setAvailableModels(geminiModels);

    const translationModels = getGeminiTranslationModels(geminiModels);
    const translationUpdates: Partial<AppSettings> = {};
    for (const field of ['inputTranslationModelId', 'thoughtTranslationModelId'] as const) {
      const currentId = currentSettings[field];
      const removed =
        availableModels.some(({ id }) => id === currentId) && !translationModels.some(({ id }) => id === currentId);
      if (removed || currentId === '') {
        const nextId = getCatalogModelId(translationModels, '') ?? '';
        if (nextId !== currentId) translationUpdates[field] = nextId;
      }
    }
    if (Object.keys(translationUpdates).length) updateSettings(translationUpdates);

    if (!isThirdPartyMode) {
      const nextModelId = getCatalogModelId(geminiModels, currentSettings.modelId) ?? '';
      if (nextModelId !== currentSettings.modelId) {
        handleModelChange(nextModelId, GEMINI_PROVIDER_ID);
      }
    }
  };

  return (
    <div
      className={
        activeTab === 'providers'
          ? 'w-full h-full flex-1 flex flex-col min-h-0 overflow-hidden'
          : 'max-w-3xl mx-auto w-full'
      }
    >
      {activeTab === 'general' && (
        <GeneralSection
          settings={currentSettings}
          models={pickerModels}
          modelId={modelId}
          providerId={providerId ?? GEMINI_PROVIDER_ID}
          onSelectModel={handleModelChange}
          onUpdate={updateSetting}
          onNavigate={onNavigate}
        />
      )}
      {(activeTab === 'gemini' || activeTab === 'api' || activeTab === 'geminiModels') && (
        <GeminiProviderDetail
          settings={currentSettings}
          models={availableModels}
          onUpdateModels={handleAvailableModelsChange}
          onUpdateSettings={updateSettings}
          onCloseModal={onCloseModal}
          onNavigate={onNavigate}
          modelManagement={activeTab === 'geminiModels'}
        />
      )}
      {(activeTab === 'models' || activeTab === 'translation' || activeTab === 'liveUi' || activeTab === 'voice') && (
        <div className={`${animClass} space-y-5`}>
          <ModelsSection
            modelId={modelId}
            page={activeTab}
            onNavigate={onNavigate}
            availableModels={nativeModels}
            isThirdPartyMode={isThirdPartyMode}
            currentSettings={currentSettings}
            onUpdateSettings={updateSettings}
          />
          {activeTab === 'models' && (
            <InterfaceToggles settings={currentSettings} onUpdate={updateSetting} section="chat" />
          )}
        </div>
      )}
      {activeTab === 'tools' && (
        <div className="divide-y divide-[var(--theme-border-secondary)]/50">
          <SettingsRow
            icon={Blocks}
            data-settings-page="mcp"
            label={t('settingsTabMcp')}
            onClick={() => onNavigate('mcp')}
          />
          <SettingsRow
            icon={Keyboard}
            data-settings-page="shortcuts"
            label={t('settingsTabShortcuts')}
            onClick={() => onNavigate('shortcuts')}
          />
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="w-full h-full flex-1 flex flex-col min-h-0 overflow-hidden">
          <ProviderSettingsSection
            settings={currentSettings}
            initialShowDetail={initialShowProviderDetails}
            onUpdateSettings={updateSettings}
          />
        </div>
      )}

      {activeTab === 'interface' && (
        <div className={animClass}>
          <AppearanceSection settings={currentSettings} onUpdate={updateSetting} />
        </div>
      )}

      {activeTab === 'mcp' && (
        <div className={animClass}>
          <McpSection settings={currentSettings} onUpdate={updateSetting} />
        </div>
      )}

      {activeTab === 'data' && (
        <div className={animClass}>
          <HistoryPrivacy />
          <DataManagementSection
            onClearHistory={onClearHistory}
            onClearCache={onClearCache}
            onOpenLogViewer={onOpenLogViewer}
            onClearLogs={onClearLogs}
            onInstallPwa={onInstallPwa}
            installState={installState}
            onImportSettings={onImportSettings}
            onExportSettings={onExportSettings}
            onImportHistory={onImportHistory}
            onExportHistory={onExportHistory}
            onImportScenarios={onImportScenarios}
            onExportScenarios={onExportScenarios}
            onReset={onReset}
            settings={currentSettings}
            onUpdate={updateSetting}
          />
        </div>
      )}

      {activeTab === 'shortcuts' && (
        <div className={animClass}>
          <ShortcutsSection
            currentSettings={currentSettings}
            availableModels={pickerModels}
            onUpdateSettings={updateSettings}
          />
        </div>
      )}

      {activeTab === 'about' && (
        <div className={animClass}>
          <AboutSection />
        </div>
      )}
    </div>
  );
};

function HistoryPrivacy() {
  const { t } = useI18n();
  const enabled = useHistoryPrivacyStore((state) => state.isEnabled);
  const setEnabled = useHistoryPrivacyStore((state) => state.setIsEnabled);
  return (
    <div data-settings-item="data-history-privacy" className="mb-4 px-1">
      <ToggleItem label={t('historyPrivacyMode')} checked={enabled} onChange={setEnabled} />
    </div>
  );
}
