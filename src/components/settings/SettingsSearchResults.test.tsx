import { act } from 'react';
import { setupTestRenderer } from '@/test/render/renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SettingsSearchResult } from '@/utils/settingsSearch';
import { SettingsSearchResults } from './SettingsSearchResults';

const makeResult = (id: string, overrides: Partial<SettingsSearchResult> = {}): SettingsSearchResult => ({
  id,
  tab: 'interface',
  labelKey: id,
  label: id,
  tabLabel: 'Appearance',
  groupLabel: 'Input Toolbar',
  description: `${id} description`,
  ...overrides,
});

describe('SettingsSearchResults', () => {
  const renderer = setupTestRenderer();

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the empty state when there are no results', () => {
    act(() => {
      renderer.root.render(<SettingsSearchResults results={[]} onSelect={vi.fn()} selectedIndex={0} query="theme" />);
    });

    expect(renderer.container.textContent).toContain('No matching settings');
  });

  it('highlights matching query terms with <mark>', () => {
    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('interface-theme')]}
          onSelect={vi.fn()}
          selectedIndex={0}
          query="theme"
        />,
      );
    });

    const marks = renderer.container.querySelectorAll('mark');
    expect(marks.length).toBeGreaterThan(0);
    expect(marks[0].textContent).toBe('theme');
  });

  it('highlights every term in a multi-word query', () => {
    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('interface-font-size', { label: 'Font Size' })]}
          onSelect={vi.fn()}
          selectedIndex={0}
          query="font size"
        />,
      );
    });

    const marks = Array.from(renderer.container.querySelectorAll('mark')).map((m) => m.textContent);
    expect(marks).toContain('Font');
    expect(marks).toContain('Size');
  });

  it('shows a tab and group breadcrumb', () => {
    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('interface-theme')]}
          onSelect={vi.fn()}
          selectedIndex={0}
          query="theme"
        />,
      );
    });

    const text = renderer.container.textContent ?? '';
    expect(text).toContain('Appearance');
    expect(text).toContain('Input Toolbar');
  });

  it('preserves rank and selected option across a long list with mixed tabs', () => {
    const results = Array.from({ length: 10 }, (_, index) =>
      makeResult(`m-${index}`, { tab: index % 2 === 0 ? 'models' : 'api', groupLabel: undefined }),
    );

    act(() => {
      renderer.root.render(<SettingsSearchResults results={results} onSelect={vi.fn()} selectedIndex={7} query="m" />);
    });

    expect(renderer.container.querySelectorAll('[role="listbox"]')).toHaveLength(1);
    const options = Array.from(renderer.container.querySelectorAll('[role="option"]'));
    expect(options.map((option) => option.id)).toEqual(results.map((_, index) => `settings-search-option-${index}`));
    expect(options.map((option) => option.firstElementChild?.firstElementChild?.textContent)).toEqual(
      results.map((result) => result.label),
    );
    expect(options[7]).toHaveAttribute('data-selected', 'true');
  });

  it('shows only one breadcrumb label when the group repeats the tab name', () => {
    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('theme', { groupLabel: 'Appearance' })]}
          onSelect={vi.fn()}
          query="theme"
        />,
      );
    });

    expect(renderer.container.textContent?.match(/Appearance/g)).toHaveLength(1);
  });

  it('exposes listbox/option semantics with ids for aria-activedescendant', () => {
    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('interface-theme'), makeResult('interface-font-size')]}
          onSelect={vi.fn()}
          selectedIndex={1}
          query="theme"
        />,
      );
    });

    const listbox = renderer.container.querySelector('[role="listbox"]');
    expect(listbox).not.toBeNull();

    const options = renderer.container.querySelectorAll('[role="option"]');
    expect(options[0].id).toBe('settings-search-option-0');
    expect(options[0].getAttribute('aria-selected')).toBe('false');
    expect(options[1].id).toBe('settings-search-option-1');
    expect(options[1].getAttribute('aria-selected')).toBe('true');
  });

  it('selects a result on click', () => {
    const onSelect = vi.fn();

    act(() => {
      renderer.root.render(
        <SettingsSearchResults
          results={[makeResult('interface-theme')]}
          onSelect={onSelect}
          selectedIndex={0}
          query="theme"
        />,
      );
    });

    act(() => {
      renderer.container.querySelector('[role="option"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'interface-theme' }));
  });

  it('scrolls the selected item into view when the selection changes', () => {
    const results = Array.from({ length: 3 }, (_, i) => makeResult(`m-${i}`));

    act(() => {
      renderer.root.render(
        <SettingsSearchResults results={results} onSelect={vi.fn()} selectedIndex={0} query="theme" />,
      );
    });

    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    act(() => {
      renderer.root.render(
        <SettingsSearchResults results={results} onSelect={vi.fn()} selectedIndex={2} query="theme" />,
      );
    });

    expect(scrollSpy).toHaveBeenCalled();
  });
});
