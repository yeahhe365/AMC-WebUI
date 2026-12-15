import { act, type ComponentProps } from 'react';
import { fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render/providerRenderer';
import { initializeScenarioState } from '@/features/scenarios/scenarioLibrary';
import { getScenarioPresentation } from '@/features/scenarios/scenarioPresentation';
import { SUPPORTED_LANGUAGES } from '@/i18n/languageRegistry';
import { getTranslator } from '@/i18n/coreTranslations';
import type { SavedScenario } from '@/types';
import { ScenarioList } from './ScenarioList';

const builtinScenario: SavedScenario = {
  id: 'built-1',
  title: 'Succinct',
  category: 'workplace',
  emoji: '⚡',
  description: 'Terse answers',
  messages: [],
  systemInstruction: 'Be brief',
};

const userScenario: SavedScenario = {
  id: 'user-1',
  title: 'My bot',
  category: 'custom',
  messages: [{ id: 'm1', role: 'user', content: 'hello' }],
};

const renderList = (overrides: Partial<ComponentProps<typeof ScenarioList>> = {}) =>
  renderWithProviders(
    <ScenarioList
      scenarios={[builtinScenario, userScenario]}
      systemScenarioIds={[]}
      builtInScenarioIds={['built-1']}
      searchQuery=""
      setSearchQuery={vi.fn()}
      onLoad={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onDuplicate={vi.fn()}
      onExport={vi.fn()}
      {...overrides}
    />,
    { language: 'en' },
  );

describe('ScenarioList', () => {
  it('presents every bundled preset in each language and leaves custom text intact', () => {
    const { savedScenarios } = initializeScenarioState([], { getItem: () => null });
    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getTranslator(lang);
      for (const original of savedScenarios) {
        const { scenario, icon } = getScenarioPresentation(original, t);
        expect(icon).toBeDefined();
        expect(scenario.title).not.toMatch(/scenarioPreset|\p{Extended_Pictographic}/u);
        expect(scenario.description).not.toMatch(/scenarioPreset|LiveUI/);
        expect(scenario.systemInstruction).toBe(original.systemInstruction);
      }
      const edited = { ...savedScenarios[4], title: '💡 User title', description: '自定义说明' };
      expect(getScenarioPresentation(edited, t).scenario).toEqual(edited);
      expect(getScenarioPresentation(userScenario, t).scenario).toBe(userScenario);
    }
  });

  it('labels the library scopes as Mine and Built-in', () => {
    const { getByRole } = renderList();

    expect(getByRole('button', { name: 'My Scenarios' })).not.toBeNull();
    expect(getByRole('button', { name: 'Built-in' })).not.toBeNull();
    expect(getByRole('button', { name: 'Built-in' }).textContent).not.toContain('System Presets');
  });

  it('searches scenarios instead of history', () => {
    const { getByRole } = renderList();
    const search = getByRole('searchbox');

    expect(search.getAttribute('placeholder')).toBe('Search scenarios...');
    expect(search.getAttribute('placeholder')).not.toBe('Search history...');
  });

  it('clears a search on Escape before the dialog closes and leaves composition alone', () => {
    const setSearchQuery = vi.fn();
    const { getByRole } = renderList({ searchQuery: 'hello', setSearchQuery });
    const input = getByRole('searchbox');
    expect(fireEvent.keyDown(input, { key: 'Escape', isComposing: true })).toBe(true);
    expect(setSearchQuery).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(false);
    expect(setSearchQuery).toHaveBeenCalledWith('');
  });

  it('renders a list rather than a marketplace card grid', () => {
    const { container, getByRole } = renderList();

    act(() => {
      getByRole('button', { name: 'Built-in' }).click();
    });

    expect(container.innerHTML).not.toContain('xl:grid-cols-4');
    expect(container.innerHTML).not.toContain('lg:grid-cols-3');
  });

  it('filters with quiet category chips instead of emoji', () => {
    const { container, getByRole } = renderList();

    act(() => {
      getByRole('button', { name: 'Built-in' }).click();
    });

    expect(getByRole('button', { name: 'Workplace & Efficiency' })).not.toBeNull();
    expect(container.textContent).not.toContain('🧠');
    expect(container.textContent).not.toContain('⚡');
  });

  it('remembers selected tab and category across unmount and remount', () => {
    const firstRender = renderList();

    act(() => {
      firstRender.getByRole('button', { name: 'Built-in' }).click();
    });

    act(() => {
      firstRender.getByRole('button', { name: 'Workplace & Efficiency' }).click();
    });

    firstRender.unmount();

    // Remount list (simulating modal close and reopen)
    const secondRender = renderList();

    // The Workplace & Efficiency category button should still be active/present
    expect(secondRender.getByRole('button', { name: 'Workplace & Efficiency' })).not.toBeNull();
    secondRender.unmount();
  });
});
