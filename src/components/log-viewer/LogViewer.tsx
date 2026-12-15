import React, { useState, useEffect, useCallback, useRef } from 'react';
import { logService } from '@/services/logService';
import type { LogEntry, TokenUsageStats } from '@/types/logging';
import { type AppSettings, type ChatSettings } from '@/types';
import { X, Terminal, Coins } from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import { ConsoleTab } from './ConsoleTab';
import { TokenUsageTab } from './TokenUsageTab';
import { ApiUsageTab } from './ApiUsageTab';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { UsageOverviewTab } from './UsageOverviewTab';
import { useI18n } from '@/contexts/I18nContext';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';
import {
  SETTINGS_SEGMENTED_ACTIVE_CLASS,
  SETTINGS_SEGMENTED_IDLE_CLASS,
  SETTINGS_SEGMENTED_TRACK_CLASS,
} from '@/constants/designTokens';

const mainTabClass = `flex min-h-11 items-center justify-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-[var(--theme-text-secondary)] transition-colors hover:text-[var(--theme-text-primary)] aria-pressed:border-[var(--theme-border-focus)] aria-pressed:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`;

const usageTabs = [
  { id: 'overview', label: 'logViewerOverviewTab' },
  { id: 'tokens', label: 'logViewerTokensTab' },
  { id: 'api', label: 'logViewerApiKeysTab' },
] as const;

export interface LogViewerProps {
  isOpen: boolean;
  onClose: () => void;
  appSettings: AppSettings;
  currentChatSettings: ChatSettings;
  initialTab?: 'console' | 'usage';
  initialUsageTab?: 'overview' | 'tokens' | 'api';
}

export const LogViewer: React.FC<LogViewerProps> = ({
  isOpen,
  onClose,
  appSettings,
  currentChatSettings,
  initialTab = 'console',
  initialUsageTab = 'overview',
}) => {
  const { t } = useI18n();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [apiKeyUsage, setApiKeyUsage] = useState<Map<string, number>>(new Map());
  const [tokenUsage, setTokenUsage] = useState<Map<string, TokenUsageStats>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [activeTab, setActiveTab] = useState<'console' | 'usage'>(initialTab);
  const [activeUsageTab, setActiveUsageTab] = useState<'overview' | 'tokens' | 'api'>(initialUsageTab);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Guards against the fetch-on-open effect re-entering: previously `fetchLogs`
  // depended on [logs.length, isLoading], and every setIsLoading transition
  // recreated the callback, which retriggered the open effect — an infinite fetch loop.
  const isFetchingRef = useRef(false);
  const hasFetchedOnOpenRef = useRef(false);

  const fetchLogs = useCallback(
    async (reset = false) => {
      if (isFetchingRef.current && !reset) return;
      isFetchingRef.current = true;
      setIsLoading(true);
      try {
        const currentCount = reset ? 0 : logs.length;
        const newLogs = await logService.getRecentLogs(100, currentCount);

        if (reset) {
          setLogs(newLogs);
        } else {
          setLogs((prev) => {
            const existingIds = new Set(prev.map((log) => log.id));
            const uniqueNew = newLogs.filter((log) => !existingIds.has(log.id));
            return [...prev, ...uniqueNew];
          });
        }

        setHasMore(newLogs.length === 100);
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
      }
    },
    [logs.length],
  );

  useEffect(() => {
    if (isOpen) {
      // Fetch exactly once per open transition — never retrigger on logs.length/isLoading changes.
      hasFetchedOnOpenRef.current = false;
    } else {
      hasFetchedOnOpenRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !hasFetchedOnOpenRef.current) {
      hasFetchedOnOpenRef.current = true;
      fetchLogs(true);
    }
  }, [isOpen, fetchLogs]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setActiveUsageTab(initialUsageTab);
    }
  }, [initialTab, initialUsageTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const unsubscribe = logService.subscribe((newLiveLogs) => {
      // Cap in-memory growth so a chatty session can't make the viewer unresponsive.
      const MAX_IN_MEMORY_LOGS = 5000;
      setLogs((prev) => [...newLiveLogs, ...prev].slice(0, MAX_IN_MEMORY_LOGS));
    });
    return () => unsubscribe();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && appSettings.useCustomApiConfig) {
      const unsubscribe = logService.subscribeToApiKeys(setApiKeyUsage);
      return () => unsubscribe();
    }
    return undefined;
  }, [isOpen, appSettings.useCustomApiConfig]);

  useEffect(() => {
    if (isOpen) {
      const unsubscribe = logService.subscribeToTokenUsage(setTokenUsage);
      return () => unsubscribe();
    }
    return undefined;
  }, [isOpen]);

  const handleClear = async () => {
    await logService.clearLogs();
    setLogs([]);
  };

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        noPadding
        initialFocusRef={closeButtonRef}
        ariaLabel={t('logViewerTitle')}
        contentClassName="w-full h-[100dvh] sm:h-[85vh] sm:max-h-[800px] sm:w-[90vw] max-w-6xl sm:rounded-xl [@media(max-height:480px)]:h-dvh [@media(max-height:480px)]:w-full [@media(max-height:480px)]:rounded-none overflow-hidden flex flex-col shadow-2xl bg-[var(--theme-bg-primary)]"
      >
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-3 sm:grid-cols-[auto_1fr_auto] sm:gap-x-6 sm:px-4">
            <h2 className="flex min-h-12 items-center gap-2 text-lg font-semibold text-[var(--theme-text-primary)]">
              {t('logViewerTitle')}
            </h2>
            <nav
              aria-label={t('logViewerTitle')}
              className="col-span-2 row-start-2 grid grid-cols-2 self-stretch sm:col-span-1 sm:row-start-1 sm:col-start-2 sm:flex sm:gap-2"
            >
              <button
                onClick={() => setActiveTab('console')}
                aria-pressed={activeTab === 'console'}
                className={mainTabClass}
              >
                <Terminal size={16} /> {t('logViewerConsoleTab')}
              </button>
              <button
                onClick={() => setActiveTab('usage')}
                aria-pressed={activeTab === 'usage'}
                className={mainTabClass}
              >
                <Coins size={16} /> {t('logViewerUsageTab')}
              </button>
            </nav>
            <button
              ref={closeButtonRef}
              onClick={onClose}
              className={`${MODAL_CLOSE_BUTTON_CLASS} grid place-items-center`}
              aria-label={t('close')}
            >
              <X size={20} />
            </button>
          </header>

          <div className="flex-grow min-h-0 bg-[var(--theme-bg-secondary)] flex flex-col">
            {activeTab === 'console' && (
              <ConsoleTab
                logs={logs}
                isLoading={isLoading}
                hasMore={hasMore}
                onFetchMore={() => fetchLogs(false)}
                onClear={() => setIsConfirmOpen(true)}
                loggingDisabled={!appSettings.isLoggingEnabled}
              />
            )}

            {activeTab === 'usage' && (
              <>
                <nav
                  aria-label={t('logViewerUsageTab')}
                  className={`${SETTINGS_SEGMENTED_TRACK_CLASS} mx-3 mt-3 shrink-0 sm:mx-4 sm:self-start [@media(max-height:480px)]:mt-1`}
                >
                  {usageTabs.map(({ id, label }) => {
                    if (id === 'api' && !appSettings.useCustomApiConfig) return null;
                    const isActive = activeUsageTab === id;
                    return (
                      <button
                        key={id}
                        aria-pressed={isActive}
                        onClick={() => setActiveUsageTab(id)}
                        className={`min-w-0 flex-1 wrap-anywhere max-sm:px-1 sm:flex-none [@media(pointer:coarse)]:min-h-11 ${isActive ? SETTINGS_SEGMENTED_ACTIVE_CLASS : SETTINGS_SEGMENTED_IDLE_CLASS}`}
                      >
                        {t(label)}
                      </button>
                    );
                  })}
                </nav>

                {activeUsageTab === 'overview' && <UsageOverviewTab />}

                {activeUsageTab === 'tokens' && <TokenUsageTab tokenUsage={tokenUsage} />}

                {activeUsageTab === 'api' && (
                  <ApiUsageTab
                    apiKeyUsage={apiKeyUsage}
                    appSettings={appSettings}
                    currentChatSettings={currentChatSettings}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleClear}
        title={t('logViewerClearTitle')}
        message={t('logViewerClearMessage')}
        confirmLabel={t('logViewerClearButton')}
        isDanger
      />
    </>
  );
};
