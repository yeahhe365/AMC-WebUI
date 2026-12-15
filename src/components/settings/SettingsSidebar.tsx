import React, { type MutableRefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { ArrowLeft, ListFilter, Search, X } from 'lucide-react';
import {
  getSettingsCategory,
  SETTINGS_TAB_LABEL_KEYS,
  type SettingsTab,
  type SettingsTabDescriptor,
} from '@/constants/settingsTabs';
import { SETTINGS_CATEGORY_ICONS } from './settingsCategoryIcons';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_NAV_ACTIVE_CLASS, SETTINGS_NAV_IDLE_CLASS } from '@/constants/designTokens';
import { SettingsSearchBar } from './SettingsSearchBar';
import { SettingsSaveStatus } from './modal/SettingsSaveStatus';

const COMPACT_ICON_BUTTON_CLASS = `${MODAL_CLOSE_BUTTON_CLASS} inline-flex size-11 shrink-0 items-center justify-center`;

interface SettingsSidebarProps {
  tabs: SettingsTabDescriptor[];
  activeTab: SettingsTab;
  setActiveTab: (tab: SettingsTab) => void;
  onClose: () => void;
  activeTabRef?: React.Ref<HTMLButtonElement>;
  panelId?: string;
  searchInputRef?: MutableRefObject<HTMLInputElement | null>;
  searchButtonRef?: React.Ref<HTMLButtonElement>;
  isCompact: boolean;
  isCompactSearchOpen: boolean;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  modifiedOnly: boolean;
  onModifiedChange: (enabled: boolean) => void;
  /** Combobox wiring passed through to the search input. */
  searchExpanded?: boolean;
  searchResultsId?: string;
  searchActiveOptionId?: string | null;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  tabs,
  activeTab,
  setActiveTab,
  onClose,
  activeTabRef,
  panelId,
  searchInputRef,
  searchButtonRef,
  isCompact,
  isCompactSearchOpen,
  onOpenSearch,
  onCloseSearch,
  searchQuery,
  onSearchChange,
  modifiedOnly,
  onModifiedChange,
  searchExpanded,
  searchResultsId,
  searchActiveOptionId,
}) => {
  const { t } = useI18n();
  const selectedTab = getSettingsCategory(activeTab);
  const isHome = activeTab === 'general';
  const showSearch = isCompactSearchOpen && !isHome;
  const parent = selectedTab === activeTab || activeTab === 'api' ? 'general' : selectedTab;
  const isSearching = modifiedOnly || searchQuery.trim().length > 0;

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const focusedIndex = buttons.findIndex((button) => button === event.target);
    if (focusedIndex < 0) return;

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = (focusedIndex + 1) % buttons.length;
        break;
      case 'ArrowUp':
        nextIndex = (focusedIndex + buttons.length - 1) % buttons.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = buttons.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setActiveTab(tabs[nextIndex].id);
    buttons[nextIndex].focus();
  };
  const searchBar = (
    <SettingsSearchBar
      value={searchQuery}
      onChange={onSearchChange}
      inputRef={searchInputRef}
      compact
      ariaExpanded={searchExpanded}
      ariaControlsId={searchResultsId}
      ariaActiveDescendantId={searchActiveOptionId}
    />
  );

  const modifiedFilter = (
    <label
      title={t('settingsModifiedOnly')}
      className={`relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-[var(--theme-border-focus)] md:gap-2 md:px-3 ${showSearch ? 'min-w-11 justify-center' : 'min-w-0'} ${modifiedOnly ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS}`}
    >
      <input
        type="checkbox"
        className="sr-only"
        data-settings-control="modified"
        checked={modifiedOnly}
        aria-label={t('settingsModifiedOnly')}
        onChange={(event) => onModifiedChange(event.target.checked)}
      />
      <ListFilter size={17} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className={showSearch ? 'hidden min-[390px]:inline' : 'wrap-anywhere'}>{t('settingsModifiedFilter')}</span>
    </label>
  );

  const renderTabButton = (tab: SettingsTabDescriptor) => {
    const Icon = SETTINGS_CATEGORY_ICONS[tab.id];
    const isActive = !isSearching && selectedTab === tab.id;

    return (
      <button
        key={tab.id}
        type="button"
        id={panelId ? `${panelId}-${tab.id}` : undefined}
        ref={selectedTab === tab.id ? activeTabRef : undefined}
        tabIndex={selectedTab === tab.id ? 0 : -1}
        onClick={() => setActiveTab(tab.id)}
        className={`flex min-h-10 w-full shrink-0 select-none items-center gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] [@media(pointer:coarse)]:min-h-11 ${tab.id === 'about' ? 'mt-auto' : ''} ${
          isActive ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS
        }`}
        role="tab"
        aria-selected={isActive}
        aria-controls={isSearching ? undefined : panelId}
      >
        <Icon size={18} strokeWidth={isActive ? 2 : 1.65} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 wrap-anywhere">{t(tab.labelKey)}</span>
      </button>
    );
  };

  if (isCompact) {
    return (
      <aside className={`shrink-0 ${isHome ? 'bg-[var(--theme-bg-secondary)]' : 'bg-[var(--theme-bg-primary)]'}`}>
        <div className="flex min-h-14 flex-wrap items-center gap-1 px-2 py-1.5">
          {showSearch ? (
            <>
              <button
                type="button"
                data-settings-control="search"
                onClick={onCloseSearch}
                className={COMPACT_ICON_BUTTON_CLASS}
                aria-label={t('settingsSearchClose')}
              >
                <ArrowLeft size={20} aria-hidden />
              </button>
              <div className="min-w-0 flex-1">{searchBar}</div>
              {modifiedFilter}
            </>
          ) : (
            <>
              {!isHome && (
                <button
                  type="button"
                  ref={activeTabRef}
                  data-settings-control="back"
                  onClick={() => setActiveTab(parent)}
                  className={COMPACT_ICON_BUTTON_CLASS}
                  aria-label={t('back')}
                >
                  <ArrowLeft size={20} aria-hidden />
                </button>
              )}
              <h2
                className={`min-w-0 flex-1 font-semibold text-[var(--theme-text-primary)] wrap-anywhere ${isHome ? 'pl-3 text-xl' : 'text-lg'}`}
              >
                {t(isHome ? 'settingsTitle' : SETTINGS_TAB_LABEL_KEYS[activeTab])}
              </h2>
              <SettingsSaveStatus compact />
              {!isHome && (
                <button
                  type="button"
                  ref={searchButtonRef}
                  data-settings-control="search"
                  onClick={onOpenSearch}
                  className={COMPACT_ICON_BUTTON_CLASS}
                  aria-label={t('settingsSearchAria')}
                >
                  <Search size={18} aria-hidden />
                </button>
              )}
            </>
          )}
          <button
            type="button"
            ref={isHome ? activeTabRef : undefined}
            data-settings-control="close"
            onClick={onClose}
            className={COMPACT_ICON_BUTTON_CLASS}
            aria-label={t('close')}
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        {isHome && (
          <div className="flex items-center gap-2 pl-4 pr-2 pb-1">
            <div className="min-w-0 flex-1">{searchBar}</div>
            <div className="max-w-[44%]">{modifiedFilter}</div>
          </div>
        )}
      </aside>
    );
  }
  return (
    <aside className="flex w-48 shrink-0 flex-col bg-[var(--theme-bg-secondary)] lg:w-56 xl:w-60">
      <h2 className="flex h-16 shrink-0 items-center px-6 text-lg font-semibold text-[var(--theme-text-primary)] [@media(max-height:480px)]:hidden">
        {t('settingsTitle')}
      </h2>
      <div className="shrink-0 space-y-1 px-3 pb-2 [@media(max-height:480px)]:pt-3">
        {searchBar}
        {modifiedFilter}
      </div>
      <nav
        className="custom-scrollbar flex flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto px-3 pb-3 pt-1"
        role="tablist"
        aria-label={t('settingsTitle')}
        aria-orientation="vertical"
        onKeyDown={handleTabKeyDown}
      >
        {tabs.map(renderTabButton)}
      </nav>
    </aside>
  );
};
