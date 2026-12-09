import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useSettingsUiStore, type SettingsTab } from '@/stores/settingsUiStore';
import { useProviderUiStore } from '@/stores/providerUiStore';
import {
  PROVIDER_DETAIL_SETTINGS_ITEM_IDS,
  SETTINGS_SEARCH_RESULTS_ID,
  settingsSearchOptionId,
} from '@/constants/settingsSearchCatalog';
import {
  getAvailableSettingsSearchCatalog,
  searchSettingsCatalog,
  type SettingsSearchResult,
} from '@/utils/settingsSearch';
import type { AppSettings } from '@/types';
import { isEditableElement } from '@/utils/chat-input/focus';
import { ANCHOR_SCROLL_LOCK_MS } from '@/hooks/settings/useSettingsLogic';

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

interface UseSettingsModalSearchProps {
  isOpen: boolean;
  isCompact: boolean;
  activeTab: SettingsTab;
  settings: AppSettings;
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
  setActiveTab,
  scrollContainerRef,
  beginAnchorScroll,
  saveActiveScrollPosition,
  t,
}: UseSettingsModalSearchProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [searchSelectedIndex, setSearchSelectedIndex] = useState(0);
  const [compactSearchRequested, setCompactSearchRequested] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const wasSearchingRef = useRef(false);

  const isSearching = searchQuery.trim().length > 0;
  const isCompactSearchOpen = isCompact && (compactSearchRequested || isSearching);
  const searchResults = useMemo(
    () => (isSearching ? searchSettingsCatalog(searchQuery, t, getAvailableSettingsSearchCatalog(settings)) : []),
    [isSearching, searchQuery, settings, t],
  );
  const clampedSearchSelectedIndex = Math.min(searchSelectedIndex, Math.max(searchResults.length - 1, 0));
  const activeSearchOptionId = searchResults.length > 0 ? settingsSearchOptionId(clampedSearchSelectedIndex) : null;

  useEffect(() => {
    setSearchSelectedIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setPendingFocusId(null);
      setCompactSearchRequested(false);
    }
  }, [isOpen]);

  const handleTabChange = useCallback(
    (tab: SettingsTab) => {
      setPendingFocusId(null);
      setSearchQuery('');
      setCompactSearchRequested(false);
      setActiveTab(tab);
    },
    [setActiveTab],
  );

  const handleSearchChange = useCallback((query: string) => {
    setPendingFocusId(null);
    setSearchQuery(query);
  }, []);

  const handleOpenSearch = useCallback(() => {
    if (isCompact && !searchInputRef.current) {
      setCompactSearchRequested(true);
      return;
    }
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }, [isCompact]);

  const handleCloseSearch = useCallback(() => {
    setSearchQuery('');
    setCompactSearchRequested(false);
    if (isCompact) {
      window.requestAnimationFrame(() => searchButtonRef.current?.focus());
    } else {
      searchInputRef.current?.focus();
    }
  }, [isCompact]);

  useEffect(() => {
    if (isCompactSearchOpen) searchInputRef.current?.focus();
  }, [isCompactSearchOpen]);

  useLayoutEffect(() => {
    const wasSearching = wasSearchingRef.current;
    wasSearchingRef.current = isSearching;
    const container = scrollContainerRef.current;
    if (wasSearching && !isSearching && !pendingFocusId && isOpen && container && activeTab !== 'providers') {
      container.scrollTop = useSettingsUiStore.getState().scrollPositions[activeTab] ?? 0;
    }
  }, [activeTab, isOpen, isSearching, pendingFocusId, scrollContainerRef]);

  const handleSelectSearchResult = useCallback(
    (result: SettingsSearchResult) => {
      const targetId = result.targetId ?? result.id;
      if (ADVANCED_SETTINGS_ITEM_IDS.has(result.id)) {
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
      setSearchQuery('');
      setCompactSearchRequested(false);
      setActiveTab(result.tab);
    },
    [setActiveTab, settings.thirdPartyApi?.connections],
  );

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.isComposing) return;
      const searchControl = searchInputRef.current ?? searchButtonRef.current;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('[role="dialog"]') !== searchControl?.closest('[role="dialog"]')
      )
        return;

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
            handleSelectSearchResult(selected);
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
  }, [clampedSearchSelectedIndex, handleOpenSearch, handleSelectSearchResult, isOpen, isSearching, searchResults]);

  useEffect(() => {
    if (!isOpen || (!isSearching && !isCompactSearchOpen)) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if (event.target instanceof HTMLElement) {
        const dialog = event.target.closest('[role="dialog"]');
        if (dialog && dialog !== searchInputRef.current?.closest('[role="dialog"]')) return;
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
      const focusTarget = target instanceof HTMLDetailsElement ? (target.querySelector('summary') ?? target) : target;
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
