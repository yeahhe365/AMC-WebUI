import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { Button, IconButton } from './Button';

describe('Button', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('renders the primary md variant with focus ring and default type', () => {
    act(() => {
      renderer.root.render(<Button>Save</Button>);
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button).not.toBeNull();
    expect(button?.className).toContain('bg-[var(--theme-bg-accent)]');
    expect(button?.className).toContain('focus-visible:ring-2');
    expect(button?.type).toBe('button');
    expect(button?.className).toContain('[@media(pointer:coarse)]:min-h-11');
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();

    act(() => {
      renderer.root.render(<Button onClick={onClick}>Save</Button>);
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    act(() => {
      fireEvent.click(button!);
    });

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders the secondary sm variant at text-xs size', () => {
    act(() => {
      renderer.root.render(
        <Button variant="secondary" size="sm">
          Cancel
        </Button>,
      );
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.className).toContain('text-xs');
    expect(button?.className).toContain('border-[var(--theme-border-secondary)]');
  });

  it('renders the danger and dangerSolid variants from theme tokens', () => {
    act(() => {
      renderer.root.render(<Button variant="danger">Delete</Button>);
    });

    let button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.className).toContain('var(--theme-text-danger)');

    act(() => {
      renderer.root.render(<Button variant="dangerSolid">Delete</Button>);
    });

    button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.className).toContain('bg-[var(--theme-bg-danger)]');
  });

  it('respects the disabled state', () => {
    act(() => {
      renderer.root.render(<Button disabled>Save</Button>);
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.disabled).toBe(true);
    expect(button?.className).toContain('disabled:opacity-50');
  });

  it('uses the icon presentation for the icon variant', () => {
    act(() => {
      renderer.root.render(
        <Button variant="icon" aria-label="Close">
          ×
        </Button>,
      );
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.className).toContain('rounded-lg');
    expect(button?.className).toContain('focus-visible:ring-2');
    expect(button?.className).toContain('[@media(pointer:coarse)]:min-h-11');
  });
});

describe('IconButton', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('maps ariaLabel to aria-label and defaults to type button', () => {
    act(() => {
      renderer.root.render(<IconButton ariaLabel="Close dialog">×</IconButton>);
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.getAttribute('aria-label')).toBe('Close dialog');
    expect(button?.type).toBe('button');
    expect(button?.className).toContain('[@media(pointer:coarse)]:min-h-11');
  });

  it('uses the compact padding for the sm size', () => {
    act(() => {
      renderer.root.render(
        <IconButton ariaLabel="Remove" size="sm">
          ×
        </IconButton>,
      );
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    expect(button?.className).toContain('p-1.5');
  });

  it('calls onClick and respects disabled state', () => {
    const onClick = vi.fn();

    act(() => {
      renderer.root.render(
        <IconButton ariaLabel="Remove" onClick={onClick}>
          ×
        </IconButton>,
      );
    });

    const button = renderer.container.querySelector<HTMLButtonElement>('button');
    act(() => {
      fireEvent.click(button!);
    });
    expect(onClick).toHaveBeenCalledTimes(1);

    act(() => {
      renderer.root.render(
        <IconButton ariaLabel="Remove" disabled>
          ×
        </IconButton>,
      );
    });

    expect(renderer.container.querySelector<HTMLButtonElement>('button')?.disabled).toBe(true);
  });
});
