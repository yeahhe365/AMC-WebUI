import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { type AppSettings, type ChatSettings, type ModelOption } from '@/types';
import { Modal } from '@/components/shared/Modal';
import { useResponsiveValue } from '@/hooks/ui/useDevice';
import { DESKTOP_BREAKPOINT_PX } from '@/constants/layout';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { useSettingsLogic } from '@/hooks/settings/useSettingsLogic';
import { PROVIDER_DETAIL_SETTINGS_ITEM_IDS } from '@/constants/settingsSearchCatalog';
import { getSettingsCategory, SETTINGS_TAB_LABEL_KEYS, type SettingsTab } from '@/constants/settingsTabs';
import { SettingsSidebar } from './SettingsSidebar';
import { SettingsContent } from './SettingsContent';
import { SettingsSearchResults } from './SettingsSearchResults';
import { ModifiedSettingsList } from './ModifiedSettingsList';
import { type SettingsTransferProps } from './settingsTypes';
import type { LogViewerProps } from '@/components/log-viewer/LogViewer';
import type { ScenarioStorage } from '@/hooks/scenarios/usePreloadedScenarios';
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

interface SettingsModalProps extends SettingsTransferProps, ScenarioStorage {
  isOpen: boolean;
  onClose: () => void;
  currentSettings: AppSettings;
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
  onClose: closeSettings,
  currentSettings,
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
  getScenariosWhenReady,
  handleSaveAllScenarios,
  setAvailableModels,
}) => {
  const { t } = useI18n();
  const panelId = useId();
  const isCompact = useResponsiveValue(true, false, DESKTOP_BREAKPOINT_PX - 1);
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

  const settingsTransferActions = useSettingsTransferActions({ getScenariosWhenReady, handleSaveAllScenarios });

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
    modifiedOnly,
    handleModifiedChange,
    modifiedResults,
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
    availableModels,
    setActiveTab,
    scrollContainerRef,
    beginAnchorScroll,
    saveActiveScrollPosition,
    t,
  });

  const displayedTab = getSettingsCategory(activeTab);
  const activeTabLabelKey = SETTINGS_TAB_LABEL_KEYS[activeTab];
  const navigate = (tab: SettingsTab) => {
    handleTabChange(tab);
    const returning = tab === 'general' || tab === displayedTab;
    window.requestAnimationFrame(() => {
      const trigger =
        returning &&
        scrollContainerRef.current?.querySelector<HTMLButtonElement>(`[data-settings-page="${activeTab}"]`);
      if (trigger && trigger.offsetHeight) trigger.focus({ preventScroll: true });
      else if (isCompact || tab !== getSettingsCategory(tab)) activeTabRef.current?.focus({ preventScroll: true });
    });
  };

  const onClose = useCallback(() => {
    // Escape removes the panel before React can deliver blur to draft fields.
    scrollContainerRef.current?.querySelector<HTMLElement>('input:focus, textarea:focus')?.blur();
    closeSettings();
  }, [closeSettings, scrollContainerRef]);

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        noPadding
        enterAnimationClassName=""
        ariaLabel={t('settingsTitle')}
        backdropClassName="bg-black/45 backdrop-blur-sm"
        contentClassName="group/settings flex h-dvh w-full max-w-6xl flex-col overflow-hidden bg-[var(--theme-bg-primary)] shadow-2xl md:flex-row lg:h-[min(88dvh,52rem)] lg:w-[94vw] lg:rounded-2xl [@media(max-height:480px)]:h-dvh [@media(max-height:480px)]:w-full [@media(max-height:480px)]:rounded-none"
        initialFocusRef={activeTabRef}
        returnFocusRef={settingsReturnFocusRef}
      >
        <SettingsSidebar
          tabs={tabs}
          activeTab={activeTab}
          setActiveTab={navigate}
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
          modifiedOnly={modifiedOnly}
          onModifiedChange={handleModifiedChange}
          searchExpanded={searchResults.length > 0}
          searchResultsId={searchResultsId}
          searchActiveOptionId={activeSearchOptionId}
        />

        <main
          data-settings-main-container="true"
          className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--theme-bg-primary)] relative overflow-hidden"
        >
          {(!isCompact || isSearching) && (
            <SettingsModalHeader
              isCompact={isCompact}
              activeTab={activeTab}
              activeTabLabelKey={activeTabLabelKey}
              onBack={activeTab !== displayedTab && activeTab !== 'api' ? () => navigate(displayedTab) : undefined}
              isSearching={isSearching}
              modifiedOnly={modifiedOnly}
              searchResultsCount={modifiedOnly ? modifiedResults.length : searchResults.length}
              onClose={onClose}
            />
          )}
          <div
            key={modifiedOnly ? 'modified-settings' : isSearching ? 'search-results' : 'settings-content'}
            ref={scrollContainerRef}
            onScroll={isSearching ? undefined : handleContentScroll}
            id={isSearching ? undefined : panelId}
            role={isSearching || isCompact ? undefined : 'tabpanel'}
            aria-labelledby={isSearching || isCompact ? undefined : `${panelId}-${displayedTab}`}
            className={`min-h-0 flex-1 ${(activeTab === 'general' || (displayedTab === 'gemini' && activeTab !== 'providers' && activeTab !== 'geminiModels')) && isCompact && !isSearching ? 'bg-[var(--theme-bg-secondary)]' : ''} ${activeTab === 'providers' && !isSearching ? 'flex flex-col overflow-hidden' : 'custom-scrollbar overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-6 md:px-7 md:py-5'}`}
          >
            {isSearching ? (
              <div className="max-w-3xl mx-auto w-full">
                {modifiedOnly ? (
                  <ModifiedSettingsList
                    results={modifiedResults}
                    query={searchQuery}
                    onSelect={handleSelectSearchResult}
                    onReset={updateSettings}
                    searchInputRef={searchInputRef}
                  />
                ) : (
                  <SettingsSearchResults
                    results={searchResults}
                    onSelect={handleSelectSearchResult}
                    selectedIndex={clampedSearchSelectedIndex}
                    query={searchQuery}
                  />
                )}
              </div>
            ) : (
              <SettingsContent
                onNavigate={navigate}
                activeTab={activeTab}
                initialShowProviderDetails={
                  pendingFocusId !== null && PROVIDER_DETAIL_SETTINGS_ITEM_IDS.has(pendingFocusId)
                }
                currentSettings={liveSettings}
                availableModels={availableModels}
                updateSetting={updateSetting}
                updateSettings={updateSettings}
                handleModelChange={handleModelChange}
                setAvailableModels={setAvailableModels}
                onClearHistory={handleRequestClearHistory}
                onClearCache={handleRequestClearCache}
                onOpenLogViewer={(state) => {
                  onOpenLogViewer(state);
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
                onImportScenarios={settingsTransferActions.onImportScenarios}
                onExportScenarios={settingsTransferActions.onExportScenarios}
                onCloseModal={onClose}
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
