import { useMemo } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { getTranslator } from '@/i18n/translations';
import type { ScenarioStorage } from '@/hooks/scenarios/usePreloadedScenarios';
import { useDataExport } from './useDataExport';
import { useDataImport } from './useDataImport';

export const useSettingsTransferActions = ({ getScenariosWhenReady, handleSaveAllScenarios }: ScenarioStorage) => {
  const appSettings = useSettingsStore((state) => state.appSettings);
  const setAppSettings = useSettingsStore((state) => state.setAppSettings);
  const language = useSettingsStore((state) => state.language);
  const savedGroups = useChatStore((state) => state.savedGroups);
  const importHistory = useChatStore((state) => state.importHistory);
  const t = useMemo(() => getTranslator(language), [language]);

  const dataExport = useDataExport({
    appSettings,
    savedGroups,
    getScenariosWhenReady,
    t,
  });

  const dataImport = useDataImport({
    setAppSettings,
    importHistory,
    getScenariosWhenReady,
    handleSaveAllScenarios,
    t,
  });

  return {
    onImportScenarios: dataImport.handleImportAllScenarios,
    onExportScenarios: dataExport.handleExportAllScenarios,
    onImportSettings: dataImport.handleImportSettings,
    onExportSettings: dataExport.handleExportSettings,
    onImportHistory: dataImport.handleImportHistory,
    onExportHistory: dataExport.handleExportHistory,
  };
};
