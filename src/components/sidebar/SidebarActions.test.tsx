import React, { act, useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { setupTestRenderer } from '@/test/render/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SidebarActions } from './SidebarActions';

const SEARCH_BUTTON = 'button[aria-label="Search chat history"]';

const SidebarActionsHarness = ({
  onNewChat = vi.fn(),
  onCloseSidebar = vi.fn(),
}: {
  onNewChat?: () => void;
  onCloseSidebar?: () => void;
}) => {
  const [isSearching, setIsSearching] = useState(false);

  return (
    <SidebarActions
      onNewChat={onNewChat}
      onCloseSidebar={onCloseSidebar}
      onAddNewGroup={vi.fn()}
      isSearching={isSearching}
      searchQuery=""
      onOpenSearch={() => setIsSearching(true)}
      onCloseSearch={() => setIsSearching(false)}
      onSearchQueryChange={vi.fn()}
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

  it('keeps Library in navigation and puts group creation in the history options menu', () => {
    const onAddNewGroup = vi.fn();
    const onDisplayModeChange = vi.fn();
    const container = render(
      <SidebarActions
        onNewChat={vi.fn()}
        onAddNewGroup={onAddNewGroup}
        isSearching={false}
        searchQuery=""
        onOpenSearch={vi.fn()}
        onCloseSearch={vi.fn()}
        onSearchQueryChange={vi.fn()}
        onDisplayModeChange={onDisplayModeChange}
      />,
    );

    const nav = container.querySelector('nav');
    const toolbar = container.querySelector('h2')?.parentElement;

    expect(Array.from(nav?.querySelectorAll('a') ?? [], (element) => element.textContent)).toEqual([
      'New Chat',
      'Library',
    ]);
    expect(
      Array.from(toolbar?.querySelectorAll('button') ?? [], (element) => element.getAttribute('aria-label')),
    ).toEqual(['Search chat history', 'History options']);
    const options = screen.getByRole('button', { name: 'History options' });
    fireEvent.keyDown(options, { key: 'Enter' });
    expect(screen.getByRole('menuitemradio', { name: 'By group' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('View', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Actions', { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'By time' }));
    expect(onDisplayModeChange).toHaveBeenCalledWith('time');
    fireEvent.keyDown(options, { key: 'Enter' });
    const newGroup = screen.getByRole('menuitem', { name: 'Create new group' });
    expect(newGroup.querySelector('[data-testid="new-group-folder-icon"]')).toBeInTheDocument();
    fireEvent.click(newGroup);
    expect(onAddNewGroup).toHaveBeenCalledOnce();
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
        onOpenSearch={vi.fn()}
        onCloseSearch={vi.fn()}
        onSearchQueryChange={vi.fn()}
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

  it('uses the history header for search and restores the options when search closes', () => {
    const container = render(<SidebarActionsHarness />);

    const openSearchButton = container.querySelector<HTMLButtonElement>(SEARCH_BUTTON);
    expect(openSearchButton).toBeInTheDocument();

    act(() => {
      openSearchButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(screen.getByRole('search')).toContainElement(screen.getByRole('textbox', { name: 'Search chat history' }));
    expect(screen.queryByRole('button', { name: 'History options' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close search' }));
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'History options' })).toBeInTheDocument();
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
    expect(searchShell?.className).toContain('border-[color-mix');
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
