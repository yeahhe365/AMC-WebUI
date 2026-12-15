import { useCallback, useState, useEffect, useRef, useLayoutEffect, useMemo } from 'react';
import { type AppSettings } from '@/types';
import { DEFAULT_APP_SETTINGS, getDefaultSettingsModelId } from '@/constants/settingsDefaults';
import { logService } from '@/services/logService';
import { resolveModelSwitchSettings } from '@/utils/model/modelSwitchSettings';
import { type translations } from '@/i18n/translations';
import { useSettingsUiStore, type SettingsTabDescriptor } from '@/stores/settingsUiStore';
import { SETTINGS_TABS, SETTINGS_TAB_LABEL_KEYS } from '@/constants/settingsTabs';
import { APP_SETTINGS_CREDENTIAL_FIELDS } from '@/utils/secretRedaction';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';

interface UseSettingsLogicProps {
  isOpen: boolean;
  currentSettings: AppSettings;
  onSave: (newSettings: AppSettings) => void;
  onClearAllHistory: () => void;
  onClearCache: () => void;
  onImportHistory: (file: File) => void;
  t: (key: keyof typeof translations) => string;
}

/**
 * Window during which a programmatic anchor scroll (settings search
 * "navigate + highlight") owns the scroll container. Avoid restoring a tab
 * over the animation or saving an intermediate position.
 */
export const ANCHOR_SCROLL_LOCK_MS = 1200;

/** Connection, credential, and integration data that "Reset Settings Only"
 * carries over: resetting app preferences must not wipe API keys, deployment
 * flags, third-party providers, or MCP servers. */
const SETTINGS_RESET_PRESERVED_KEYS = [
  ...APP_SETTINGS_CREDENTIAL_FIELDS,
  'useCustomApiConfig',
  'serverManagedApi',
  'useApiProxy',
  'apiProxyUrl',
  'mcpServers',
  'thirdPartyApi',
] as const satisfies ReadonlyArray<keyof AppSettings>;

export const useSettingsLogic = ({
  isOpen,
  currentSettings,
  onSave,
  onClearAllHistory,
  onClearCache,
  onImportHistory,
  t,
}: UseSettingsLogicProps) => {
  const latestSettingsRef = useRef(currentSettings);

  useEffect(() => {
    useSettingsUiStore.getState().hydrateLegacySettingsUiPreferences();
  }, []);

  useEffect(() => {
    latestSettingsRef.current = currentSettings;
  }, [currentSettings]);

  const activeTab = useSettingsUiStore((state) => state.activeTab);
  const setActiveTab = useSettingsUiStore((state) => state.setActiveTab);
  const setScrollPosition = useSettingsUiStore((state) => state.setScrollPosition);

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDanger?: boolean;
    confirmLabel?: string;
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const anchorScrollLockUntilRef = useRef(0);

  /** Begin the lock window for a programmatic anchor scroll (search jump). */
  const beginAnchorScroll = useCallback(() => {
    anchorScrollLockUntilRef.current = Date.now() + ANCHOR_SCROLL_LOCK_MS;
  }, []);

  /** Persist the container's current scrollTop for the active tab. */
  const saveActiveScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (container) {
      setScrollPosition(activeTab, container.scrollTop);
    }
  }, [activeTab, setScrollPosition]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!isOpen || !container) return;

    // Restore once on entry. Subscribing to scrollTop would rerender the whole
    // dialog and write the previous position back during the next scroll frame.
    const savedTop = useSettingsUiStore.getState().scrollPositions[activeTab] ?? 0;
    const frame = requestAnimationFrame(() => {
      if (scrollContainerRef.current === container && Date.now() >= anchorScrollLockUntilRef.current) {
        container.scrollTop = activeTab === 'providers' ? 0 : savedTop;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, isOpen]);

  const handleContentScroll = (event: React.UIEvent<HTMLDivElement>) => {
    // The search jump saves its final position when the animation settles.
    if (Date.now() < anchorScrollLockUntilRef.current) {
      return;
    }
    setScrollPosition(activeTab, event.currentTarget.scrollTop);
  };

  const handleResetToDefaults = () => {
    setConfirmConfig({
      isOpen: true,
      title: t('settingsReset'),
      message: t('settingsResetConfirm'),
      onConfirm: () => {
        const preserved = Object.fromEntries(
          SETTINGS_RESET_PRESERVED_KEYS.map((key) => [key, latestSettingsRef.current[key]]),
        ) as Pick<AppSettings, (typeof SETTINGS_RESET_PRESERVED_KEYS)[number]>;
        const { customModels } = useModelPreferencesStore.getState();
        const modelId = getDefaultSettingsModelId(customModels);
        const nextSettings = { ...DEFAULT_APP_SETTINGS, ...preserved, modelId };
        latestSettingsRef.current = nextSettings;
        onSave(nextSettings);
      },
      isDanger: true,
      confirmLabel: t('settingsResetAction'),
    });
  };

  const handleClearLogs = async () => {
    setConfirmConfig({
      isOpen: true,
      title: t('settingsClearLogs'),
      message: t('settingsClearLogsConfirm'),
      onConfirm: async () => {
        await logService.clearLogs();
      },
      isDanger: true,
      confirmLabel: t('delete'),
    });
  };

  const handleRequestClearHistory = () => {
    setConfirmConfig({
      isOpen: true,
      title: t('settingsClearHistory'),
      message: t('settingsClearHistoryConfirm'),
      onConfirm: onClearAllHistory,
      isDanger: true,
      confirmLabel: t('delete'),
    });
  };

  const handleRequestClearCache = () => {
    setConfirmConfig({
      isOpen: true,
      title: t('settingsClearCache'),
      message: t('settingsClearCacheConfirm'),
      onConfirm: onClearCache,
      isDanger: true,
      confirmLabel: t('clear'),
    });
  };

  const handleRequestImportHistory = (file: File) => {
    setConfirmConfig({
      isOpen: true,
      title: t('settingsImportHistory'),
      message: t('settingsImportHistoryConfirm'),
      onConfirm: () => onImportHistory(file),
      isDanger: false,
      confirmLabel: t('import'),
    });
  };

  const updateSettings = (updates: Partial<AppSettings>) => {
    const previous = latestSettingsRef.current;
    if ((Object.keys(updates) as (keyof AppSettings)[]).every((key) => Object.is(previous[key], updates[key]))) {
      return;
    }

    const nextSettings = { ...previous, ...updates };
    latestSettingsRef.current = nextSettings;
    onSave(nextSettings);
  };

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    updateSettings({ [key]: value });

  const handleModelChange = (newModelId: string, providerId = latestSettingsRef.current.providerId) => {
    const latestSettings = latestSettingsRef.current;

    if (latestSettings.modelId === newModelId) {
      updateSetting('providerId', providerId);
      return;
    }

    const nextSettings = {
      ...latestSettings,
      providerId,
      ...resolveModelSwitchSettings({
        currentSettings: latestSettings,
        sourceSettings: latestSettings,
        targetModelId: newModelId,
      }),
    };

    latestSettingsRef.current = nextSettings;
    onSave(nextSettings);
  };

  const tabs = useMemo<SettingsTabDescriptor[]>(
    () => SETTINGS_TABS.map((id) => ({ id, labelKey: SETTINGS_TAB_LABEL_KEYS[id] })),
    [],
  );

  const closeConfirm = () => setConfirmConfig((prev) => ({ ...prev, isOpen: false }));

  return {
    activeTab,
    setActiveTab,
    confirmConfig,
    closeConfirm,
    scrollContainerRef,
    handleContentScroll,
    beginAnchorScroll,
    saveActiveScrollPosition,
    handleResetToDefaults,
    handleClearLogs,
    handleRequestClearHistory,
    handleRequestClearCache,
    handleRequestImportHistory,
    updateSetting,
    updateSettings,
    handleModelChange,
    tabs,
  };
};
