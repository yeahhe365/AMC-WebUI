import React, { useCallback, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import {
  Settings,
  MessageSquare,
  AlertTriangle,
  Upload,
  Download,
  Trash2,
  Database,
  RefreshCw,
  Network,
  ChevronDown,
  KeyRound,
} from 'lucide-react';
import { IconScenarios } from '@/components/icons';
import type { LogViewerProps } from '@/components/log-viewer/LogViewer';
import type { PwaInstallState } from '@/pwa/install';
import { useAppDataSize } from '@/hooks/data-management/useAppDataSize';
import { Toggle } from '@/components/shared/Toggle';
import type { AppSettings } from '@/types';
import {
  SETTINGS_DANGER_OUTLINE_BUTTON_CLASS,
  SETTINGS_DANGER_SOLID_BUTTON_CLASS,
  SETTINGS_OUTLINE_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { SETTINGS_SECTION_CARD_CLASS, SETTINGS_SECTION_LABEL_CLASS } from '@/constants/designTokens';
import {
  applyImportedProviders,
  exportProvidersBackupFile,
  parseProvidersBackupText,
} from '@/utils/third-party/thirdPartyBackup';
import { toastError, toastSuccess, toastWarning } from '@/stores/toastStore';
import { interpolate } from '@/i18n/interpolate';
import { fileToString } from '@/utils/file/fileEncoding';
import { FileStrategyControl } from '@/components/settings/sections/appearance/FileStrategyControl';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/shared/DropdownMenu';

const TRANSFER_BUTTON_CLASS = `${SETTINGS_OUTLINE_BUTTON_CLASS} min-h-10 min-w-0 gap-1 px-2.5 pointer-fine:min-h-9`;

interface DataManagementSectionProps {
  onClearHistory: () => void;
  onClearCache: () => void;
  onOpenLogViewer: (state?: Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>) => void;
  onClearLogs: () => void;
  installState: PwaInstallState;
  onInstallPwa: () => void;
  onImportSettings: (file: File) => void;
  onExportSettings: () => void;
  onImportHistory: (file: File) => void;
  onExportHistory: () => void;
  onImportScenarios: (file: File) => void;
  onExportScenarios: () => void;
  onImportProviders?: (file: File) => void;
  onExportProviders?: (includeApiKeys: boolean) => void;
  onReset: () => void;
  settings: AppSettings;
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const ActionRow: React.FC<{
  label: string;
  children: React.ReactNode;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
}> = ({ label, children, description, icon, className }) => (
  <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 ${className || ''}`}>
    <div className="flex min-w-[min(100%,8rem)] flex-1 items-start gap-2.5">
      {icon && <div className="flex-shrink-0 text-[var(--theme-text-secondary)]">{icon}</div>}
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-[var(--theme-text-primary)]">{label}</span>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">{description}</p>
        )}
      </div>
    </div>
    <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">{children}</div>
  </div>
);

const DataCard: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  title,
  icon,
  children,
  className,
}) => (
  <div className={`${SETTINGS_SECTION_CARD_CLASS} ${className || ''}`}>
    <h4 className={`${SETTINGS_SECTION_LABEL_CLASS} mb-1 flex items-center gap-2`}>
      {icon}
      {title}
    </h4>
    <div className="divide-y divide-[var(--theme-border-secondary)]/40">{children}</div>
  </div>
);

export const DataManagementSection: React.FC<DataManagementSectionProps> = ({
  onClearHistory,
  onClearCache,
  onOpenLogViewer,
  onClearLogs,
  installState,
  onInstallPwa,
  onImportSettings,
  onExportSettings,
  onImportHistory,
  onExportHistory,
  onImportScenarios,
  onExportScenarios,
  onImportProviders,
  onExportProviders,
  onReset,
  settings,
  onUpdate,
}) => {
  const { t } = useI18n();
  const [isFullExportConfirmOpen, setIsFullExportConfirmOpen] = useState(false);
  const [pendingSettingsImportFile, setPendingSettingsImportFile] = useState<File | null>(null);
  const settingsImportRef = useRef<HTMLInputElement>(null);
  const historyImportRef = useRef<HTMLInputElement>(null);
  const scenariosImportRef = useRef<HTMLInputElement>(null);
  const providersImportRef = useRef<HTMLInputElement>(null);
  const {
    formattedTotalSize,
    hasError: hasAppDataSizeError,
    isLoading: isAppDataSizeLoading,
    refresh: refreshAppDataSize,
  } = useAppDataSize();

  const handleExportProviders = (includeApiKeys: boolean) => {
    if (onExportProviders) {
      onExportProviders(includeApiKeys);
    } else {
      const connections = settings.thirdPartyApi?.connections ?? [];
      if (connections.length === 0) {
        toastWarning(t('thirdPartyExportEmpty'));
        return;
      }
      exportProvidersBackupFile(connections, { includeApiKeys });
    }
  };

  const handleImportProviders = useCallback(
    async (file: File) => {
      if (onImportProviders) {
        onImportProviders(file);
      } else {
        try {
          const text = await fileToString(file);
          const parsed = parseProvidersBackupText(text);
          if (parsed.validCount === 0) {
            toastError(t('thirdPartyImportError'));
            return;
          }
          const currentConnections = settings.thirdPartyApi?.connections ?? [];
          const next = applyImportedProviders(currentConnections, parsed.connections, 'merge');
          onUpdate('thirdPartyApi', {
            ...settings.thirdPartyApi,
            connections: next,
          });
          toastSuccess(interpolate(t('thirdPartyImportSuccess'), { count: parsed.validCount }));
        } catch {
          toastError(t('thirdPartyImportError'));
        }
      }
    },
    [onImportProviders, onUpdate, settings.thirdPartyApi, t],
  );

  const isInstallDisabled = installState === 'installed';
  const installDescription =
    installState === 'installed'
      ? t('settingsInstallAppUnavailableTitle')
      : installState === 'manual'
        ? t('settingsInstallAppManualTitle')
        : undefined;
  const localAppDataDescription = isAppDataSizeLoading
    ? t('settingsLocalAppDataLoading')
    : hasAppDataSizeError
      ? t('settingsLocalAppDataError')
      : formattedTotalSize;
  const importExportRows = [
    {
      key: 'settings',
      label: t('settingsDataSettings'),
      description: t('settingsDataSettingsDescription'),
      icon: <Settings size={16} strokeWidth={1.5} />,
      importRef: settingsImportRef,
      onImport: (file: File) => setPendingSettingsImportFile(file),
      onExport: onExportSettings,
    },
    {
      key: 'providers',
      label: t('settingsDataProviders'),
      icon: <Network size={16} strokeWidth={1.5} />,
      importRef: providersImportRef,
      onImport: handleImportProviders,
      onExport: () => handleExportProviders(false),
    },
    {
      key: 'history',
      label: t('settingsDataHistory'),
      icon: <MessageSquare size={16} strokeWidth={1.5} />,
      importRef: historyImportRef,
      onImport: onImportHistory,
      onExport: onExportHistory,
    },
    {
      key: 'scenarios',
      label: t('settingsDataScenarios'),
      icon: <IconScenarios size={16} strokeWidth={1.5} />,
      importRef: scenariosImportRef,
      onImport: onImportScenarios,
      onExport: onExportScenarios,
    },
  ];

  return (
    <div className="space-y-4">
      <div data-settings-item="data-import-export">
        <DataCard title={t('settingsDataImportsExports')} icon={<Database size={14} strokeWidth={1.5} />}>
          {importExportRows.map(({ key, label, description, icon, importRef, onImport, onExport }) => (
            <div key={key} data-settings-item={`data-${key}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span aria-hidden="true" className="shrink-0 text-[var(--theme-text-secondary)]">
                    {icon}
                  </span>
                  <span className="min-w-0 wrap-anywhere text-sm font-medium text-[var(--theme-text-primary)]">
                    {label}
                  </span>
                </div>
                <div className="flex items-stretch gap-1.5">
                  {key === 'providers' ? (
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={t('settingsDataExportAction', { target: label })}
                          className={TRANSFER_BUTTON_CLASS}
                        >
                          <span>{t('export')}</span>
                          <ChevronDown size={12} aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-w-[calc(100vw-1rem)]">
                        <DropdownMenuItem onSelect={onExport} className="min-h-10">
                          <Download size={14} aria-hidden="true" />
                          {t('settingsExportSafeProviders')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => setIsFullExportConfirmOpen(true)}
                          variant="danger"
                          className="min-h-10 text-[var(--theme-text-danger)]"
                        >
                          <KeyRound size={14} aria-hidden="true" className="text-[var(--theme-text-danger)]" />
                          {t('settingsExportFullProviders')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <button
                      type="button"
                      onClick={onExport}
                      aria-label={t('settingsDataExportAction', { target: label })}
                      className={TRANSFER_BUTTON_CLASS}
                    >
                      <Download size={12} strokeWidth={1.5} aria-hidden="true" /> {t('export')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    aria-label={t('settingsDataImportAction', { target: label })}
                    className={TRANSFER_BUTTON_CLASS}
                  >
                    <Upload size={12} strokeWidth={1.5} aria-hidden="true" /> {t('import')}
                  </button>
                </div>
                {description && (
                  <p className="col-span-full pl-[26px] text-xs leading-relaxed text-[var(--theme-text-secondary)]">
                    {description}
                  </p>
                )}
                <input
                  type="file"
                  ref={importRef}
                  onChange={() => handleFileImport(importRef, onImport)}
                  accept=".json"
                  className="hidden"
                />
              </div>
            </div>
          ))}
        </DataCard>
      </div>

      <FileStrategyControl settings={settings} onUpdate={onUpdate} />

      <div data-settings-item="data-system-tools">
        <DataCard title={t('settingsSystemTools')} icon={<Settings size={14} strokeWidth={1.5} />}>
          <ActionRow label={t('settingsLocalAppData')} description={localAppDataDescription}>
            <button
              type="button"
              onClick={() => void refreshAppDataSize()}
              disabled={isAppDataSizeLoading}
              className={SETTINGS_OUTLINE_BUTTON_CLASS}
            >
              <RefreshCw size={12} strokeWidth={1.5} /> {t('refresh')}
            </button>
          </ActionRow>
          <div data-settings-item="data-enable-logging">
            <ActionRow label={t('settingsEnableLogging')} description={t('settingsEnableLoggingDescription')}>
              <Toggle
                checked={settings.isLoggingEnabled ?? false}
                onChange={(enabled) => onUpdate('isLoggingEnabled', enabled)}
                ariaLabel={t('settingsEnableLogging')}
              />
            </ActionRow>
          </div>
          <div data-settings-item="data-logs">
            <ActionRow label={t('settingsViewLogsAndUsage')}>
              <button
                type="button"
                onClick={() => onOpenLogViewer({ initialTab: 'usage', initialUsageTab: 'overview' })}
                className={SETTINGS_OUTLINE_BUTTON_CLASS}
              >
                {t('settingsViewLogs')}
              </button>
            </ActionRow>
          </div>
          <div data-settings-item="data-clear-logs">
            <ActionRow label={t('settingsClearLogs')} description={t('settingsClearLogsScope')}>
              <button
                type="button"
                onClick={onClearLogs}
                className={SETTINGS_DANGER_OUTLINE_BUTTON_CLASS}
                aria-label={t('settingsClearLogs')}
              >
                <Trash2 size={12} strokeWidth={1.5} aria-hidden="true" /> {t('clear')}
              </button>
            </ActionRow>
          </div>
          <div data-settings-item="data-install-app">
            <ActionRow label={t('settingsInstallApp')} description={installDescription}>
              <button
                type="button"
                onClick={onInstallPwa}
                disabled={isInstallDisabled}
                aria-label={t('settingsInstallAppAria')}
                className={SETTINGS_OUTLINE_BUTTON_CLASS}
              >
                {t('settingsInstallApp')}
              </button>
            </ActionRow>
          </div>
        </DataCard>
      </div>

      {/* Danger severity escalates by consequence: reset < delete chats < wipe all data. */}
      <div
        className={`${SETTINGS_SECTION_CARD_CLASS} border-[var(--theme-text-danger)]/30`}
        data-settings-item="data-danger"
      >
        <h4 className={`${SETTINGS_SECTION_LABEL_CLASS} mb-1 flex items-center gap-2 text-[var(--theme-text-danger)]`}>
          <AlertTriangle size={14} strokeWidth={1.75} />
          {t('settingsDangerZone')}
        </h4>

        <div className="divide-y divide-[var(--theme-border-secondary)]/40">
          <div data-settings-item="data-reset">
            <ActionRow label={t('settingsReset')} description={t('settingsResetScope')}>
              <button
                type="button"
                onClick={onReset}
                aria-label={t('settingsReset')}
                className={SETTINGS_OUTLINE_BUTTON_CLASS}
              >
                <RefreshCw size={12} strokeWidth={1.5} /> {t('settingsResetAction')}
              </button>
            </ActionRow>
          </div>

          <div data-settings-item="data-clear-history">
            <ActionRow label={t('settingsClearHistory')} description={t('settingsClearHistoryScope')}>
              <button
                type="button"
                onClick={onClearHistory}
                aria-label={t('settingsClearHistory')}
                className={SETTINGS_DANGER_OUTLINE_BUTTON_CLASS}
              >
                <Trash2 size={12} strokeWidth={1.5} /> {t('settingsDeleteChatRecords')}
              </button>
            </ActionRow>
          </div>

          <div data-settings-item="data-clear-cache">
            <ActionRow label={t('settingsClearCache')} description={t('settingsClearCacheScope')}>
              <button
                type="button"
                onClick={onClearCache}
                aria-label={t('settingsClearCache')}
                className={SETTINGS_DANGER_SOLID_BUTTON_CLASS}
              >
                <Database size={12} strokeWidth={1.5} /> {t('delete')}
              </button>
            </ActionRow>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isFullExportConfirmOpen}
        onClose={() => setIsFullExportConfirmOpen(false)}
        onConfirm={() => {
          setIsFullExportConfirmOpen(false);
          handleExportProviders(true);
        }}
        title={t('settingsExportFullProvidersConfirmTitle')}
        message={t('settingsExportFullProvidersConfirmMessage')}
        confirmLabel={t('settingsExportFullProvidersConfirmTitle')}
        cancelLabel={t('cancel')}
        isDanger
      />
      <ConfirmationModal
        isOpen={pendingSettingsImportFile !== null}
        onClose={() => setPendingSettingsImportFile(null)}
        onConfirm={() => {
          const file = pendingSettingsImportFile;
          setPendingSettingsImportFile(null);
          if (file) onImportSettings(file);
        }}
        title={t('settingsImportSettingsConfirmTitle')}
        message={t('settingsImportSettingsConfirmMessage')}
        confirmLabel={t('import')}
        cancelLabel={t('cancel')}
      />
    </div>
  );

  function handleFileImport(ref: RefObject<HTMLInputElement | null>, handler: (file: File) => void) {
    const file = ref.current?.files?.[0];
    if (file) handler(file);
    if (ref.current) ref.current.value = '';
  }
};
