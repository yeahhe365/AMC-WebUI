import React, { act, useState } from 'react';
import { setupTestRenderer } from '@/test/render/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SidebarActions } from './SidebarActions';

const SEARCH_BUTTON = 'button[aria-label="Search chat history"]';

const setInputValue = (input: HTMLInputElement, value: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

const SidebarActionsHarness = ({
  onNewChat = vi.fn(),
  onCloseSidebar = vi.fn(),
}: {
  onNewChat?: () => void;
  onCloseSidebar?: () => void;
}) => {
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <SidebarActions
      onNewChat={onNewChat}
      onCloseSidebar={onCloseSidebar}
      onAddNewGroup={vi.fn()}
      isSearching={isSearching}
      searchQuery={searchQuery}
      setIsSearching={setIsSearching}
      setSearchQuery={setSearchQuery}
    />
  );
};

describe('SidebarActions', () => {
  const renderer = setupTestRenderer();
  const render = (node: React.ReactNode) => {
    act(() => {
      renderer.render(node);
    });

    return renderer.container;
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps Library in navigation and puts Search, View Options and New Group beside the history title', () => {
    const onAddNewGroup = vi.fn();
    const container = render(
      <SidebarActions
        onNewChat={vi.fn()}
        onAddNewGroup={onAddNewGroup}
        isSearching={false}
        searchQuery=""
        setIsSearching={vi.fn()}
        setSearchQuery={vi.fn()}
        onDisplayModeChange={vi.fn()}
      />,
    );

    const nav = container.querySelector('nav');
    const toolbar = container.querySelector('h2')?.parentElement;
    const folderIcon = container.querySelector('[data-testid="new-group-folder-icon"]');

    expect(Array.from(nav?.querySelectorAll('a') ?? [], (element) => element.textContent)).toEqual([
      'New Chat',
      'Library',
    ]);
    expect(
      Array.from(toolbar?.querySelectorAll('button') ?? [], (element) => element.getAttribute('aria-label')),
    ).toEqual(['Search chat history', 'History view options', 'Create new group']);
    const newGroup = toolbar?.querySelector<HTMLButtonElement>('button[aria-label="Create new group"]');
    act(() => newGroup?.click());
    expect(onAddNewGroup).toHaveBeenCalledOnce();
    expect(folderIcon).not.toBeNull();
    expect(folderIcon?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(folderIcon?.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(container.querySelector('[data-testid="new-group-icon"]')).toBeNull();
  });

  it('returns to group view when creating a group from time view', () => {
    const onAddNewGroup = vi.fn();
    const onDisplayModeChange = vi.fn();
    const container = render(
      <SidebarActions
        onNewChat={vi.fn()}
        onAddNewGroup={onAddNewGroup}
        isSearching={false}
        searchQuery=""
        setIsSearching={vi.fn()}
        setSearchQuery={vi.fn()}
        displayMode="time"
        onDisplayModeChange={onDisplayModeChange}
      />,
    );

    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Create new group"]')?.click());
    expect(onAddNewGroup).toHaveBeenCalledOnce();
    expect(onDisplayModeChange).toHaveBeenCalledWith('group');
  });

  it('shows a compact new-chat shortcut and includes the history shortcut in the search tooltip', () => {
    const originalPlatform = Object.getOwnPropertyDescriptor(window.navigator, 'platform')?.value;
    Object.defineProperty(window.navigator, 'platform', { value: 'MacIntel', configurable: true });

    const container = render(
      <SidebarActions
        onNewChat={vi.fn()}
        onAddNewGroup={vi.fn()}
        isSearching={false}
        searchQuery=""
        setIsSearching={vi.fn()}
        setSearchQuery={vi.fn()}
        newChatShortcut="⌘ + Shift + O"
        searchChatsShortcut="⌘ + K"
      />,
    );

    Object.defineProperty(window.navigator, 'platform', {
      value: originalPlatform ?? '',
      configurable: true,
    });
    const hint = container.querySelector('kbd');
    expect(hint).toHaveTextContent('⇧ ⌘ O');
    expect(hint?.className).toContain('group-focus-visible:opacity-100');
    expect(container.querySelector(SEARCH_BUTTON)).toHaveAttribute('title', 'Search chat history (⌘ + K)');
  });

  it('clears the search query when Escape closes the search input', () => {
    const container = render(<SidebarActionsHarness />);

    const openSearchButton = container.querySelector<HTMLButtonElement>(SEARCH_BUTTON);
    expect(openSearchButton).toBeInTheDocument();

    act(() => {
      openSearchButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const searchInput = container.querySelector('input');
    expect(searchInput).not.toBeNull();

    act(() => {
      setInputValue(searchInput as HTMLInputElement, 'invoice');
    });
    expect((searchInput as HTMLInputElement).value).toBe('invoice');

    act(() => {
      searchInput?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    const reopenedSearchButton = container.querySelector<HTMLButtonElement>(SEARCH_BUTTON);
    expect(reopenedSearchButton).toHaveFocus();

    act(() => {
      reopenedSearchButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const reopenedInput = container.querySelector('input');
    expect((reopenedInput as HTMLInputElement).value).toBe('');
  });

  it('only applies the focused search border while the input is actually focused', () => {
    const container = render(<SidebarActionsHarness />);

    const openSearchButton = container.querySelector<HTMLButtonElement>(SEARCH_BUTTON);
    expect(openSearchButton).toBeInTheDocument();

    act(() => {
      openSearchButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const searchInput = container.querySelector('input');
    const searchShell = searchInput?.parentElement;

    expect(searchShell).not.toBeNull();
    expect(searchShell?.className).toContain('border-[var(--theme-border-secondary)]');
    expect(searchShell?.className).toContain('focus-within:border-[var(--theme-border-focus)]');
    expect(searchShell?.className).not.toContain('border-[var(--theme-border-focus)] rounded-lg');
  });

  it('closes the sidebar after starting a new chat on mobile', () => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 375,
      writable: true,
    });

    const onNewChat = vi.fn();
    const onCloseSidebar = vi.fn();
    const container = render(<SidebarActionsHarness onNewChat={onNewChat} onCloseSidebar={onCloseSidebar} />);

    const newChatLink = container.querySelector('a');
    expect(newChatLink).not.toBeNull();

    act(() => {
      newChatLink?.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    });

    expect(onNewChat).toHaveBeenCalledTimes(1);
    expect(onCloseSidebar).toHaveBeenCalledTimes(1);
  });
});
