import { act, type ComponentProps } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { ensureFeatureTranslations } from '@/i18n/featureTranslations';
import { setupStoreStateReset } from '@/test/stores/reset';
import { useSettingsUiStore } from '@/stores/settingsUiStore';
import { SettingsModal } from './SettingsModal';

describe('SettingsModal', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  const createSettingsModalProps = (
    overrides: Partial<ComponentProps<typeof SettingsModal>> = {},
  ): ComponentProps<typeof SettingsModal> => ({
    isOpen: true,
    onClose: vi.fn(),
    currentSettings: DEFAULT_APP_SETTINGS,
    availableModels: [],
    onSave: vi.fn(),
    onClearAllHistory: vi.fn(),
    onClearCache: vi.fn(),
    onOpenLogViewer: vi.fn(),
    setAvailableModels: vi.fn(),
    onInstallPwa: vi.fn(),
    installState: 'installed',
    onImportSettings: vi.fn(),
    onExportSettings: vi.fn(),
    onImportHistory: vi.fn(),
    onExportHistory: vi.fn(),
    getScenariosWhenReady: vi.fn(),
    handleSaveAllScenarios: vi.fn(),
    ...overrides,
  });

  const renderSettingsModal = async (overrides: Partial<ComponentProps<typeof SettingsModal>> = {}) => {
    await act(async () => {
      renderer.root.render(<SettingsModal {...createSettingsModalProps(overrides)} />);
    });
  };

  beforeEach(() => {
    localStorage.setItem('chatSettingsLastTab', 'api');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders the active desktop section title above the scrollable content', async () => {
    await renderSettingsModal();

    expect(document.querySelector('main > header h2')?.textContent).toBe('Models & connections');
    expect(document.body.textContent).toContain('Test connection');
  });

  it('opens the settings surface without any enter animation class', async () => {
    await renderSettingsModal();

    const settingsSurface = document.querySelector('[role="dialog"]');

    expect(settingsSurface).not.toBeNull();
    expect(settingsSurface?.className).not.toContain('modal-enter-animation');
    expect(settingsSurface?.className).not.toContain('settings-surface-enter-animation');
  });

  it('shows the granular settings navigation for each settings section', async () => {
    await renderSettingsModal();

    const tabLabels = Array.from(document.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent?.trim());

    expect(tabLabels).toEqual([
      'General',
      'Models & connections',
      'Chat & input',
      'Appearance & notifications',
      'Tools & shortcuts',
      'Data & privacy',
      'About AMC',
    ]);
  });

  it('keeps the parent selected when opening and leaving a subpage', async () => {
    await renderSettingsModal();
    await act(async () => fireEvent.click(screen.getByRole('tab', { name: 'Tools & shortcuts' })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Shortcuts' })));
    expect(screen.getByRole('tab', { name: 'Tools & shortcuts', selected: true })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Shortcuts', level: 2 })).toBeVisible();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back' })));
    expect(screen.getByRole('button', { name: 'Shortcuts' })).toBeVisible();
  });

  it('places the desktop close control in the content pane, not the sidebar', async () => {
    const onClose = vi.fn();
    await renderSettingsModal({ onClose });

    const close = screen.getByRole('button', { name: 'Close' });
    expect(screen.getByRole('main')).toContainElement(close);
    await act(async () => fireEvent.click(close));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows global model controls without a scope toggle', async () => {
    localStorage.removeItem('chatSettingsLastTab');
    await renderSettingsModal({
      currentSettings: {
        ...DEFAULT_APP_SETTINGS,
        modelId: 'default-model',
      },
      availableModels: [
        { id: 'default-model', name: 'Default Model' },
        { id: 'next-chat-model', name: 'Next Chat Model' },
      ],
    });

    expect(document.body.textContent).not.toContain('Current Chat');
    expect(screen.getByRole('tab', { name: 'General', selected: true })).toBeVisible();
    expect(document.querySelector('[data-testid="settings-default-model-name"]')?.textContent).toBe('Default Model');
  });

  it('searches settings and navigates to the matching section', async () => {
    await ensureFeatureTranslations('settings');
    localStorage.setItem('chatSettingsLastTab', 'api');
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    expect(searchInput).not.toBeNull();

    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'mermaid' } });
    });

    expect(searchInput?.value).toBe('mermaid');
    expect(document.body.textContent).toContain('Render Mermaid Diagrams');
    expect(document.body.textContent).toMatch(/result/i);

    const mermaidResult = Array.from(document.querySelectorAll('[role="option"]')).find((option) =>
      option.textContent?.includes('Render Mermaid Diagrams'),
    );
    expect(mermaidResult).toBeDefined();

    await act(async () => {
      fireEvent.click(mermaidResult!);
    });

    const clearedSearch = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    expect(clearedSearch?.value).toBe('');
    expect(document.body.textContent).toContain('Rendering & Preview');
    expect(document.body.textContent).toContain('Render Mermaid Diagrams');
    expect(document.querySelector('[data-settings-item="interface-mermaid"]')).not.toBeNull();
  });
  it('shows the search results title in the shared header', async () => {
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    expect(searchInput).not.toBeNull();

    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'theme' } });
    });

    const title = document.querySelector('main h2');
    expect(title?.textContent).toBe('Search Results');
    expect(title?.closest('header')?.className).not.toContain('hidden');
  });

  it('restores expanded settings and the previous scroll position when leaving an empty search', async () => {
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();
    await act(async () => fireEvent.click(screen.getByRole('tab', { name: 'Appearance & notifications' })));
    const disclosure = () => document.querySelector('[data-settings-item="interface-mermaid"]')!.closest('details')!;
    const scroller = () => screen.getByRole('tabpanel');
    disclosure().open = true;
    scroller().scrollTop = 260;
    const input = screen.getByRole('combobox', { name: 'Search settings' });
    await act(async () => fireEvent.change(input, { target: { value: 'zzzz-no-setting' } }));
    expect(screen.getByText('No matching settings.')).toBeVisible();
    await act(async () => fireEvent.keyDown(input, { key: 'Escape' }));
    expect(disclosure().open).toBe(true);
    expect(scroller().scrollTop).toBe(260);
  });

  it('filters changes, keeps private values out of the list and saves one reset at a time', async () => {
    await ensureFeatureTranslations('settings');
    const onSave = vi.fn();
    const currentSettings = {
      ...DEFAULT_APP_SETTINGS,
      apiKey: 'private-key',
      serverAccessPassword: 'private-password',
      systemInstruction: 'private-prompt',
      topK: 33,
      isMermaidRenderingEnabled: false,
    };
    await renderSettingsModal({ currentSettings, onSave });
    const input = screen.getByRole('combobox', { name: 'Search settings' });
    const filter = screen.getByRole('checkbox', { name: 'Modified only' });
    await act(async () => fireEvent.click(filter));
    expect(screen.getByRole('heading', { name: 'Modified Settings' })).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(document.body.textContent).not.toMatch(/private-(key|password|prompt)/);
    expect(input).not.toHaveAttribute('aria-activedescendant');

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reset to default · Top K' })));
    const resetTopK = { ...currentSettings, topK: DEFAULT_APP_SETTINGS.topK };
    expect(onSave).toHaveBeenCalledWith(resetTopK);
    expect(document.activeElement).toHaveTextContent('Render Mermaid Diagrams');
    const scroller = document.querySelector<HTMLElement>('[data-settings-main-container] > div')!;
    scroller.scrollTop = 160;
    await act(async () => fireEvent.change(input, { target: { value: 'mermaid' } }));
    expect(scroller.scrollTop).toBe(0);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Reset to default · Render Mermaid/ })));
    expect(onSave).toHaveBeenLastCalledWith({ ...resetTopK, isMermaidRenderingEnabled: true });
    expect(screen.getByText('No matching settings.')).toBeVisible();
    expect(input).toHaveFocus();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Clear search' })));
    expect(filter).toBeChecked();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Reset to default/ })));
    expect(screen.getByText('No modified settings.')).toBeVisible();
    expect(onSave).toHaveBeenCalledTimes(3);
    await act(async () => fireEvent.keyDown(input, { key: 'Escape' }));
    expect(filter).not.toBeChecked();
    expect(input).toHaveFocus();
  });

  it('uses the regular advanced-settings jump for a modified result and clears the filter', async () => {
    await ensureFeatureTranslations('settings');
    useSettingsUiStore.setState({ isAdvancedModeEnabled: false });
    await renderSettingsModal({ currentSettings: { ...DEFAULT_APP_SETTINGS, topK: 32 } });
    const input = screen.getByRole('combobox', { name: 'Search settings' });
    const filter = screen.getByRole('checkbox', { name: 'Modified only' });
    await act(async () => fireEvent.change(input, { target: { value: 'Top K' } }));
    await act(async () => fireEvent.click(filter));
    await act(async () => {
      input.focus();
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    });
    expect(document.activeElement).toHaveTextContent('Top K');
    await act(async () => fireEvent.click(document.activeElement!));
    expect(filter).not.toBeChecked();
    expect(input).toHaveValue('');
    expect(document.querySelector('[data-settings-item="models-top-k"]')).not.toBeNull();
  });

  it('does not select a search result while an IME composition is confirming', async () => {
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    await act(async () => {
      searchInput?.focus();
      fireEvent.change(searchInput!, { target: { value: 'mermaid' } });
    });

    // Enter confirming a pinyin composition must not pick a result.
    await act(async () => {
      fireEvent.keyDown(searchInput!, { key: 'Enter', isComposing: true });
      fireEvent.keyDown(searchInput!, { key: 'Enter', isComposing: false, keyCode: 229 });
    });

    expect(searchInput?.value).toBe('mermaid');
    expect(document.querySelector('[data-settings-item="interface-mermaid"]')).toBeNull();

    await act(async () => {
      fireEvent.keyDown(searchInput!, { key: 'Enter' });
    });

    expect(document.querySelector('[data-settings-item="interface-mermaid"]')).not.toBeNull();
  });

  it('exits search before closing the modal when Escape fires outside the input', async () => {
    await ensureFeatureTranslations('settings');
    const onClose = vi.fn();
    await renderSettingsModal({ onClose });

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'theme' } });
    });

    const notifications = document.createElement('div');
    notifications.setAttribute('data-toast-viewport', '');
    document.body.appendChild(notifications);
    try {
      notifications.tabIndex = -1;
      notifications.focus();
      fireEvent.keyDown(notifications, { key: 'Escape' });
      expect(searchInput?.value).toBe('theme');
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      notifications.remove();
    }

    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(searchInput?.value).toBe('');
  });

  it('announces the search match count to screen readers', async () => {
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'theme' } });
    });

    const status = document.querySelector('[data-settings-search-count]');
    expect(status?.getAttribute('role')).toBe('status');
  });

  it('wires the search input to the results listbox', async () => {
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    expect(searchInput?.getAttribute('aria-expanded')).toBe('false');

    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'theme' } });
    });

    expect(searchInput?.getAttribute('aria-expanded')).toBe('true');
    expect(searchInput?.getAttribute('aria-controls')).toBe('settings-search-results');
    expect(searchInput?.getAttribute('aria-activedescendant')).toBe('settings-search-option-0');
  });

  it('auto-enables advanced mode when selecting an advanced parameter search result', async () => {
    useSettingsUiStore.setState({ isAdvancedModeEnabled: false });
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    expect(useSettingsUiStore.getState().isAdvancedModeEnabled).toBe(false);

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    await act(async () => {
      fireEvent.change(searchInput!, { target: { value: 'Top K' } });
    });

    const topKResult = Array.from(document.querySelectorAll('[role="option"]')).find((opt) =>
      opt.textContent?.includes('Top K'),
    );
    expect(topKResult).not.toBeUndefined();

    await act(async () => {
      topKResult?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(useSettingsUiStore.getState().isAdvancedModeEnabled).toBe(true);
  });

  it('renders the providers section title and close button when activeTab is providers', async () => {
    localStorage.setItem('chatSettingsLastTab', 'providers');
    useSettingsUiStore.setState({ activeTab: 'providers' });
    await ensureFeatureTranslations('settings');
    await renderSettingsModal();

    const desktopTitle = document.querySelector('main > header h2');
    expect(desktopTitle?.textContent).toBe('Third-Party Providers');

    const closeButton = document.querySelector('main button[aria-label="Close"]');
    expect(closeButton).not.toBeNull();
  });

  it('does not auto-focus the search input when opening settings', async () => {
    await renderSettingsModal();

    const searchInput = document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]');
    expect(document.activeElement).not.toBe(searchInput);
  });
});
