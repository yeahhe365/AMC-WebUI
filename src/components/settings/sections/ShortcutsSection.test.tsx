import { act, useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/stores/settingsStore';
import { setupStoreStateReset } from '@/test/stores/reset';
import type { AppSettings } from '@/types';
import { ShortcutsSection } from './ShortcutsSection';

describe('ShortcutsSection', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  it('renders distinct previous and next file labels', async () => {
    await act(async () => {
      renderer.root.render(
        <ShortcutsSection currentSettings={useSettingsStore.getState().appSettings} onUpdateSettings={vi.fn()} />,
      );
    });

    expect(renderer.container.textContent).toContain('Previous File');
    expect(renderer.container.textContent).toContain('Next File');
  });

  it('enables disabled shortcuts without replacing active custom bindings', async () => {
    const onUpdateSettings = vi.fn();
    await act(async () => {
      renderer.render(
        <ShortcutsSection
          currentSettings={{
            ...useSettingsStore.getState().appSettings,
            customShortcuts: { 'general.newChat': 'mod+shift+g', 'general.searchChats': '' },
          }}
          onUpdateSettings={onUpdateSettings}
        />,
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'More actions' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enable all visible' }));

    expect(onUpdateSettings).toHaveBeenCalledWith({ customShortcuts: { 'general.newChat': 'mod+shift+g' } });
  });

  it('keeps a custom binding through individual and bulk disable and re-enable', async () => {
    function StatefulShortcuts() {
      const [settings, setSettings] = useState<AppSettings>({
        ...useSettingsStore.getState().appSettings,
        customShortcuts: { 'general.newChat': 'mod+shift+g' },
      });
      return (
        <ShortcutsSection
          currentSettings={settings}
          onUpdateSettings={(updates) => setSettings((current) => ({ ...current, ...updates }))}
        />
      );
    }

    await act(async () => renderer.render(<StatefulShortcuts />));
    const row = renderer.container.querySelector<HTMLElement>('[data-settings-item="shortcut-general.newChat"]')!;
    const toggle = within(row).getByRole('switch');
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(row.querySelector('kbd:last-child')).toHaveTextContent('G');
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();

    fireEvent.click(screen.getAllByRole('button', { name: 'More actions' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disable all visible' }));
    expect(toggle).not.toBeChecked();
    fireEvent.click(screen.getAllByRole('button', { name: 'More actions' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enable all visible' }));
    expect(toggle).toBeChecked();
    expect(row.querySelector('kbd:last-child')).toHaveTextContent('G');
  });

  it('keeps a conflicting shortcut paused when enabling visible shortcuts', async () => {
    const onUpdateSettings = vi.fn();
    await act(async () => {
      renderer.render(
        <ShortcutsSection
          currentSettings={{
            ...useSettingsStore.getState().appSettings,
            customShortcuts: { 'general.searchChats': 'mod+shift+o' },
            disabledShortcutIds: ['general.searchChats', 'general.openLogs'],
          }}
          onUpdateSettings={onUpdateSettings}
        />,
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'More actions' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enable all visible' }));

    expect(onUpdateSettings).toHaveBeenCalledWith({ disabledShortcutIds: ['general.searchChats'] });
    expect(screen.getByRole('alert')).toHaveTextContent(/Start New Chat already uses/);
  });

  it('renders tab cycle model settings in the shortcuts screen and updates the selected model list', async () => {
    const onUpdateSettings = vi.fn();

    await act(async () => {
      renderer.root.render(
        <ShortcutsSection
          currentSettings={{
            ...useSettingsStore.getState().appSettings,
            tabModelCycleIds: ['gemini-3.1-pro-preview', 'gemini-3-flash-preview'],
          }}
          availableModels={[
            { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview', isPinned: true },
            { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', isPinned: true },
            { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', isPinned: true },
          ]}
          onUpdateSettings={onUpdateSettings}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Models Included In Tab Cycle');
    expect(renderer.container.textContent).toContain('2 models selected');
    expect(renderer.container.textContent).not.toContain('Gemini 3.5 Flash-Lite');

    const shortcutText = renderer.container.textContent ?? '';
    expect(shortcutText.indexOf('Cycle Models')).toBeLessThan(shortcutText.indexOf('Models Included In Tab Cycle'));
    expect(shortcutText.indexOf('Models Included In Tab Cycle')).toBeLessThan(shortcutText.indexOf('Clear Draft'));

    const toggleButton = renderer.container.querySelector<HTMLButtonElement>(
      'button[aria-label="Toggle Tab cycle model panel"]',
    );
    expect(toggleButton).not.toBeNull();
    expect(toggleButton?.getAttribute('aria-expanded')).toBe('false');

    const tabCycleCard = toggleButton?.closest('div');
    const tabCycleTitle = Array.from(toggleButton?.querySelectorAll('span') ?? []).find(
      (element) => element.textContent === 'Models Included In Tab Cycle',
    );
    expect(tabCycleCard?.className).toContain('rounded-lg');
    expect(tabCycleCard?.className).not.toContain('rounded-xl');
    expect(tabCycleTitle?.className).toContain('text-sm');
    expect(tabCycleTitle?.className).toContain('text-[var(--theme-text-primary)]');
    expect(tabCycleTitle?.className).not.toContain('uppercase');
    expect(toggleButton?.querySelector('svg')).not.toBeNull();

    await act(async () => {
      toggleButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(toggleButton?.getAttribute('aria-expanded')).toBe('true');
    expect(renderer.container.textContent).toContain('Gemini 3.1 Pro Preview');
    expect(renderer.container.textContent).toContain('Gemini 3 Flash Preview');
    expect(renderer.container.textContent).toContain('Gemini 3.5 Flash-Lite');

    const flashCheckbox = renderer.container.querySelector<HTMLInputElement>(
      'input[aria-label="Toggle Tab cycle model: Gemini 3 Flash Preview"]',
    );
    expect(flashCheckbox).not.toBeNull();

    await act(async () => {
      flashCheckbox?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onUpdateSettings).toHaveBeenCalledWith({
      tabModelCycleIds: ['gemini-3.1-pro-preview'],
    });
  });
});
