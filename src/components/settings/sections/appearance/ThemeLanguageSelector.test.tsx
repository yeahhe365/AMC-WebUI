import { fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render/providerRenderer';
import { ThemeLanguageSelector } from './ThemeLanguageSelector';
import type { AppSettings } from '@/types';

const LANGUAGE_TRIGGER_SELECTOR = '#interface-language-select';

const openDropdown = (container: HTMLElement, selector: string) => {
  const trigger = container.querySelector<HTMLButtonElement>(selector);
  expect(trigger).not.toBeNull();
  fireEvent.click(trigger as HTMLButtonElement);
  return trigger as HTMLButtonElement;
};

describe('ThemeLanguageSelector', () => {
  it('shows all five theme previews with a single checked radio', () => {
    const { getByRole, getAllByRole } = renderWithProviders(
      <ThemeLanguageSelector settings={{ language: 'en', themeId: 'pearl' } as AppSettings} onUpdate={vi.fn()} />,
      { language: 'en' },
    );

    expect(getByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(getAllByRole('radio')).toHaveLength(5);
    expect(getByRole('radio', { checked: true })).toHaveAccessibleName('Light');
  });

  it.each([
    ['System', 'system'],
    ['Dark', 'onyx'],
    ['Gray', 'graphite'],
    ['Sepia', 'sepia'],
  ])('applies the %s theme directly', (name, id) => {
    const onUpdate = vi.fn();
    const { getByRole } = renderWithProviders(
      <ThemeLanguageSelector settings={{ language: 'en', themeId: 'pearl' } as AppSettings} onUpdate={onUpdate} />,
      { language: 'en' },
    );

    fireEvent.click(getByRole('radio', { name }));
    expect(onUpdate).toHaveBeenCalledWith('themeId', id);
  });

  it('renders language dropdown with all registry options', () => {
    const onUpdate = vi.fn();
    const { container, getByRole } = renderWithProviders(
      <ThemeLanguageSelector settings={{ language: 'en', themeId: 'pearl' } as AppSettings} onUpdate={onUpdate} />,
      {
        language: 'en',
      },
    );

    const trigger = openDropdown(container, LANGUAGE_TRIGGER_SELECTOR);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(getByRole('option', { name: 'System Default' })).toBeInTheDocument();
    expect(getByRole('option', { name: 'English' })).toBeInTheDocument();
    expect(getByRole('option', { name: '中文' })).toBeInTheDocument();
    expect(getByRole('option', { name: '日本語' })).toBeInTheDocument();
    // Trigger shows the current selection.
    expect(trigger.textContent).toContain('English');
  });

  it('switches to ja on option select', () => {
    const onUpdate = vi.fn();
    const { container } = renderWithProviders(
      <ThemeLanguageSelector settings={{ language: 'en', themeId: 'pearl' } as AppSettings} onUpdate={onUpdate} />,
      {
        language: 'en',
      },
    );

    openDropdown(container, LANGUAGE_TRIGGER_SELECTOR);
    const jaOption = Array.from(container.querySelectorAll('[role="option"]')).find((option) =>
      option.textContent?.includes('日本語'),
    );
    expect(jaOption).not.toBeNull();
    fireEvent.click(jaOption as HTMLElement);

    expect(onUpdate).toHaveBeenCalledWith('language', 'ja');
  });

  it('keeps the language control keyboard operable', () => {
    const onUpdate = vi.fn();
    const { container } = renderWithProviders(
      <ThemeLanguageSelector settings={{ language: 'en', themeId: 'pearl' } as AppSettings} onUpdate={onUpdate} />,
      {
        language: 'en',
      },
    );

    const trigger = openDropdown(container, LANGUAGE_TRIGGER_SELECTOR);
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(onUpdate).toHaveBeenCalled();
  });
});
