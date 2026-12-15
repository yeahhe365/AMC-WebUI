import React, { type RefObject, Suspense, useState } from 'react';
import { type AppSettings, type ModelOption, type ChatSettings, type SavedScenario } from '@/types';
import type { LogViewerProps } from '@/components/log-viewer/LogViewer';
import type { PwaInstallState } from '@/pwa/install';
import { lazyNamedComponent, loadNamedComponent } from '@/utils/lazyNamedComponent';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import {
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import type { ScenarioStorage } from '@/hooks/scenarios/usePreloadedScenarios';
import { ensureFeatureTranslations } from '@/i18n/translations';
import { logService } from '@/services/logService';

const LazySettingsModal = lazyNamedComponent(() => import('@/components/settings/SettingsModal'), 'SettingsModal');
const LazyLogViewer = lazyNamedComponent(() => import('@/components/log-viewer/LogViewer'), 'LogViewer');
const LazyExportChatModal = lazyNamedComponent(() => import('./ExportChatModal'), 'ExportChatModal');

interface ScenarioDialogProps extends ScenarioStorage {
  onClose: () => void;
  onLoadScenario: (scenario: SavedScenario) => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

const ScenarioDialog = ({
  getScenariosWhenReady,
  handleSaveAllScenarios,
  onClose,
  onLoadScenario,
  returnFocusRef,
}: ScenarioDialogProps) => {
  const { t } = useI18n();
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState<{
    Component: typeof import('@/components/scenarios/PreloadedMessagesModal').PreloadedMessagesModal;
    scenarios: SavedScenario[];
  } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void Promise.all([
      loadNamedComponent(() => import('@/components/scenarios/PreloadedMessagesModal'), 'PreloadedMessagesModal'),
      getScenariosWhenReady(),
      ensureFeatureTranslations('scenarios'),
    ])
      .then(([modal, scenarios]) => {
        if (!cancelled) setReady({ Component: modal.default, scenarios });
      })
      .catch((error) => {
        if (cancelled) return;
        logService.error('Failed to open scenarios', { error });
        setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, getScenariosWhenReady]);

  if (ready) {
    return (
      <ready.Component
        isOpen
        onClose={onClose}
        savedScenarios={ready.scenarios}
        onSaveAllScenarios={handleSaveAllScenarios}
        onLoadScenario={onLoadScenario}
        returnFocusRef={returnFocusRef}
      />
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      ariaLabelledBy="scenario-status-title"
      returnFocusRef={returnFocusRef}
      contentClassName="w-full max-w-sm space-y-4 rounded-2xl bg-[var(--theme-bg-primary)] p-5 shadow-xl"
    >
      {failed ? (
        <div role="alert" className="space-y-2">
          <h2 id="scenario-status-title" className="text-base font-semibold text-[var(--theme-text-primary)]">
            {t('scenariosLoadFailedTitle')}
          </h2>
          <p className="text-sm text-[var(--theme-text-secondary)]">{t('scenariosLoadFailedDescription')}</p>
        </div>
      ) : (
        <h2 id="scenario-status-title" role="status" className="text-base text-[var(--theme-text-secondary)]">
          {t('loading')}
        </h2>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          className={`${SETTINGS_SECONDARY_ACTION_BUTTON_CLASS} min-h-11`}
        >
          {t('close')}
        </button>
        {failed && (
          <button
            type="button"
            onClick={() => {
              closeButtonRef.current?.focus({ preventScroll: true });
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
            className={`${SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} min-h-11`}
          >
            {t('scenariosRetryLoad')}
          </button>
        )}
      </div>
    </Modal>
  );
};

interface AppModalsProps extends ScenarioStorage {
  isSettingsModalOpen?: boolean;
  setIsSettingsModalOpen?: (isOpen: boolean) => void;
  appSettings?: AppSettings;
  availableModels: ModelOption[];
  handleSaveSettings: (newSettings: AppSettings) => void;
  handleSaveCurrentChatSettings: (newSettings: ChatSettings) => void;
  clearCacheAndReload: () => void;
  clearAllHistory: () => void;
  handleInstallPwa: () => void;
  installState: PwaInstallState;

  isPreloadedMessagesModalOpen?: boolean;
  scenarioTriggerRef: RefObject<HTMLButtonElement | null>;
  setIsPreloadedMessagesModalOpen?: (isOpen: boolean) => void;
  handleLoadPreloadedScenario: (scenario: SavedScenario) => void;

  isExportModalOpen: boolean;
  setIsExportModalOpen: (isOpen: boolean) => void;
  handleExportChat: (format: 'png' | 'html' | 'txt' | 'json') => Promise<void>;
  exportStatus: 'idle' | 'exporting';

  isLogViewerOpen?: boolean;
  setIsLogViewerOpen?: (isOpen: boolean | ((prev: boolean) => boolean)) => void;
  currentChatSettings: ChatSettings;
  activeSessionId: string | null;

  setAvailableModels: (models: ModelOption[]) => void;
}

export const AppModals: React.FC<AppModalsProps> = (props) => {
  const [logViewerState, setLogViewerState] = useState<Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>>({
    initialTab: 'console',
    initialUsageTab: 'overview',
  });
  const [readyFeatures, setReadyFeatures] = useState({
    settings: false,
    logViewer: false,
  });
  const {
    isSettingsModalOpen = false,
    setIsSettingsModalOpen = () => {},
    appSettings,
    availableModels,
    handleSaveSettings,
    handleSaveCurrentChatSettings,
    clearCacheAndReload,
    clearAllHistory,
    handleInstallPwa,
    installState,
    getScenariosWhenReady,
    isPreloadedMessagesModalOpen = false,
    scenarioTriggerRef,
    setIsPreloadedMessagesModalOpen = () => {},
    handleSaveAllScenarios,
    handleLoadPreloadedScenario,
    isExportModalOpen,
    setIsExportModalOpen,
    handleExportChat,
    exportStatus,
    isLogViewerOpen = false,
    setIsLogViewerOpen = () => {},
    currentChatSettings,
    activeSessionId,
    setAvailableModels,
  } = props;

  const openLogViewer = (state?: Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>) => {
    setLogViewerState({
      initialTab: 'console',
      initialUsageTab: 'overview',
      ...state,
    });
    setIsLogViewerOpen(true);
  };

  React.useEffect(() => {
    if (!isSettingsModalOpen || readyFeatures.settings) return;

    let isCancelled = false;
    void ensureFeatureTranslations('settings')
      .then(() => {
        if (!isCancelled) {
          setReadyFeatures((current) => ({ ...current, settings: true }));
        }
      })
      .catch((error) => logService.error('[AppModals] Failed to load settings translations', { error }));

    return () => {
      isCancelled = true;
    };
  }, [isSettingsModalOpen, readyFeatures.settings]);

  React.useEffect(() => {
    if (!isLogViewerOpen || readyFeatures.logViewer) return;

    let isCancelled = false;
    void ensureFeatureTranslations('logViewer')
      .then(() => {
        if (!isCancelled) {
          setReadyFeatures((current) => ({ ...current, logViewer: true }));
        }
      })
      .catch((error) => logService.error('[AppModals] Failed to load logViewer translations', { error }));

    return () => {
      isCancelled = true;
    };
  }, [isLogViewerOpen, readyFeatures.logViewer]);

  return (
    <>
      {isLogViewerOpen && readyFeatures.logViewer && (
        <Suspense fallback={null}>
          <LazyLogViewer
            isOpen={isLogViewerOpen}
            onClose={() => {
              setIsLogViewerOpen(false);
              setLogViewerState({ initialTab: 'console', initialUsageTab: 'overview' });
            }}
            appSettings={appSettings!}
            currentChatSettings={currentChatSettings}
            initialTab={logViewerState.initialTab}
            initialUsageTab={logViewerState.initialUsageTab}
          />
        </Suspense>
      )}
      {isSettingsModalOpen && readyFeatures.settings && (
        <Suspense fallback={null}>
          <LazySettingsModal
            isOpen={isSettingsModalOpen}
            onClose={() => setIsSettingsModalOpen(false)}
            currentSettings={appSettings!}
            currentChatSettings={currentChatSettings}
            hasActiveSession={!!activeSessionId}
            availableModels={availableModels}
            onSave={handleSaveSettings}
            onSaveCurrentChatSettings={handleSaveCurrentChatSettings}
            onClearAllHistory={clearAllHistory}
            onClearCache={clearCacheAndReload}
            onOpenLogViewer={openLogViewer}
            onInstallPwa={handleInstallPwa}
            installState={installState}
            getScenariosWhenReady={getScenariosWhenReady}
            handleSaveAllScenarios={handleSaveAllScenarios}
            setAvailableModels={setAvailableModels}
          />
        </Suspense>
      )}
      {isPreloadedMessagesModalOpen && (
        <ScenarioDialog
          onClose={() => setIsPreloadedMessagesModalOpen(false)}
          returnFocusRef={scenarioTriggerRef}
          getScenariosWhenReady={getScenariosWhenReady}
          handleSaveAllScenarios={handleSaveAllScenarios}
          onLoadScenario={handleLoadPreloadedScenario}
        />
      )}
      {isExportModalOpen && (
        <Suspense fallback={null}>
          <LazyExportChatModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            onExport={handleExportChat}
            exportStatus={exportStatus}
          />
        </Suspense>
      )}
    </>
  );
};
