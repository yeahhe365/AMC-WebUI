import React, { type MutableRefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { ArrowLeft, Cloud, KeyRound, LayoutPanelLeft, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { SETTINGS_TABS, type SettingsTab, type SettingsTabDescriptor } from '@/stores/settingsUiStore';
import { IconAbout, IconData, IconKeyboard, IconMcp } from '@/components/icons';
import { Select } from '@/components/shared/Select';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_NAV_ACTIVE_CLASS, SETTINGS_NAV_IDLE_CLASS } from '@/constants/designTokens';
import { SettingsSearchBar } from './SettingsSearchBar';

const SETTINGS_TAB_ICONS: Record<SettingsTab, React.ElementType> = {
  gemini: Sparkles,
  providers: Cloud,
  models: SlidersHorizontal,
  interface: LayoutPanelLeft,
  api: KeyRound,
  mcp: IconMcp,
  data: IconData,
  shortcuts: IconKeyboard,
  about: IconAbout,
};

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
  searchExpanded,
  searchResultsId,
  searchActiveOptionId,
}) => {
  const { t } = useI18n();
  const tabsById = new Map(tabs.map((tab) => [tab.id, tab]));
  const visibleTabs = SETTINGS_TABS.map((id) => tabsById.get(id)).filter((tab): tab is SettingsTabDescriptor => !!tab);
  const selectedTab = activeTab === 'api' ? 'gemini' : activeTab;
  const isSearching = searchQuery.trim().length > 0;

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
    setActiveTab(visibleTabs[nextIndex].id);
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

  const renderTabButton = (tab: SettingsTabDescriptor) => {
    const Icon = SETTINGS_TAB_ICONS[tab.id];
    const isActive = !isSearching && selectedTab === tab.id;

    return (
      <button
        key={tab.id}
        type="button"
        id={panelId ? `${panelId}-${tab.id}` : undefined}
        ref={selectedTab === tab.id ? activeTabRef : undefined}
        tabIndex={selectedTab === tab.id ? 0 : -1}
        onClick={() => setActiveTab(tab.id)}
        className={`flex min-h-9 w-full shrink-0 select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] ${
          isActive ? SETTINGS_NAV_ACTIVE_CLASS : SETTINGS_NAV_IDLE_CLASS
        }`}
        role="tab"
        aria-selected={isActive}
        aria-controls={isSearching ? undefined : panelId}
      >
        <Icon size={17} strokeWidth={isActive ? 2.1 : 1.75} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{t(tab.labelKey)}</span>
      </button>
    );
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-[var(--theme-border-secondary)]/65 bg-[var(--theme-bg-secondary)] md:w-44 md:border-r md:border-b-0 lg:w-52 xl:w-56">
      {isCompact ? (
        <div className="flex min-h-14 items-center gap-1 px-3 py-1.5">
          {isCompactSearchOpen ? (
            <>
              <button
                type="button"
                onClick={onCloseSearch}
                className={COMPACT_ICON_BUTTON_CLASS}
                aria-label={t('settingsSearchClose')}
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1">{searchBar}</div>
            </>
          ) : (
            <>
              <Select
                label={t('settingsTitle')}
                hideLabel
                size="compact"
                className="flex-1 min-w-0"
                wrapperClassName="min-w-0"
                triggerClassName="min-h-11 [&:focus:not(:focus-visible)]:ring-0"
                value={selectedTab}
                onChange={(event) => setActiveTab(event.target.value as SettingsTab)}
                triggerRef={activeTabRef}
              >
                {visibleTabs.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {t(tab.labelKey)}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                ref={searchButtonRef}
                onClick={onOpenSearch}
                className={COMPACT_ICON_BUTTON_CLASS}
                aria-label={t('settingsSearchAria')}
                title={t('settingsSearchAria')}
              >
                <Search size={18} aria-hidden="true" />
              </button>
            </>
          )}
          <button type="button" onClick={onClose} className={COMPACT_ICON_BUTTON_CLASS} aria-label={t('close')}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <div className="flex h-16 shrink-0 items-center px-3">{searchBar}</div>
          <nav
            className="custom-scrollbar flex flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto px-3 pb-3 pt-1"
            role="tablist"
            aria-label={t('settingsTitle')}
            aria-orientation="vertical"
            onKeyDown={handleTabKeyDown}
          >
            {visibleTabs.map(renderTabButton)}
          </nav>
        </>
      )}
    </aside>
  );
};
