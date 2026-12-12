import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './Input';

describe('Input', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('renders the themed input classes with a focus ring', () => {
    act(() => {
      renderer.root.render(<Input aria-label="Name" />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    expect(input).not.toBeNull();
    expect(input?.className).toContain('bg-[var(--theme-bg-input)]');
    expect(input?.className).toContain('focus:ring-2');
    expect(input?.className).toContain('w-full');
  });

  it('associates the label with the input and renders the hint', () => {
    act(() => {
      renderer.root.render(<Input id="name-input" label="Name" hint="Enter your display name" />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    const label = renderer.container.querySelector('label');
    expect(label?.getAttribute('for')).toBe(input?.id);
    expect(label?.textContent).toBe('Name');
    expect(renderer.container.textContent).toContain('Enter your display name');
  });

  it('generates an id when none is provided so the label still associates', () => {
    act(() => {
      renderer.root.render(<Input label="Name" />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    const label = renderer.container.querySelector('label');
    expect(input?.id).toBeTruthy();
    expect(label?.getAttribute('for')).toBe(input?.id);
  });

  it('calls onChange when typing', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(<Input aria-label="Name" onChange={onChange} />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    act(() => {
      fireEvent.change(input!, { target: { value: 'Ada' } });
    });

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('renders the compact size without a full-width class', () => {
    act(() => {
      renderer.root.render(<Input aria-label="Count" size="compact" className="w-20" />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    expect(input?.className).toContain('font-mono');
    expect(input?.className).toContain('text-xs');
    expect(input?.className).not.toContain('w-full');
    expect(input?.className).toContain('w-20');
  });

  it('respects the disabled state', () => {
    act(() => {
      renderer.root.render(<Input aria-label="Name" disabled />);
    });

    const input = renderer.container.querySelector<HTMLInputElement>('input');
    expect(input?.disabled).toBe(true);
    expect(input?.className).toContain('disabled:opacity-50');
  });
});
