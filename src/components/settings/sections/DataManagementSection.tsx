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
import { Button } from '@/components/shared/Button';
import { Toggle } from '@/components/shared/Toggle';
import type { AppSettings } from '@/types';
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

const ACTION_BUTTON_CLASS = 'max-w-full wrap-anywhere pointer-fine:min-h-9 [&>svg]:shrink-0';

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
  labelFor?: string;
}> = ({ label, children, description, labelFor }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
    <div className={`max-w-full wrap-anywhere ${description ? 'min-w-[min(100%,10rem)] flex-1' : 'grow'}`}>
      <div className="text-sm font-medium text-[var(--theme-text-primary)]">
        {labelFor ? (
          <label htmlFor={labelFor} className="cursor-pointer">
            {label}
          </label>
        ) : (
          label
        )}
      </div>
      {description && (
        <p className="mt-0.5 text-xs leading-relaxed text-[var(--theme-text-secondary)]">{description}</p>
      )}
    </div>
    <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1.5">{children}</div>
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
  const providersExportRef = useRef<HTMLButtonElement>(null);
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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 py-2.5">
                <div className="flex max-w-full grow items-center gap-2.5">
                  <span aria-hidden="true" className="shrink-0 text-[var(--theme-text-secondary)]">
                    {icon}
                  </span>
                  <span className="min-w-0 wrap-anywhere text-sm font-medium text-[var(--theme-text-primary)]">
                    {label}
                  </span>
                </div>
                <div className="ml-auto grid max-w-full grid-cols-2 items-stretch gap-1.5">
                  {key === 'providers' ? (
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          ref={providersExportRef}
                          aria-label={t('settingsDataExportAction', { target: label })}
                          variant="outline"
                          size="sm"
                          className={ACTION_BUTTON_CLASS}
                        >
                          <span>{t('export')}</span>
                          <ChevronDown size={12} aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-w-[calc(100vw-1rem)]">
                        <DropdownMenuItem onSelect={onExport} className="min-h-10 pointer-coarse:min-h-11">
                          <Download size={14} aria-hidden="true" className="shrink-0" />
                          {t('settingsExportSafeProviders')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => setIsFullExportConfirmOpen(true)}
                          variant="danger"
                          className="min-h-10 pointer-coarse:min-h-11"
                        >
                          <KeyRound size={14} aria-hidden="true" className="shrink-0" />
                          {t('settingsExportFullProviders')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button
                      onClick={onExport}
                      aria-label={t('settingsDataExportAction', { target: label })}
                      variant="outline"
                      size="sm"
                      className={ACTION_BUTTON_CLASS}
                    >
                      <Download size={12} strokeWidth={1.5} aria-hidden="true" /> {t('export')}
                    </Button>
                  )}
                  <Button
                    onClick={() => importRef.current?.click()}
                    aria-label={t('settingsDataImportAction', { target: label })}
                    variant="outline"
                    size="sm"
                    className={ACTION_BUTTON_CLASS}
                  >
                    <Upload size={12} strokeWidth={1.5} aria-hidden="true" /> {t('import')}
                  </Button>
                </div>
                {description && (
                  <p className="basis-full pl-[26px] text-xs leading-relaxed text-[var(--theme-text-secondary)]">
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
            <Button
              onClick={() => void refreshAppDataSize()}
              disabled={isAppDataSizeLoading}
              variant="outline"
              size="sm"
              className={ACTION_BUTTON_CLASS}
            >
              <RefreshCw size={12} strokeWidth={1.5} /> {t('refresh')}
            </Button>
          </ActionRow>
          <div data-settings-item="data-enable-logging">
            <ActionRow
              label={t('settingsEnableLogging')}
              labelFor="settings-enable-logging"
              description={t('settingsEnableLoggingDescription')}
            >
              <Toggle
                id="settings-enable-logging"
                checked={settings.isLoggingEnabled ?? false}
                onChange={(enabled) => onUpdate('isLoggingEnabled', enabled)}
                ariaLabel={t('settingsEnableLogging')}
              />
            </ActionRow>
          </div>
          <div data-settings-item="data-logs">
            <ActionRow label={t('settingsViewLogsAndUsage')}>
              <Button
                variant="outline"
                size="sm"
                className={ACTION_BUTTON_CLASS}
                onClick={() => onOpenLogViewer({ initialTab: 'console' })}
              >
                {t('settingsViewLogs')}
              </Button>
              <Button
                onClick={() => onOpenLogViewer({ initialTab: 'usage', initialUsageTab: 'overview' })}
                variant="outline"
                size="sm"
                className={ACTION_BUTTON_CLASS}
              >
                {t('settingsViewUsage')}
              </Button>
            </ActionRow>
          </div>
          <div data-settings-item="data-clear-logs">
            <ActionRow label={t('settingsClearLogs')} description={t('settingsClearLogsScope')}>
              <Button
                onClick={onClearLogs}
                variant="danger"
                size="sm"
                className={ACTION_BUTTON_CLASS}
                aria-label={t('settingsClearLogs')}
              >
                <Trash2 size={12} strokeWidth={1.5} aria-hidden="true" /> {t('clear')}
              </Button>
            </ActionRow>
          </div>
          <div data-settings-item="data-install-app">
            <ActionRow label={t('settingsInstallApp')} description={installDescription}>
              <Button
                onClick={onInstallPwa}
                disabled={isInstallDisabled}
                aria-label={t(isInstallDisabled ? 'settingsInstalled' : 'settingsInstallAppAria')}
                variant="outline"
                size="sm"
                className={ACTION_BUTTON_CLASS}
              >
                {t(isInstallDisabled ? 'settingsInstalled' : 'settingsInstallAction')}
              </Button>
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
              <Button
                onClick={onReset}
                aria-label={t('settingsReset')}
                variant="outline"
                size="sm"
                className={ACTION_BUTTON_CLASS}
              >
                <RefreshCw size={12} strokeWidth={1.5} /> {t('settingsResetAction')}
              </Button>
            </ActionRow>
          </div>

          <div data-settings-item="data-clear-history">
            <ActionRow label={t('settingsClearHistory')} description={t('settingsClearHistoryScope')}>
              <Button
                onClick={onClearHistory}
                aria-label={t('settingsClearHistory')}
                variant="danger"
                size="sm"
                className={ACTION_BUTTON_CLASS}
              >
                <Trash2 size={12} strokeWidth={1.5} /> {t('delete')}
              </Button>
            </ActionRow>
          </div>

          <div data-settings-item="data-clear-cache">
            <ActionRow label={t('settingsClearCache')} description={t('settingsClearCacheScope')}>
              <Button
                onClick={onClearCache}
                aria-label={t('settingsClearCache')}
                variant="dangerSolid"
                size="sm"
                className={ACTION_BUTTON_CLASS}
              >
                <Database size={12} strokeWidth={1.5} /> {t('clear')}
              </Button>
            </ActionRow>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isFullExportConfirmOpen}
        onClose={() => setIsFullExportConfirmOpen(false)}
        onConfirm={() => handleExportProviders(true)}
        title={t('settingsExportFullProvidersConfirmTitle')}
        message={t('settingsExportFullProvidersConfirmMessage')}
        confirmLabel={t('export')}
        getReturnFocusTarget={() => providersExportRef.current}
        cancelLabel={t('cancel')}
        isDanger
      />
      <ConfirmationModal
        isOpen={pendingSettingsImportFile !== null}
        onClose={() => setPendingSettingsImportFile(null)}
        onConfirm={() => {
          const file = pendingSettingsImportFile;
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
