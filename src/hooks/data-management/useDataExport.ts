import { useCallback } from 'react';
import { type AppSettings, type SavedScenario, type ChatGroup } from '@/types';
import { logService } from '@/services/logService';
import { toastError } from '@/stores/toastStore';
import { createManagedObjectUrl } from '@/services/objectUrlManager';
import { serializeSessionForPortableExport } from '@/utils/chat/session';
import { triggerDownload } from '@/utils/export/core';
import { redactExportedAppSettings } from '@/utils/secretRedaction';
import { dbService } from '@/services/db/dbService';
import { buildScenarioExportPayload } from '@/features/scenarios/scenarioData';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { modelPreferencesBackupSchema } from '@/schemas/modelPreferencesBackupSchema';

interface UseDataExportProps {
  appSettings: AppSettings;
  savedGroups: ChatGroup[];
  getScenariosWhenReady: () => Promise<SavedScenario[]>;
  t: (key: string) => string;
}

export const useDataExport = ({ appSettings, savedGroups, getScenariosWhenReady, t }: UseDataExportProps) => {
  const handleExportSettings = useCallback(() => {
    logService.info(`Exporting settings.`);
    try {
      const dataToExport = {
        type: 'AllModelChat-Settings',
        version: 1,
        settings: redactExportedAppSettings(appSettings),
        modelPreferences: modelPreferencesBackupSchema.parse(useModelPreferencesStore.getState()),
      };
      const jsonString = JSON.stringify(dataToExport, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const date = new Date().toISOString().slice(0, 10);
      triggerDownload(createManagedObjectUrl(blob), `amc-webui-settings-${date}.json`);
    } catch (settingsExportError) {
      logService.error('Failed to export settings', { error: settingsExportError });
      toastError(t('exportFailedTitle'));
    }
  }, [appSettings, t]);

  const handleExportHistory = useCallback(async () => {
    logService.info(`Exporting chat history.`);
    try {
      // Fetch full sessions from DB to ensure messages are included
      // The state 'savedSessions' only contains metadata
      const fullSessions = await dbService.getAllSessions();

      // Sanitize all sessions before export to remove rawFile/Blobs/AbortControllers
      const sanitizedSessions = await Promise.all(fullSessions.map(serializeSessionForPortableExport));

      const dataToExport = {
        type: 'AllModelChat-History',
        version: 1,
        history: sanitizedSessions,
        groups: savedGroups,
      };
      const jsonString = JSON.stringify(dataToExport, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const date = new Date().toISOString().slice(0, 10);
      triggerDownload(createManagedObjectUrl(blob), `amc-webui-history-${date}.json`);
    } catch (historyExportError) {
      logService.error('Failed to export history', { error: historyExportError });
      toastError(t('exportFailedTitle'));
    }
  }, [savedGroups, t]);

  const handleExportAllScenarios = useCallback(async () => {
    logService.info(`Exporting all scenarios.`);
    try {
      const scenarios = await getScenariosWhenReady();
      const dataToExport = buildScenarioExportPayload(scenarios);
      const jsonString = JSON.stringify(dataToExport, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const date = new Date().toISOString().slice(0, 10);
      triggerDownload(createManagedObjectUrl(blob), `amc-webui-scenarios-${date}.json`);
    } catch (scenarioExportError) {
      logService.error('Failed to export scenarios', { error: scenarioExportError });
      toastError(t('exportFailedTitle'));
    }
  }, [getScenariosWhenReady, t]);

  return {
    handleExportSettings,
    handleExportHistory,
    handleExportAllScenarios,
  };
};
