import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import { Check, CornerDownLeft } from 'lucide-react';
import { CommandIcon } from '@/components/icons/CommandIcon';
import type { SlashCommand as SlashMenuItem } from '@/types/slashCommands';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_KBD_KEY_CLASS, SETTINGS_NAV_ACTIVE_CLASS } from '@/constants/designTokens';
import { isMacPlatform, getModifierKeySymbol } from '@/utils/platform/platform';

interface SlashCommandMenuProps {
  isOpen: boolean;
  commands: SlashMenuItem[];
  onSelect: (command: SlashMenuItem) => void;
  selectedIndex: number;
  query?: string;
  className?: string;
}

const SESSION_GROUP = new Set(['clear', 'new', 'pin', 'retry', 'model', 'library']);
const TOOLS_GROUP = new Set(['deep', 'online', 'maps', 'code', 'url', 'file', 'find']);

const getCommandGroup = (name: string): 'session' | 'tools' | 'system' => {
  if (SESSION_GROUP.has(name)) return 'session';
  if (TOOLS_GROUP.has(name)) return 'tools';
  return 'system';
};

const GROUP_LABEL_KEY: Record<'session' | 'tools' | 'system', string> = {
  session: 'slashGroupSession',
  tools: 'slashGroupTools',
  system: 'slashGroupSystem',
};

const MENU_GUTTER = 8;
const MIN_ANCHORED_HEIGHT = 96;

const SlashCommandMenuComponent: React.FC<SlashCommandMenuProps> = ({
  isOpen,
  commands,
  onSelect,
  selectedIndex,
  query,
  className,
}) => {
  const { t } = useI18n();
  const menuRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const selectedItemRef = useRef<HTMLLIElement>(null);
  const [isAssistivePressed, setIsAssistivePressed] = useState(false);
  const [isMouseOver, setIsMouseOver] = useState(false);

  const isModelPanel = query === 'model';

  // Cherry-style grouped display: Session / Tools / System, keep original relative order inside each group
  // Model panel is flat (no group headers) to avoid wrong "System" header.
  const groupedCommands = (() => {
    if (isModelPanel) {
      return [{ key: 'model' as const, items: commands }];
    }
    const groups: Record<'session' | 'tools' | 'system', typeof commands> = {
      session: [],
      tools: [],
      system: [],
    };
    for (const cmd of commands) {
      groups[getCommandGroup(cmd.name)].push(cmd);
    }
    return [
      { key: 'session' as const, items: groups.session },
      { key: 'tools' as const, items: groups.tools },
      { key: 'system' as const, items: groups.system },
    ].filter((group) => group.items.length > 0) as Array<{ key: string; items: typeof commands }>;
  })();
  const selectedCommand = commands[selectedIndex];

  const hasResults = commands.length > 0;
  const collapsed = !hasResults;

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const anchor = menu?.parentElement;
    const view = menu?.ownerDocument.defaultView;
    if (!isOpen || !menu || !anchor || !view) return;

    const pane = anchor.closest('[data-chat-pane]');
    const header = pane?.querySelector(':scope > header');
    const scrollPort = anchor.closest('[data-chat-composer-scroll]');
    const viewport = view.visualViewport;

    const positionMenu = () => {
      const bounds = anchor.getBoundingClientRect();
      const viewportTop = viewport?.offsetTop ?? 0;
      const visibleTop = Math.max(
        viewportTop,
        header?.getBoundingClientRect().bottom ?? viewportTop,
        scrollPort?.getBoundingClientRect().top ?? viewportTop,
      );
      const viewportBottom = viewportTop + (viewport?.height ?? view.innerHeight);
      const visibleBottom = Math.min(viewportBottom, pane?.getBoundingClientRect().bottom ?? viewportBottom);
      const availableAbove = bounds.top - visibleTop - 2 * MENU_GUTTER;
      // A scrolled composer or the on-screen keyboard can leave too little room for a row above it.
      const detach = availableAbove < MIN_ANCHORED_HEIGHT || bounds.top > visibleBottom;
      const height = detach ? visibleBottom - visibleTop - 2 * MENU_GUTTER : availableAbove;
      menu.style.setProperty('--slash-menu-height', `${Math.max(0, Math.floor(height))}px`);
      Object.assign(menu.style, {
        position: detach ? 'fixed' : '',
        top: detach ? `${visibleTop + MENU_GUTTER}px` : '',
        left: detach ? `${bounds.left}px` : '',
        width: detach ? `${bounds.width}px` : '',
        bottom: detach ? 'auto' : '',
        right: detach ? 'auto' : '',
        marginBottom: detach ? '0' : '',
      });
    };

    positionMenu();
    const observer = typeof view.ResizeObserver === 'function' ? new view.ResizeObserver(positionMenu) : null;
    for (const element of [anchor, pane, header, scrollPort]) {
      if (element) observer?.observe(element);
    }
    view.addEventListener('resize', positionMenu);
    scrollPort?.addEventListener('scroll', positionMenu);
    viewport?.addEventListener('resize', positionMenu);
    viewport?.addEventListener('scroll', positionMenu);
    return () => {
      observer?.disconnect();
      view.removeEventListener('resize', positionMenu);
      scrollPort?.removeEventListener('scroll', positionMenu);
      viewport?.removeEventListener('resize', positionMenu);
      viewport?.removeEventListener('scroll', positionMenu);
    };
  }, [isOpen]);

  const revealSelection = React.useCallback(() => {
    const item = selectedItemRef.current;
    const list = scrollContainerRef.current;
    if (!item || !list) return;

    // Scroll the choices without moving the composer or the welcome page.
    const itemBounds = item.getBoundingClientRect();
    const listTop = list.getBoundingClientRect().top;
    const listBottom = listTop + list.clientHeight;
    if (itemBounds.top < listTop) {
      list.scrollTop += itemBounds.top - listTop;
    } else if (itemBounds.bottom > listBottom) {
      list.scrollTop += itemBounds.bottom - listBottom;
    }
  }, []);

  useLayoutEffect(revealSelection, [revealSelection, selectedCommand]);

  useLayoutEffect(() => {
    const list = scrollContainerRef.current;
    const Observer = list?.ownerDocument.defaultView?.ResizeObserver;
    if (!isOpen || !list || !Observer) return;

    // Rotation or the on-screen keyboard can shrink the list without changing the selection.
    const observer = new Observer(revealSelection);
    observer.observe(list);
    return () => observer.disconnect();
  }, [isOpen, revealSelection]);

  useEffect(() => {
    if (!isOpen) {
      setIsAssistivePressed(false);
      return;
    }
    const isMac = isMacPlatform();
    const updateAssistiveModifierState = (event: KeyboardEvent) =>
      setIsAssistivePressed(isMac ? event.metaKey : event.ctrlKey);
    const clearAssistiveModifierState = () => setIsAssistivePressed(false);
    window.addEventListener('keydown', updateAssistiveModifierState);
    window.addEventListener('keyup', updateAssistiveModifierState);
    window.addEventListener('blur', clearAssistiveModifierState);
    return () => {
      window.removeEventListener('keydown', updateAssistiveModifierState);
      window.removeEventListener('keyup', updateAssistiveModifierState);
      window.removeEventListener('blur', clearAssistiveModifierState);
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  // Anchored to the composer <form> (relative) — spanning it edge-to-edge keeps
  // the panel visually flush with the input shell instead of inset by padding.
  const defaultClasses = 'absolute bottom-full left-0 right-0 mb-2 z-30';
  const finalClassName = className || defaultClasses;
  const assistiveKey = getModifierKeySymbol();

  return (
    <div ref={menuRef} className={finalClassName} style={{ animation: 'fadeInUp 0.15s var(--ease-out-expo) both' }}>
      <div
        data-slash-command-frame="true"
        className="flex max-h-[min(20rem,var(--slash-menu-height,20rem))] flex-col overflow-hidden rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] shadow-premium"
      >
        <div
          ref={scrollContainerRef}
          data-slash-command-scroll="true"
          role="listbox"
          aria-label={t('quickPanelTitle' as never)}
          className="@container/slash custom-scrollbar flex min-h-0 flex-col overflow-y-auto overscroll-contain"
          onMouseMove={() => setIsMouseOver(true)}
          onMouseLeave={() => setIsMouseOver(false)}
        >
          {collapsed ? (
            <div className="p-4 text-center text-body-sm text-[var(--theme-text-tertiary)]">
              {t('quickPanelNoResult' as never)}
            </div>
          ) : (
            <ul className="space-y-0.5 p-1.5">
              {groupedCommands.map((group) => (
                <li key={group.key} className="space-y-0.5">
                  {!isModelPanel ? (
                    <div className="px-3 pt-2 pb-1 text-nano font-semibold uppercase tracking-wide text-[var(--theme-text-secondary)]">
                      {t(GROUP_LABEL_KEY[group.key as 'session' | 'tools' | 'system'] as never)}
                    </div>
                  ) : null}
                  <ul className="space-y-0.5">
                    {group.items.map((command, index) => {
                      const isSelected = command === selectedCommand;
                      return (
                        <li
                          key={isModelPanel ? `${command.name}-${index}` : command.name}
                          ref={isSelected ? selectedItemRef : null}
                        >
                          <button
                            type="button"
                            onClick={() => onSelect(command)}
                            className={`mx-[5px] flex min-h-7 w-[calc(100%-10px)] items-center justify-between gap-3 rounded-md px-2 py-1 text-left transition-colors duration-100 pointer-coarse:min-h-10 ${
                              isModelPanel
                                ? '@max-[28rem]/slash:flex-col @max-[28rem]/slash:items-stretch @max-[28rem]/slash:gap-0.5'
                                : ''
                            } ${
                              isSelected ? SETTINGS_NAV_ACTIVE_CLASS : ''
                            } ${!isSelected && isMouseOver ? 'hover:bg-[var(--theme-bg-accent)]' : ''} ${isSelected && isMouseOver ? 'hover:bg-[var(--theme-bg-accent)]' : ''}`}
                            aria-selected={isSelected}
                            role="option"
                            data-active={isSelected ? 'true' : undefined}
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-1.5">
                              <span className="flex items-center justify-center text-body-sm text-[var(--theme-text-tertiary)] [&>svg]:size-[1em]">
                                <CommandIcon icon={command.icon} />
                              </span>
                              <span className="min-w-0 flex-1 truncate text-body-sm leading-4 text-[var(--theme-text-primary)]">
                                /{command.name}
                              </span>
                            </span>
                            <span
                              className={`flex min-w-0 max-w-[60%] items-center justify-end gap-1 text-caption leading-4 text-[var(--theme-text-tertiary)] ${
                                isModelPanel
                                  ? '@max-[28rem]/slash:max-w-full @max-[28rem]/slash:justify-start @max-[28rem]/slash:pl-5'
                                  : ''
                              }`}
                            >
                              <span className="overflow-hidden text-ellipsis whitespace-nowrap">
                                {command.description}
                              </span>
                              {command.isSelected ? (
                                <Check size={12} className="shrink-0 text-[var(--theme-text-tertiary)]" />
                              ) : isSelected ? (
                                <CornerDownLeft
                                  size={12}
                                  className="hidden flex-shrink-0 text-[var(--theme-text-tertiary)] sm:block"
                                />
                              ) : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div
          data-testid="quick-panel-footer"
          className="hidden w-full shrink-0 items-center justify-between gap-4 border-t border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] px-3 pt-2 pb-[5px] sm:[@media(hover:hover)_and_(min-height:480px)]:flex"
        >
          <div className="overflow-hidden text-ellipsis whitespace-nowrap text-caption text-[var(--theme-text-tertiary)]">
            {t('quickPanelTitle' as never)}
          </div>
          <div className="flex shrink-0 items-center justify-end gap-4 text-caption text-[var(--theme-text-tertiary)]">
            <span className="inline-flex items-center gap-1">
              <kbd className={SETTINGS_KBD_KEY_CLASS}>Esc</kbd>
              <span>{t('quickPanelClose' as never)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className={SETTINGS_KBD_KEY_CLASS}>▲▼</kbd>
              <span>{t('quickPanelSelect' as never)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd
                className={`${SETTINGS_KBD_KEY_CLASS} ${isAssistivePressed ? '!text-[var(--theme-text-primary)]' : ''}`}
              >
                {assistiveKey}
              </kbd>
              <span>+</span>
              <kbd className={SETTINGS_KBD_KEY_CLASS}>▲▼</kbd>
              <span>{t('quickPanelPage' as never)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className={SETTINGS_KBD_KEY_CLASS}>Tab/↩︎</kbd>
              <span>{t('quickPanelConfirm' as never)}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SlashCommandMenu = React.memo(SlashCommandMenuComponent);
