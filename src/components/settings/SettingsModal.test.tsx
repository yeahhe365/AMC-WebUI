import { act, type ComponentProps } from 'react';
import { fireEvent } from '@testing-library/react';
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
    currentThemeId: 'pearl',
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
    onImportScenarios: vi.fn(),
    onExportScenarios: vi.fn(),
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

    expect(document.querySelector('main > header h2')?.textContent).toBe('Google Gemini');
    expect(document.body.textContent).toContain('Test Gemini Request');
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
      'Google Gemini',
      'Third-Party Providers',
      'Chat & Generation',
      'MCP',
      'Appearance',
      'Data',
      'Shortcuts',
      'About',
    ]);
    expect(tabLabels).not.toContain('Chat');
  });

  it('renders tabs directly in a flat sidebar navigation without group headers', async () => {
    await renderSettingsModal();

    const groups = document.querySelectorAll('[data-settings-group]');
    expect(groups).toHaveLength(0);

    const tabs = Array.from(document.querySelectorAll('[role="tablist"] [role="tab"]')).map((tab) =>
      tab.textContent?.trim(),
    );
    expect(tabs).toEqual([
      'Google Gemini',
      'Third-Party Providers',
      'Chat & Generation',
      'MCP',
      'Appearance',
      'Data',
      'Shortcuts',
      'About',
    ]);
  });

  it('places the desktop close control in the content pane, not the sidebar', async () => {
    await renderSettingsModal();

    const closeButtons = Array.from(document.querySelectorAll('button[aria-label="Close"]'));
    expect(closeButtons.length).toBeGreaterThanOrEqual(1);

    const contentClose = document.querySelector('main button[aria-label="Close"]');
    expect(contentClose).not.toBeNull();
    expect(contentClose?.className).toContain('md:inline-flex');
  });

  it('saves global settings directly without showing a scope toggle', async () => {
    const onSave = vi.fn();

    localStorage.setItem('chatSettingsLastTab', 'models');
    await renderSettingsModal({
      currentSettings: {
        ...DEFAULT_APP_SETTINGS,
        modelId: 'default-model',
      },
      availableModels: [
        { id: 'default-model', name: 'Default Model' },
        { id: 'next-chat-model', name: 'Next Chat Model' },
      ],
      onSave,
    });

    expect(document.body.textContent).not.toContain('Current Chat');
    expect(document.querySelector('h3')?.textContent).toBe('New Chat Defaults');
    expect(document.querySelector('[data-testid="settings-default-model-name"]')?.textContent).toBe('Default Model');

    await act(async () => {
      document
        .querySelector<HTMLButtonElement>('[data-testid="settings-change-model-button"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    await act(async () => {
      document
        .querySelector('[data-testid="settings-model-option-gemini-native:next-chat-model"]')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ modelId: 'next-chat-model' }));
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
