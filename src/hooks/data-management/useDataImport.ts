import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { type AppSettings, type SavedChatSession, type SavedScenario, type ChatGroup, type ChatMessage } from '@/types';
import { logService } from '@/services/logService';
import { toastError, toastSuccess } from '@/stores/toastStore';
import { generateUniqueId } from '@/utils/chat/ids';
import { mapMessageFiles } from '@/utils/chat/messageVariants';
import { mergeImportedScenarios } from '@/features/scenarios/scenarioData';
import { parseAppSettingsBackup } from '@/schemas/appSettingsSchema';
import { modelPreferencesBackupSchema } from '@/schemas/modelPreferencesBackupSchema';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { REDACTED_SECRET_SENTINEL, restoreRedactedSecrets } from '@/utils/secretRedaction';
import { interpolate, formatI18nErrorMessage } from '@/i18n/interpolate';

interface UseDataImportProps {
  setAppSettings: Dispatch<SetStateAction<AppSettings>>;
  importHistory: (sessions: SavedChatSession[], groups: ChatGroup[]) => Promise<void>;
  getScenariosWhenReady: () => Promise<SavedScenario[]>;
  handleSaveAllScenarios: (scenarios: SavedScenario[]) => Promise<void>;
  t: (key: string) => string;
}

type ImportedSettingsPayload = {
  type: 'AllModelChat-Settings';
  settings?: unknown;
  modelPreferences?: unknown;
};

type ImportedHistoryPayload = {
  type: 'AllModelChat-History';
  history: SavedChatSession[];
  groups?: ChatGroup[];
};

type ImportedScenariosPayload = {
  type: 'AllModelChat-Scenarios';
  scenarios: SavedScenario[];
};

const normalizeImportedTimestamp = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  const parsed = new Date(String(value)).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
};

const normalizeImportedGroup = (group: ChatGroup): ChatGroup => ({
  ...group,
  id: typeof group?.id === 'string' && group.id.trim() ? group.id.trim() : generateUniqueId(),
  timestamp: normalizeImportedTimestamp(group.timestamp),
});

const normalizeImportedDate = (value: unknown): Date | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  const parsed = new Date(typeof value === 'number' ? value : String(value));
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const normalizeImportedMessage = (message: ChatMessage): ChatMessage => ({
  ...message,
  id: typeof message?.id === 'string' && message.id.trim() ? message.id.trim() : generateUniqueId(),
  timestamp: normalizeImportedDate(message.timestamp) ?? new Date(),
  generationStartTime: normalizeImportedDate(message.generationStartTime),
  generationEndTime: normalizeImportedDate(message.generationEndTime),
  ...(Array.isArray(message.variants) ? { variants: message.variants.map(normalizeImportedMessage) } : {}),
});

const normalizeImportedSession = (session: SavedChatSession): SavedChatSession => {
  // Attachment payloads have a global key, including across unrelated sessions.
  // Keep each variant's references aligned while giving the import its own IDs.
  const fileIds = new Map<string, string>();
  const messages = Array.isArray(session.messages) ? session.messages : [];
  return {
    ...session,
    id: typeof session.id === 'string' && session.id.trim() ? session.id.trim() : generateUniqueId(),
    timestamp: normalizeImportedTimestamp(session.timestamp),
    settings: {
      ...session.settings,
      // Redacted keys from a shareable export must never become an active key.
      lockedApiKey: session.settings?.lockedApiKey === REDACTED_SECRET_SENTINEL ? null : session.settings?.lockedApiKey,
    },
    messages: messages.map((message) =>
      mapMessageFiles(normalizeImportedMessage(message), (files) =>
        files.map((file) => {
          const id = fileIds.get(file.id) ?? generateUniqueId('file');
          if (file.id) fileIds.set(file.id, id);
          return { ...file, id };
        }),
      ),
    ),
  };
};

export const useDataImport = ({
  setAppSettings,
  importHistory,
  getScenariosWhenReady,
  handleSaveAllScenarios,
  t,
}: UseDataImportProps) => {
  const handleImportFile = useCallback(
    <T extends { type: string }>(
      file: File,
      expectedType: T['type'],
      onValid: (importPayload: T) => void | Promise<void>,
    ) => {
      logService.info(`Importing ${expectedType} from file: ${file.name}`);
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const text = (reader.result ?? (event?.target as FileReader | null)?.result) as string;
          const importPayload = JSON.parse(text);
          if (importPayload && importPayload.type === expectedType) {
            await onValid(importPayload);
          } else {
            const foundType = typeof importPayload?.type === 'string' ? importPayload.type : t('exportNotApplicable');
            throw new Error(interpolate(t('settingsImportInvalidFileFormat'), { expectedType, foundType }));
          }
        } catch (importError) {
          logService.error(`Failed to import ${expectedType}`, { error: importError });
          toastError(formatI18nErrorMessage(t, 'settingsImportErrorWithMessage', importError));
        }
      };
      reader.onerror = (event) => {
        logService.error(`Failed to read ${expectedType} file`, { error: event });
        toastError(t('settingsImportError'));
      };
      reader.readAsText(file);
    },
    [t],
  );

  const handleImportSettings = useCallback(
    (file: File) => {
      handleImportFile<ImportedSettingsPayload>(file, 'AllModelChat-Settings', (data) => {
        const settings = parseAppSettingsBackup(data.settings);
        if (!settings) {
          throw new Error(t('settingsImportMissingSettings'));
        }
        const modelPreferences =
          data.modelPreferences === undefined ? undefined : modelPreferencesBackupSchema.parse(data.modelPreferences);
        setAppSettings((prev) => restoreRedactedSecrets({ ...prev, ...settings }, prev));
        if (modelPreferences) {
          useModelPreferencesStore.getState().restoreModelPreferences(modelPreferences);
        }
        toastSuccess(t('settingsImportSuccess'));
      });
    },
    [handleImportFile, setAppSettings, t],
  );

  const handleImportHistory = useCallback(
    (file: File) => {
      handleImportFile<ImportedHistoryPayload>(file, 'AllModelChat-History', async (data) => {
        if (!Array.isArray(data.history)) {
          throw new Error(t('settingsImportHistoryInvalidData'));
        }
        const groups = Array.isArray(data.groups) ? data.groups.map(normalizeImportedGroup) : [];
        await importHistory(data.history.map(normalizeImportedSession), groups);
        toastSuccess(t('settingsImportHistorySuccess'));
      });
    },
    [handleImportFile, importHistory, t],
  );

  const handleImportAllScenarios = useCallback(
    (file: File) => {
      handleImportFile<ImportedScenariosPayload>(file, 'AllModelChat-Scenarios', async (data) => {
        if (data.scenarios && Array.isArray(data.scenarios)) {
          const existingScenarios = await getScenariosWhenReady();
          await handleSaveAllScenarios(
            mergeImportedScenarios({
              existingScenarios,
              importedScenarios: data.scenarios,
              createId: generateUniqueId,
            }),
          );
          toastSuccess(t('settingsImportScenariosSuccess'));
        } else {
          throw new Error(t('settingsImportScenariosInvalidData'));
        }
      });
    },
    [handleImportFile, t, handleSaveAllScenarios, getScenariosWhenReady],
  );

  return {
    handleImportSettings,
    handleImportHistory,
    handleImportAllScenarios,
  };
};
