import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { FOCUS_HISTORY_SEARCH_EVENT } from '@/constants/layout';
import { createHistorySidebarProps } from '@/test/sidebar/historySidebar';
import { HistorySidebar } from './HistorySidebar';

describe('HistorySidebar search shortcut', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  const renderSidebar = async (overrides: Parameters<typeof createHistorySidebarProps>[0] = {}) => {
    await act(async () => {
      renderer.root.render(<HistorySidebar {...createHistorySidebarProps({ isOpen: false, ...overrides })} />);
    });
  };

  it.each(['shortcut', 'rail'] as const)('focuses chat search after opening the sidebar from the %s', async (entry) => {
    const onToggle = vi.fn();
    await renderSidebar({ onToggle, searchChatsShortcut: 'Ctrl + K' });

    await act(async () => {
      if (entry === 'shortcut') {
        document.dispatchEvent(new Event(FOCUS_HISTORY_SEARCH_EVENT));
      } else {
        renderer.container.querySelector<HTMLButtonElement>('button[aria-label="Search (Ctrl + K)"]')?.click();
      }
    });

    expect(onToggle).toHaveBeenCalledTimes(1);
    const searchInput = renderer.container.querySelector<HTMLInputElement>('input[aria-label="Search chat history"]');
    expect(searchInput).not.toBeNull();
    expect(searchInput).not.toHaveFocus();

    await renderSidebar({ isOpen: true, onToggle, searchChatsShortcut: 'Ctrl + K' });
    expect(searchInput).toHaveFocus();
  });

  it('shows the chat search shortcut in the collapsed search tooltip', async () => {
    await renderSidebar({ searchChatsShortcut: 'Ctrl + K' });

    const searchButton = renderer.container.querySelector<HTMLButtonElement>('button[aria-label="Search (Ctrl + K)"]');
    expect(searchButton).not.toBeNull();
    expect(searchButton?.getAttribute('title')).toBe('Search (Ctrl + K)');
  });

  it('marks the hidden expanded sidebar pane inert when collapsed', async () => {
    await renderSidebar();

    const hiddenExpandedPane = renderer.container.querySelector<HTMLElement>(
      '[data-history-sidebar-expanded-pane="true"][aria-hidden="true"]',
    );

    expect(hiddenExpandedPane).not.toBeNull();
    expect(hiddenExpandedPane).toHaveAttribute('inert');
  });
});
