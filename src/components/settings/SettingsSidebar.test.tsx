import { act, type ComponentProps } from 'react';
import { fireEvent, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { SETTINGS_TABS, SETTINGS_TAB_LABEL_KEYS } from '@/constants/settingsTabs';
import { SettingsSidebar } from './SettingsSidebar';

describe('SettingsSidebar', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });
  const tabs = SETTINGS_TABS.map((id) => ({ id, labelKey: SETTINGS_TAB_LABEL_KEYS[id] }));

  const renderSidebar = async (overrides: Partial<ComponentProps<typeof SettingsSidebar>> = {}) => {
    await act(async () => {
      renderer.root.render(
        <SettingsSidebar
          tabs={tabs}
          activeTab="models"
          setActiveTab={vi.fn()}
          onClose={vi.fn()}
          searchQuery=""
          onSearchChange={vi.fn()}
          modifiedOnly={false}
          onModifiedChange={vi.fn()}
          isCompact={false}
          isCompactSearchOpen={false}
          onOpenSearch={vi.fn()}
          onCloseSearch={vi.fn()}
          {...overrides}
        />,
      );
    });
  };

  it('keeps navigation available while desktop search is active', async () => {
    await renderSidebar({ searchQuery: 'theme', searchExpanded: true });

    const sidebar = within(renderer.container);
    expect(sidebar.getByRole('tablist', { name: 'Settings' })).toBeInTheDocument();
    expect(sidebar.getByRole('tab', { name: 'Appearance & notifications' })).toBeInTheDocument();
    expect(sidebar.getByRole('combobox', { name: 'Search settings' })).toHaveValue('theme');
  });

  it('opens and closes the single-row compact search', async () => {
    const onOpenSearch = vi.fn();
    const onCloseSearch = vi.fn();
    await renderSidebar({ isCompact: true, onOpenSearch, onCloseSearch });
    const sidebar = within(renderer.container);
    expect(sidebar.queryByRole('combobox', { name: 'Search settings' })).toBeNull();
    expect(sidebar.getByRole('button', { name: 'Back' })).toBeInTheDocument();

    fireEvent.click(sidebar.getByRole('button', { name: 'Search settings' }));
    expect(onOpenSearch).toHaveBeenCalledOnce();
    await renderSidebar({ isCompact: true, isCompactSearchOpen: true, onOpenSearch, onCloseSearch });
    expect(sidebar.queryByRole('combobox', { name: 'Settings' })).toBeNull();
    expect(sidebar.getByRole('combobox', { name: 'Search settings' })).toBeInTheDocument();

    fireEvent.click(sidebar.getByRole('button', { name: 'Close search' }));
    expect(onCloseSearch).toHaveBeenCalledOnce();
  });
});
