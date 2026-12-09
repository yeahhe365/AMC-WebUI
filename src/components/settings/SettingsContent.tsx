import React from 'react';
import { GEMINI_PROVIDER_ID, type ApiMode, type AppSettings, type ModelOption } from '@/types';
import { type SettingsTab } from '@/stores/settingsUiStore';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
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
  initialShowProviderDetails?: boolean;
  currentSettings: AppSettings;
  currentThemeId: string;
  availableModels: ModelOption[];
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  handleModelChange: (modelId: string) => void;
  setAvailableModels: (models: ModelOption[]) => void;
  onClearHistory: () => void;
  onClearCache: () => void;
  onOpenLogViewer: (state?: Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>) => void;
  onClearLogs: () => void;
  onReset: () => void;
  onImportSettings: (file: File) => void;
  onExportSettings: () => void;
  onImportHistory: (file: File) => void;
  onExportHistory: () => void;
  onCloseModal?: () => void;
  /** Badge text for the selected model in the Models tab; see ModelCatalogList.activeBadgeLabel. */
  activeModelBadgeLabel?: string;
}

const stripApiMode = (model: ModelOption): ModelOption => {
  const nextModel = { ...model };
  delete nextModel.apiMode;
  return nextModel;
};

const tagModelsWithApiMode = (models: ModelOption[], apiMode: ApiMode): ModelOption[] =>
  models.map((model) => ({
    ...stripApiMode(model),
    apiMode,
  }));

const buildGeminiModelList = (geminiModels: ModelOption[]): ModelOption[] =>
  tagModelsWithApiMode(geminiModels, 'gemini-native');

const getGeminiModelsFromEditedList = (models: ModelOption[]): ModelOption[] =>
  models.filter((model) => model.apiMode !== 'third-party').map(stripApiMode);

export const SettingsContent: React.FC<SettingsContentProps> = ({
  activeTab,
  initialShowProviderDetails,
  currentSettings,
  currentThemeId,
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
  activeModelBadgeLabel,
}) => {
  const animClass = 'animate-in fade-in duration-200 ease-out';
  const isThirdPartyMode = resolveChatApiRoute(currentSettings, currentSettings).apiMode === 'third-party';
  const effectiveModelId = currentSettings.modelId;
  const effectiveAvailableModels = React.useMemo(() => buildGeminiModelList(availableModels), [availableModels]);
  const effectiveDefaultModels = React.useMemo(() => buildGeminiModelList(getDefaultModelOptions()), []);
  const shortcutAvailableModels = React.useMemo(
    () => buildProviderAwareModelList(currentSettings, effectiveAvailableModels),
    [currentSettings, effectiveAvailableModels],
  );

  const handleEffectiveModelChange = (modelId: string) => {
    // The Models tab only manages the Gemini list, so picking a model here is a
    // Gemini choice — the scoped providerId follows, never a global mode flip.
    updateSetting('providerId', GEMINI_PROVIDER_ID);
    handleModelChange(modelId);
  };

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
        handleEffectiveModelChange(nextModelId);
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
      {(activeTab === 'gemini' || activeTab === 'api') && (
        <div className="w-full">
          <GeminiProviderDetail
            settings={currentSettings}
            models={availableModels}
            onUpdateModels={handleAvailableModelsChange}
            onUpdateSettings={updateSettings}
            onCloseModal={onCloseModal}
          />
        </div>
      )}

      {activeTab === 'models' && (
        <div className={animClass}>
          <ModelsSection
            modelId={effectiveModelId}
            setModelId={handleEffectiveModelChange}
            availableModels={effectiveAvailableModels}
            setAvailableModels={handleAvailableModelsChange}
            defaultModels={effectiveDefaultModels}
            defaultApiMode="gemini-native"
            isThirdPartyMode={isThirdPartyMode}
            currentSettings={currentSettings}
            currentThemeId={currentThemeId}
            onUpdateSettings={updateSettings}
            activeModelBadgeLabel={activeModelBadgeLabel}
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
            availableModels={shortcutAvailableModels}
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
