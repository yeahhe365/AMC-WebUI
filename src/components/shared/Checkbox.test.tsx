import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('renders the themed accent and focus ring classes', () => {
    act(() => {
      renderer.root.render(<Checkbox aria-label="Select item" />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(input).not.toBeNull();
    expect(input?.className).toContain('accent-[var(--theme-bg-accent)]');
    expect(input?.className).toContain('focus-visible:ring-2');
    expect(input?.className).toContain('focus-visible:ring-[var(--theme-border-focus)]');
  });

  it('renders the checked state and calls onChange on click', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(<Checkbox aria-label="Select item" checked onChange={onChange} />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(input?.checked).toBe(true);

    act(() => {
      fireEvent.click(input!);
    });

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('respects the disabled state', () => {
    act(() => {
      renderer.root.render(<Checkbox aria-label="Select item" disabled />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(input?.disabled).toBe(true);
    expect(input?.className).toContain('disabled:opacity-50');
  });
});
