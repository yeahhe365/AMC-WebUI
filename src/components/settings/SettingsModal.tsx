import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { type AppSettings, type ChatSettings, type ModelOption } from '@/types';
import { Modal } from '@/components/shared/Modal';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { useSettingsLogic } from '@/hooks/settings/useSettingsLogic';
import { PROVIDER_DETAIL_SETTINGS_ITEM_IDS } from '@/constants/settingsSearchCatalog';
import { SettingsSidebar } from './SettingsSidebar';
import { SettingsContent } from './SettingsContent';
import { SettingsSearchResults } from './SettingsSearchResults';
import { type SettingsTransferProps } from './settingsTypes';
import type { LogViewerProps } from '@/components/log-viewer/LogViewer';
import { useSettingsTransferActions } from '@/hooks/data-management/useSettingsTransferActions';
import { useSettingsModalSearch } from './modal/useSettingsModalSearch';
import { SettingsModalHeader } from './modal/SettingsModalHeader';

const findSettingsTrigger = (label: string): HTMLElement | null => {
  if (typeof document === 'undefined') return null;
  const buttons = Array.from(document.querySelectorAll<HTMLElement>('button, a'));
  return (
    buttons.find((element) => element.getAttribute('aria-label') === label) ??
    buttons.find((element) => element.textContent?.trim() === label) ??
    null
  );
};

interface SettingsModalProps extends SettingsTransferProps {
  isOpen: boolean;
  onClose: () => void;
  currentSettings: AppSettings;
  currentThemeId: string;
  currentChatSettings?: ChatSettings;
  hasActiveSession?: boolean;
  availableModels: ModelOption[];
  onSave: (newSettings: AppSettings) => void;
  onSaveCurrentChatSettings?: (newSettings: ChatSettings) => void;
  onClearAllHistory: () => void;
  onClearCache: () => void;
  onOpenLogViewer: (state?: Pick<LogViewerProps, 'initialTab' | 'initialUsageTab'>) => void;
  setAvailableModels: (models: ModelOption[]) => void;
  onImportSettings?: (file: File) => void;
  onExportSettings?: () => void;
  onImportHistory?: (file: File) => void;
  onExportHistory?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentSettings,
  currentThemeId,
  currentChatSettings: _currentChatSettings,
  hasActiveSession: _hasActiveSession = false,
  availableModels,
  onSave,
  onSaveCurrentChatSettings: _onSaveCurrentChatSettings,
  onClearAllHistory,
  onClearCache,
  onOpenLogViewer,
  onInstallPwa,
  installState,
  onImportScenarios,
  onExportScenarios,
  setAvailableModels,
}) => {
  const { t } = useI18n();
  const panelId = useId();
  const isCompact = useResponsiveValue(true, false, 767);
  const [liveSettings, setLiveSettings] = useState(currentSettings);
  const settingsReturnFocusRef = useRef<HTMLElement | null>(null);
  const prevIsOpenRef = useRef(isOpen);

  if (isOpen && !prevIsOpenRef.current) {
    const activeElement = document.activeElement as HTMLElement | null;
    const trigger =
      activeElement && !activeElement.closest('[data-modal-backdrop="true"]')
        ? activeElement
        : findSettingsTrigger(t('settingsTitle'));
    if (trigger) settingsReturnFocusRef.current = trigger;
    prevIsOpenRef.current = true;
  }

  useEffect(() => {
    setLiveSettings(currentSettings);
  }, [currentSettings]);

  const handleSaveSettings = useCallback(
    (nextSettings: AppSettings) => {
      setLiveSettings(nextSettings);
      onSave(nextSettings);
    },
    [onSave],
  );

  const settingsTransferActions = useSettingsTransferActions();

  const {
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
  } = useSettingsLogic({
    isOpen,
    currentSettings: liveSettings,
    onSave: handleSaveSettings,
    onClearAllHistory,
    onClearCache,
    onImportHistory: settingsTransferActions.onImportHistory,
    t,
  });

  const {
    searchQuery,
    setSearchQuery,
    isSearching,
    searchResults,
    clampedSearchSelectedIndex,
    activeSearchOptionId,
    searchInputRef,
    searchButtonRef,
    isCompactSearchOpen,
    handleOpenSearch,
    handleCloseSearch,
    activeTabRef,
    pendingFocusId,
    handleTabChange,
    handleSelectSearchResult,
    searchResultsId,
  } = useSettingsModalSearch({
    isOpen,
    isCompact,
    activeTab,
    settings: liveSettings,
    setActiveTab,
    scrollContainerRef,
    beginAnchorScroll,
    saveActiveScrollPosition,
    t,
  });

  const displayedTab = activeTab === 'api' ? 'gemini' : activeTab;
  const activeTabLabelKey = tabs.find((tab) => tab.id === displayedTab)?.labelKey;

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        noPadding
        enterAnimationClassName=""
        ariaLabel={t('settingsTitle')}
        contentClassName="flex h-dvh w-full max-w-6xl flex-col overflow-hidden bg-[var(--theme-bg-primary)] shadow-2xl sm:h-[min(86dvh,52rem)] sm:w-[90vw] sm:rounded-2xl md:flex-row [@media(max-height:480px)]:h-dvh [@media(max-height:480px)]:w-full [@media(max-height:480px)]:rounded-none"
        initialFocusRef={activeTabRef}
        returnFocusRef={settingsReturnFocusRef}
      >
        <SettingsSidebar
          tabs={tabs}
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          onClose={onClose}
          activeTabRef={activeTabRef}
          panelId={panelId}
          searchInputRef={searchInputRef}
          searchButtonRef={searchButtonRef}
          isCompact={isCompact}
          isCompactSearchOpen={isCompactSearchOpen}
          onOpenSearch={handleOpenSearch}
          onCloseSearch={handleCloseSearch}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchExpanded={searchResults.length > 0}
          searchResultsId={searchResultsId}
          searchActiveOptionId={activeSearchOptionId}
        />

        <main
          data-settings-main-container="true"
          className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--theme-bg-primary)] relative overflow-hidden"
        >
          <SettingsModalHeader
            activeTab={activeTab}
            activeTabLabelKey={activeTabLabelKey}
            isSearching={isSearching}
            searchResultsCount={searchResults.length}
            onClose={onClose}
            liveSettings={liveSettings}
          />
          <div
            key={isSearching ? 'search-results' : 'settings-content'}
            ref={scrollContainerRef}
            onScroll={isSearching ? undefined : handleContentScroll}
            id={isSearching ? undefined : panelId}
            role={isSearching || isCompact ? undefined : 'tabpanel'}
            aria-labelledby={isSearching || isCompact ? undefined : `${panelId}-${displayedTab}`}
            className={`min-h-0 flex-1 ${activeTab === 'providers' && !isSearching ? 'flex flex-col overflow-hidden' : 'custom-scrollbar overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-6 md:px-7 md:py-5'}`}
          >
            {isSearching ? (
              <div className="max-w-3xl mx-auto w-full">
                <SettingsSearchResults
                  results={searchResults}
                  onSelect={handleSelectSearchResult}
                  selectedIndex={clampedSearchSelectedIndex}
                  query={searchQuery}
                />
              </div>
            ) : (
              <SettingsContent
                activeTab={activeTab}
                initialShowProviderDetails={
                  pendingFocusId !== null && PROVIDER_DETAIL_SETTINGS_ITEM_IDS.has(pendingFocusId)
                }
                currentSettings={liveSettings}
                currentThemeId={currentThemeId}
                availableModels={availableModels}
                updateSetting={updateSetting}
                updateSettings={updateSettings}
                handleModelChange={handleModelChange}
                setAvailableModels={setAvailableModels}
                onClearHistory={handleRequestClearHistory}
                onClearCache={handleRequestClearCache}
                onOpenLogViewer={() => {
                  onOpenLogViewer();
                  onClose();
                }}
                onClearLogs={handleClearLogs}
                onReset={handleResetToDefaults}
                onInstallPwa={onInstallPwa}
                installState={installState}
                onImportSettings={settingsTransferActions.onImportSettings}
                onExportSettings={settingsTransferActions.onExportSettings}
                onImportHistory={handleRequestImportHistory}
                onExportHistory={settingsTransferActions.onExportHistory}
                onImportScenarios={onImportScenarios}
                onExportScenarios={onExportScenarios}
                onCloseModal={onClose}
                activeModelBadgeLabel={t('settingsDefaultModelBadge')}
              />
            )}
          </div>
        </main>
      </Modal>

      {confirmConfig.isOpen && (
        <ConfirmationModal
          isOpen={confirmConfig.isOpen}
          onClose={closeConfirm}
          onConfirm={confirmConfig.onConfirm}
          title={confirmConfig.title}
          message={confirmConfig.message}
          isDanger={confirmConfig.isDanger}
          confirmLabel={confirmConfig.confirmLabel}
          cancelLabel={t('cancel')}
        />
      )}
    </>
  );
};
