import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useSettingsUiStore, type SettingsTab } from '@/stores/settingsUiStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import {
  PROVIDER_DETAIL_SETTINGS_ITEM_IDS,
  SETTINGS_SEARCH_RESULTS_ID,
  settingsSearchOptionId,
} from '@/constants/settingsSearchCatalog';
import {
  filterSettingsCatalog,
  getAvailableSettingsSearchCatalog,
  searchSettingsCatalog,
  type SettingsSearchResult,
} from '@/utils/settingsSearch';
import { getModifiedSettings } from '@/utils/modifiedSettings';
import type { AppSettings, ModelOption } from '@/types';
import { isEditableElement } from '@/utils/chat-input/focus';
import { ANCHOR_SCROLL_LOCK_MS } from '@/hooks/settings/useSettingsLogic';
import { getFocusableElements } from '@/hooks/ui/useFocusTrap';
import { DESKTOP_BREAKPOINT_PX } from '@/constants/layout';

const ADVANCED_SETTINGS_ITEM_IDS = new Set([
  'models-advanced',
  'models-top-p',
  'models-top-k',
  'models-max-output-tokens',
  'models-stop-sequences',
  'models-presence-penalty',
  'models-frequency-penalty',
  'models-seed',
  'models-media-resolution',
  'models-raw-mode',
  'models-hide-thinking',
  'models-always-keep-thinking',
]);

const SETTINGS_FOCUS_HIGHLIGHT_CLASSES = [
  'ring-2',
  'ring-[var(--theme-border-focus)]',
  'ring-offset-2',
  'ring-offset-[var(--theme-bg-primary)]',
  'rounded-xl',
] as const;

const getSearchFocusTarget = (target: HTMLElement, focusField: boolean) => {
  const fallback = target instanceof HTMLDetailsElement ? (target.querySelector('summary') ?? target) : target;
  if (!focusField) return fallback;
  const fields = getFocusableElements(target).filter(
    (control) =>
      control.closest('[data-settings-item]') === target &&
      control.matches(
        'input:not([type="search"], [type="file"]), textarea, select, [role="slider"], [role="switch"], [role="combobox"]',
      ),
  );
  return fields.length === 1 ? fields[0] : fallback;
};

interface UseSettingsModalSearchProps {
  isOpen: boolean;
  isCompact: boolean;
  activeTab: SettingsTab;
  settings: AppSettings;
  availableModels: ModelOption[];
  setActiveTab: (tab: SettingsTab) => void;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  beginAnchorScroll: () => void;
  saveActiveScrollPosition: () => void;
  t: (key: string) => string;
}

export const useSettingsModalSearch = ({
  isOpen,
  isCompact,
  activeTab,
  settings,
  availableModels,
  setActiveTab,
  scrollContainerRef,
  beginAnchorScroll,
  saveActiveScrollPosition,
  t,
}: UseSettingsModalSearchProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modifiedOnly, setModifiedOnly] = useState(false);
  const customModels = useModelPreferencesStore((state) => state.customModels);
  const [pendingFocusId, setPendingFocusId] = useState(() => useSettingsUiStore.getState().requestedFocusId);
  useEffect(() => {
    if (useSettingsUiStore.getState().requestedFocusId) useSettingsUiStore.setState({ requestedFocusId: null });
  }, []);
  const [searchSelectedIndex, setSearchSelectedIndex] = useState(0);
  const [compactSearchRequested, setCompactSearchRequested] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const layoutFocusRef = useRef<HTMLElement | null>(null);
  const searchOrigin = useRef<{ tab: SettingsTab; scrollTop: number; expanded: string[] } | null>(null);
  const focusFieldOnJump = useRef(false);

  const isSearching = modifiedOnly || searchQuery.trim().length > 0;
  const isCompactSearchOpen = isCompact && activeTab !== 'general' && (compactSearchRequested || isSearching);
  const modifications = useMemo(
    () => (modifiedOnly ? getModifiedSettings(settings, customModels, availableModels, t) : []),
    [modifiedOnly, settings, customModels, availableModels, t],
  );
  const modifiedResults = useMemo(
    () => filterSettingsCatalog(searchQuery, t, modifications),
    [searchQuery, t, modifications],
  );
  const searchResults = useMemo(
    () =>
      isSearching && !modifiedOnly
        ? searchSettingsCatalog(searchQuery, t, getAvailableSettingsSearchCatalog(settings))
        : [],
    [isSearching, modifiedOnly, searchQuery, settings, t],
  );
  const clampedSearchSelectedIndex = Math.min(searchSelectedIndex, Math.max(searchResults.length - 1, 0));
  const activeSearchOptionId = searchResults.length > 0 ? settingsSearchOptionId(clampedSearchSelectedIndex) : null;

  useEffect(() => {
    setSearchSelectedIndex(0);
  }, [searchQuery, modifiedOnly]);

  useLayoutEffect(() => {
    if (modifiedOnly && scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
  }, [modifiedOnly, searchQuery, scrollContainerRef]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setModifiedOnly(false);
    setCompactSearchRequested(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearSearch();
      setPendingFocusId(null);
    }
  }, [clearSearch, isOpen]);

  const handleTabChange = useCallback(
    (tab: SettingsTab) => {
      setPendingFocusId(null);
      clearSearch();
      setActiveTab(tab);
    },
    [clearSearch, setActiveTab],
  );

  // Search replaces the settings panel, including the native open state of its disclosures.
  const rememberSearchOrigin = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container || isSearching || activeTab === 'providers') return;
    const expanded = container.querySelectorAll('details[open][data-settings-item]');
    searchOrigin.current = {
      tab: activeTab,
      scrollTop: container.scrollTop,
      expanded: Array.from(expanded, (item) => item.getAttribute('data-settings-item')!),
    };
  }, [activeTab, isSearching, scrollContainerRef]);

  const handleSearchChange = useCallback(
    (query: string) => {
      if (query.trim()) rememberSearchOrigin();
      setPendingFocusId(null);
      setSearchQuery(query);
    },
    [rememberSearchOrigin],
  );

  const handleModifiedChange = useCallback(
    (enabled: boolean) => {
      if (enabled) rememberSearchOrigin();
      setPendingFocusId(null);
      setModifiedOnly(enabled);
      setCompactSearchRequested(isCompact);
    },
    [isCompact, rememberSearchOrigin],
  );

  const handleOpenSearch = useCallback(() => {
    if (isCompact && !searchInputRef.current) {
      setCompactSearchRequested(true);
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
      return;
    }
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }, [isCompact]);

  const handleCloseSearch = useCallback(() => {
    clearSearch();
    if (isCompact) {
      window.requestAnimationFrame(() => (searchButtonRef.current ?? searchInputRef.current)?.focus());
    } else {
      searchInputRef.current?.focus();
    }
  }, [clearSearch, isCompact]);

  // The resize event precedes the media query change that replaces the navigation controls.
  useLayoutEffect(() => {
    const dialog = scrollContainerRef.current?.closest('[role="dialog"]');
    const win = dialog?.ownerDocument.defaultView;
    if (!isOpen || !dialog || !win) return;

    const previous = layoutFocusRef.current;
    layoutFocusRef.current = null;
    const { activeElement, body } = dialog.ownerDocument;
    if (previous && (activeElement === body || activeElement === previous)) {
      const { settingsControl, settingsPage } = previous.dataset;
      const input = searchInputRef.current;
      let next: HTMLElement | null = activeTabRef.current ?? input;
      if (settingsPage) {
        next = dialog.querySelector<HTMLButtonElement>(`[role="tab"][id$="-${settingsPage}"]`) ?? next;
      }
      if (previous.matches('[role="tab"]') && previous.getAttribute('aria-selected') === 'false') {
        const pages = dialog.querySelectorAll<HTMLButtonElement>('nav [data-settings-page]');
        next = Array.from(pages).find((page) => previous.id.endsWith(`-${page.dataset.settingsPage}`)) ?? next;
      }
      if (previous instanceof HTMLInputElement || settingsControl === 'search') next = input;
      if (settingsControl === 'clear' || settingsControl === 'close' || settingsControl === 'modified') {
        next = dialog.querySelector(`[data-settings-control="${settingsControl}"]`);
      }
      next?.focus({ preventScroll: true });
      if (previous instanceof HTMLInputElement && previous.type === 'search') {
        input?.setSelectionRange(previous.selectionStart, previous.selectionEnd, previous.selectionDirection ?? 'none');
      }
    }

    // The compact home links are hidden by CSS and can lose focus before resize fires.
    const rememberNavigation = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('nav [data-settings-page], [role="tab"]')) return;
      const compact = win.innerWidth < DESKTOP_BREAKPOINT_PX;
      if (compact !== isCompact) layoutFocusRef.current = target;
    };
    const rememberFocus = () => {
      const compact = win.innerWidth < DESKTOP_BREAKPOINT_PX;
      if (compact === isCompact) return;
      const active = dialog.ownerDocument.activeElement;
      const input = searchInputRef.current;
      setCompactSearchRequested(
        compact &&
          (active === input ||
            Boolean(input?.value) ||
            (active instanceof HTMLElement && active.dataset.settingsControl === 'modified')),
      );
      if (
        active instanceof HTMLElement &&
        dialog.contains(active) &&
        (active === activeTabRef.current ||
          active === input ||
          active.dataset.settingsControl ||
          active.matches('nav [data-settings-page], [role="tab"]'))
      ) {
        layoutFocusRef.current = active;
      }
    };
    dialog.addEventListener('focusout', rememberNavigation);
    win.addEventListener('resize', rememberFocus);
    return () => {
      dialog.removeEventListener('focusout', rememberNavigation);
      win.removeEventListener('resize', rememberFocus);
    };
  }, [isCompact, isOpen, scrollContainerRef]);

  useLayoutEffect(() => {
    if (isSearching) return;
    const origin = searchOrigin.current;
    searchOrigin.current = null;
    const container = scrollContainerRef.current;
    if (!isOpen || !container || pendingFocusId || origin?.tab !== activeTab) return;
    for (const id of origin.expanded) {
      const item = container.querySelector<HTMLDetailsElement>(`details[data-settings-item="${CSS.escape(id)}"]`);
      if (item) item.open = true;
    }
    container.scrollTop = origin.scrollTop;
  }, [activeTab, isOpen, isSearching, pendingFocusId, scrollContainerRef]);

  const handleSelectSearchResult = useCallback(
    (result: SettingsSearchResult, focusField = false) => {
      const targetId = result.targetId ?? result.id;
      focusFieldOnJump.current = focusField;
      if (ADVANCED_SETTINGS_ITEM_IDS.has(targetId)) {
        useSettingsUiStore.getState().setIsAdvancedModeEnabled(true);
      }
      if (PROVIDER_DETAIL_SETTINGS_ITEM_IDS.has(targetId)) {
        const connections = settings.thirdPartyApi?.connections ?? [];
        const providerUi = useProviderUiStore.getState();
        const connection = connections.find(({ id }) => id === providerUi.selectedConnectionId) ?? connections[0];
        if (connection) {
          providerUi.setListSearchQuery('');
          providerUi.setListFilterMode('all');
          providerUi.setSelectedConnectionId(connection.id);
        }
      }
      setPendingFocusId(targetId);
      clearSearch();
      setActiveTab(result.tab);
    },
    [clearSearch, setActiveTab, settings.thirdPartyApi?.connections],
  );

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      // Some IMEs report the final confirmation key after compositionend.
      if (event.isComposing || event.keyCode === 229) return;
      const searchControl = searchInputRef.current ?? searchButtonRef.current;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('[role="dialog"]') !== searchControl?.closest('[role="dialog"]')
      )
        return;

      if (document.activeElement === searchInputRef.current && modifiedResults.length > 0) {
        if (event.key === 'Enter') {
          event.preventDefault();
          handleSelectSearchResult(modifiedResults[0], true);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const links = scrollContainerRef.current?.querySelectorAll<HTMLButtonElement>('[data-modified-link]');
          links?.[event.key === 'ArrowDown' ? 0 : links.length - 1]?.focus();
        }
      }
      if (isSearching && document.activeElement === searchInputRef.current && searchResults.length > 0) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setSearchSelectedIndex((prev) => (prev + 1) % searchResults.length);
          return;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setSearchSelectedIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
          return;
        }
        if (event.key === 'Enter') {
          const selected = searchResults[clampedSearchSelectedIndex];
          if (selected) {
            event.preventDefault();
            handleSelectSearchResult(selected, true);
            return;
          }
        }
      }

      if (event.key !== '/' || (event.target instanceof HTMLElement && isEditableElement(event.target))) return;
      event.preventDefault();
      handleOpenSearch();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    clampedSearchSelectedIndex,
    handleOpenSearch,
    handleSelectSearchResult,
    isOpen,
    isSearching,
    modifiedResults,
    scrollContainerRef,
    searchResults,
  ]);

  useEffect(() => {
    if (!isOpen || (!isSearching && !isCompactSearchOpen)) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if (event.target instanceof HTMLElement) {
        const layer = event.target.closest('[role="dialog"], [role="alertdialog"], [data-toast-viewport]');
        if (layer && layer !== searchInputRef.current?.closest('[role="dialog"]')) return;
      }
      event.preventDefault();
      event.stopPropagation();
      handleCloseSearch();
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [handleCloseSearch, isCompactSearchOpen, isOpen, isSearching]);

  useEffect(() => {
    if (!pendingFocusId || isSearching || !isOpen) {
      return;
    }

    let highlightTimer: number | undefined;
    let scrollSaveTimer: number | undefined;
    let highlightedTarget: HTMLElement | null = null;
    let addedClasses: string[] = [];
    beginAnchorScroll();
    const frame = window.requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) {
        setPendingFocusId(null);
        return;
      }

      const target = container.querySelector(
        `[data-settings-item="${CSS.escape(pendingFocusId)}"]`,
      ) as HTMLElement | null;

      if (!target) {
        activeTabRef.current?.focus({ preventScroll: true });
        setPendingFocusId(null);
        return;
      }

      for (
        let disclosure = target.closest('details');
        disclosure;
        disclosure = disclosure.parentElement?.closest('details') ?? null
      ) {
        disclosure.open = true;
      }
      const focusTarget = getSearchFocusTarget(target, focusFieldOnJump.current);
      if (focusTarget.tabIndex < 0 && !focusTarget.hasAttribute('tabindex')) focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      highlightedTarget = target;
      addedClasses = SETTINGS_FOCUS_HIGHLIGHT_CLASSES.filter((className) => !target.classList.contains(className));
      target.classList.add(...addedClasses);
      scrollSaveTimer = window.setTimeout(saveActiveScrollPosition, ANCHOR_SCROLL_LOCK_MS);
      highlightTimer = window.setTimeout(() => setPendingFocusId(null), 1_600);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      highlightedTarget?.classList.remove(...addedClasses);
      if (highlightTimer !== undefined) {
        window.clearTimeout(highlightTimer);
      }
      if (scrollSaveTimer !== undefined) {
        window.clearTimeout(scrollSaveTimer);
      }
    };
  }, [pendingFocusId, isSearching, isOpen, activeTab, scrollContainerRef, beginAnchorScroll, saveActiveScrollPosition]);

  return {
    searchQuery,
    modifiedOnly,
    handleModifiedChange,
    modifiedResults,
    setSearchQuery: handleSearchChange,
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
    searchResultsId: SETTINGS_SEARCH_RESULTS_ID,
  };
};
