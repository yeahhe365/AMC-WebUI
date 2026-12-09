import React, { type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Search, X, Library, Plus, Sparkles } from 'lucide-react';
import { IconNewGroup } from '@/components/icons';
import { HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX } from '@/constants/layout';
import { buildNewTabHref } from '@/utils/chat/lastActiveSession';
import { SIDEBAR_NAV_ACTION_CLASS, SIDEBAR_TOOL_BUTTON_CLASS } from './sidebarStyles';
import { SidebarDisplayModeToggle } from './SidebarDisplayModeToggle';
import type { HistoryDisplayMode } from './useHistorySidebarLogic';
import { useUIStore } from '@/stores/uiStore';
import { useMultimodalSearchStore } from '@/stores/multimodalSearchStore';
import { isMacPlatform } from '@/utils/platform/platform';

interface SidebarActionsProps {
  onNewChat: () => void;
  onCloseSidebar?: () => void;
  onAddNewGroup: () => void;
  isSearching: boolean;
  searchQuery: string;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  setIsSearching: (isSearching: boolean) => void;
  setSearchQuery: (query: string) => void;
  newChatShortcut?: string;
  searchChatsShortcut?: string;
  /** 活跃会话 id，用于构造携带 ?from 的新标签页链接（Cmd/Ctrl+点击时继承来源会话）。 */
  activeSessionId?: string | null;
  searchOnExpand?: boolean;
  displayMode?: HistoryDisplayMode;
  onDisplayModeChange?: (mode: HistoryDisplayMode) => void;
}

const COMPACT_SHORTCUT_ORDER: Record<string, number> = {
  Ctrl: 0,
  Alt: 1,
  Opt: 1,
  Shift: 2,
  Cmd: 3,
  '⌘': 3,
  mod: 3,
  Win: 3,
};

const getCompactShortcutParts = (shortcut: string): string[] => {
  const isMac = isMacPlatform();
  const parts = shortcut
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
  const modifiers = parts
    .filter((part) => COMPACT_SHORTCUT_ORDER[part] !== undefined)
    .sort((modifierA, modifierB) => COMPACT_SHORTCUT_ORDER[modifierA] - COMPACT_SHORTCUT_ORDER[modifierB]);
  const keys = parts.filter((part) => COMPACT_SHORTCUT_ORDER[part] === undefined);

  return [...modifiers, ...keys].map((part) => {
    if (part === 'Shift') return '⇧';
    if (part === 'Alt' || part === 'Opt') return isMac ? '⌥' : 'Alt';
    if (part === 'Cmd' || part === '⌘' || part === 'mod') return isMac ? '⌘' : 'Ctrl';
    if (part === 'Ctrl') return 'Ctrl';
    if (part === 'Win') return 'Win';
    return part;
  });
};

const ShortcutHint = ({ shortcut }: { shortcut?: string }) => {
  if (!shortcut) return null;

  return (
    <kbd
      aria-hidden="true"
      data-testid="sidebar-action-shortcut"
      className="ms-auto min-w-0 max-w-[40%] truncate font-sans text-[10px] text-[var(--theme-text-tertiary)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:hidden"
    >
      {getCompactShortcutParts(shortcut).join(' ')}
    </kbd>
  );
};

export const SidebarActions: React.FC<SidebarActionsProps> = ({
  onNewChat,
  onCloseSidebar,
  onAddNewGroup,
  isSearching,
  searchQuery,
  searchInputRef,
  setIsSearching,
  setSearchQuery,
  newChatShortcut,
  searchChatsShortcut,
  activeSessionId,
  searchOnExpand,
  displayMode = 'group',
  onDisplayModeChange,
}) => {
  const { t } = useI18n();
  const activeView = useUIStore((state) => state.activeView);
  const setActiveView = useUIStore((state) => state.setActiveView);
  const openMultimodalSearch = useMultimodalSearchStore((state) => state.openModal);
  const searchButtonRef = React.useRef<HTMLButtonElement>(null);
  const restoreSearchFocus = React.useRef(false);
  const searchLabel = t('historySearchAria');
  const searchTitle = searchChatsShortcut ? `${searchLabel} (${searchChatsShortcut})` : searchLabel;

  React.useLayoutEffect(() => {
    if (!isSearching && restoreSearchFocus.current) {
      restoreSearchFocus.current = false;
      searchButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isSearching]);

  const closeSearch = () => {
    restoreSearchFocus.current = true;
    setIsSearching(false);
    setSearchQuery('');
  };

  const handleNewChatClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      setActiveView('chat');
      onNewChat();
      if (window.innerWidth < HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX) {
        onCloseSidebar?.();
      }
    }
  };

  const handleLibraryClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      setActiveView('library');
      if (window.innerWidth < HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX) {
        onCloseSidebar?.();
      }
    }
  };

  return (
    <div className="shrink-0 px-3">
      <nav className="grid gap-1 pb-2.5" aria-label={t('historyTitle')} data-testid="sidebar-actions-stack">
        <a
          href={buildNewTabHref(activeSessionId ?? null)}
          onClick={handleNewChatClick}
          className={`${SIDEBAR_NAV_ACTION_CLASS} group font-medium text-[var(--theme-text-primary)]`}
          aria-label={t('headerNewChatAria')}
        >
          <Plus size={16} className="shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="min-w-0 truncate">{t('newChat')}</span>
          <ShortcutHint shortcut={newChatShortcut} />
        </a>
        <a
          href="/library"
          onClick={handleLibraryClick}
          className={`${SIDEBAR_NAV_ACTION_CLASS} text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] aria-[current=page]:bg-[var(--theme-bg-tertiary)] aria-[current=page]:text-[var(--theme-text-primary)]`}
          aria-current={activeView === 'library' ? 'page' : undefined}
        >
          <Library size={16} className="shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="min-w-0 truncate">{t('libraryTitle')}</span>
        </a>
      </nav>
      <div className="flex min-h-9 items-center [@media(hover:none)]:min-h-11">
        {isSearching ? (
          <div className="flex min-h-8 w-full items-center gap-1 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] pr-0.5 pl-2.5 text-sm transition-colors focus-within:border-[var(--theme-border-focus)] [@media(hover:none)]:min-h-11">
            <Search
              size={16}
              className="mr-1 shrink-0 text-[var(--theme-text-secondary)]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              aria-label={searchLabel}
              placeholder={t('historySearchPlaceholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent py-1 text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)]"
              autoFocus={!searchOnExpand}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  closeSearch();
                }
              }}
            />
            <button
              type="button"
              onClick={() => openMultimodalSearch(searchQuery)}
              className={SIDEBAR_TOOL_BUTTON_CLASS}
              title={t('multimodalSearchButtonTooltip')}
              aria-label={t('multimodalSearchTitle')}
            >
              <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={closeSearch}
              className={SIDEBAR_TOOL_BUTTON_CLASS}
              aria-label={t('historySearchClearAria')}
              title={t('historySearchClearAria')}
            >
              <X size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <h2 className="min-w-0 flex-1 truncate pl-2.5 text-xs font-semibold text-[var(--theme-text-secondary)]">
              {t('historyTitle')}
            </h2>
            <button
              type="button"
              ref={searchButtonRef}
              onClick={() => setIsSearching(true)}
              className={SIDEBAR_TOOL_BUTTON_CLASS}
              aria-label={searchLabel}
              title={searchTitle}
            >
              <Search size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
            {onDisplayModeChange && (
              <SidebarDisplayModeToggle displayMode={displayMode} onDisplayModeChange={onDisplayModeChange} />
            )}
            <button
              type="button"
              onClick={() => {
                onAddNewGroup();
                if (displayMode === 'time') onDisplayModeChange?.('group');
              }}
              className={SIDEBAR_TOOL_BUTTON_CLASS}
              aria-label={t('newGroupAria')}
              title={t('newGroupAria')}
            >
              <IconNewGroup size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
