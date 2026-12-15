import React, { type ReactNode, type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { Search, X, Library, Plus } from 'lucide-react';
import { HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX } from '@/constants/layout';
import { buildNewTabHref } from '@/utils/chat/lastActiveSession';
import { SIDEBAR_NAV_ACTION_CLASS, SIDEBAR_TOOL_BUTTON_CLASS } from './sidebarStyles';
import { SidebarHistoryOptions } from './SidebarHistoryOptions';
import type { HistoryDisplayMode } from './useHistorySidebarLogic';
import { useUIStore } from '@/stores/uiStore';
import { isMacPlatform } from '@/utils/platform/platform';
import { useWindowContext } from '@/contexts/WindowContext';

interface SidebarActionsProps {
  onNewChat: () => void;
  onCloseSidebar?: () => void;
  onAddNewGroup: () => void;
  isSearching: boolean;
  searchQuery: string;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  searchButtonRef?: RefObject<HTMLButtonElement | null>;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  onSearchQueryChange: (query: string) => void;
  newChatShortcut?: string;
  searchChatsShortcut?: string;
  /** 活跃会话 id，用于构造携带 ?from 的新标签页链接（Cmd/Ctrl+点击时继承来源会话）。 */
  activeSessionId?: string | null;
  displayMode?: HistoryDisplayMode;
  onDisplayModeChange?: (mode: HistoryDisplayMode) => void;
  children?: ReactNode;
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
      className="ms-auto min-w-0 max-w-[40%] truncate font-sans text-nano text-[var(--theme-text-tertiary)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:hidden [@media(max-height:480px)]:hidden"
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
  searchButtonRef,
  onOpenSearch,
  onCloseSearch,
  onSearchQueryChange,
  newChatShortcut,
  searchChatsShortcut,
  activeSessionId,
  displayMode = 'group',
  onDisplayModeChange,
  children,
}) => {
  const { t } = useI18n();
  const { window: targetWindow } = useWindowContext();
  const activeView = useUIStore((state) => state.activeView);
  const setActiveView = useUIStore((state) => state.setActiveView);
  const historyHeadingId = React.useId();
  const searchLabel = t('historySearchAria');
  const searchTitle = searchChatsShortcut ? `${searchLabel} (${searchChatsShortcut})` : searchLabel;
  const closeSearchLabel = t('historySearchClose');

  const handleNewChatClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      setActiveView('chat');
      onNewChat();
      if (targetWindow.innerWidth < HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX) {
        onCloseSidebar?.();
      }
    }
  };

  const handleLibraryClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      setActiveView('library');
      if (targetWindow.innerWidth < HISTORY_SIDEBAR_DOCKED_BREAKPOINT_PX) {
        onCloseSidebar?.();
      }
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-3">
        <nav
          className="grid gap-1 pb-2.5 [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:pb-0"
          aria-label={t('sidebarPrimaryNavigation')}
          data-testid="sidebar-actions-stack"
        >
          <a
            href={buildNewTabHref(activeSessionId ?? null)}
            onClick={handleNewChatClick}
            className={`${SIDEBAR_NAV_ACTION_CLASS} group font-medium text-[var(--theme-text-primary)]`}
            aria-label={t('headerNewChatAria')}
          >
            <Plus size={16} className="shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="min-w-0 line-clamp-2 wrap-anywhere">{t('newChat')}</span>
            <ShortcutHint shortcut={newChatShortcut} />
          </a>
          <a
            href="/library"
            onClick={handleLibraryClick}
            className={`${SIDEBAR_NAV_ACTION_CLASS} text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] aria-[current=page]:bg-[var(--theme-bg-tertiary)] aria-[current=page]:text-[var(--theme-text-primary)]`}
            aria-current={activeView === 'library' ? 'page' : undefined}
          >
            <Library size={16} className="shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="min-w-0 line-clamp-2 wrap-anywhere">{t('libraryTitle')}</span>
          </a>
        </nav>
      </div>

      <section aria-labelledby={historyHeadingId} className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-9 shrink-0 items-center gap-1 px-3 [@media(hover:none)]:h-11">
          <h2
            id={historyHeadingId}
            className={
              isSearching
                ? 'sr-only'
                : 'min-w-0 flex-1 truncate pl-2.5 text-xs font-semibold tracking-wide text-[var(--theme-text-secondary)]'
            }
          >
            {t('historyTitle')}
          </h2>
          {isSearching ? (
            <div
              role="search"
              aria-label={searchLabel}
              className="flex h-full w-full min-w-0 items-center gap-1 rounded-lg border border-[color-mix(in_srgb,var(--theme-border-secondary)_70%,transparent)] bg-[color-mix(in_srgb,var(--theme-bg-tertiary)_42%,transparent)] pr-0 pl-2.5 transition-colors focus-within:border-[var(--theme-border-focus)] focus-within:bg-[var(--theme-bg-primary)]"
            >
              <Search
                size={16}
                className="shrink-0 text-[var(--theme-text-tertiary)]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                aria-label={searchLabel}
                placeholder={t('historySearchPlaceholder')}
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                className="h-full min-w-0 flex-1 border-0 bg-transparent px-1 text-sm text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)] [@media(hover:none)]:text-base"
              />
              <button
                type="button"
                onClick={onCloseSearch}
                className={SIDEBAR_TOOL_BUTTON_CLASS}
                aria-label={closeSearchLabel}
                title={closeSearchLabel}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                ref={searchButtonRef}
                onClick={onOpenSearch}
                className={SIDEBAR_TOOL_BUTTON_CLASS}
                aria-label={searchLabel}
                title={searchTitle}
              >
                <Search size={16} strokeWidth={2} aria-hidden="true" />
              </button>
              <SidebarHistoryOptions
                displayMode={displayMode}
                onDisplayModeChange={onDisplayModeChange}
                onAddNewGroup={onAddNewGroup}
                searchQuery={searchQuery}
              />
            </>
          )}
        </div>
        {children}
      </section>
    </div>
  );
};
