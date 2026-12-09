import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { ToggleItem } from './ToggleItem';

describe('ToggleItem', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('uses one keyboard-focusable switch for the whole row', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(<ToggleItem label="Show thoughts" checked={false} onChange={onChange} />);
    });

    const row = renderer.container.querySelector<HTMLButtonElement>('button[role="switch"]');
    expect(renderer.container.querySelectorAll('[role="switch"]')).toHaveLength(1);
    expect(row?.tabIndex).toBe(0);
    expect(row?.getAttribute('aria-checked')).toBe('false');
    expect(row?.parentElement?.className).toContain('py-3');

    act(() => {
      row?.click();
    });

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('renders a checked visual indicator without a second control', () => {
    act(() => {
      renderer.root.render(<ToggleItem label="Streaming" checked={true} onChange={vi.fn()} />);
    });

    const switchBtn = renderer.container.querySelector('button[role="switch"]');
    expect(switchBtn).not.toBeNull();
    expect(switchBtn?.getAttribute('aria-checked')).toBe('true');
    expect(switchBtn?.parentElement?.querySelector('input')).toBeNull();
  });

  it('allows a nearby action without toggling the setting', () => {
    const onChange = vi.fn();
    const onPreview = vi.fn();

    act(() => {
      renderer.root.render(
        <ToggleItem
          label="Sound"
          checked={false}
          onChange={onChange}
          labelTrailing={
            <button type="button" onClick={onPreview}>
              Preview sound
            </button>
          }
        />,
      );
    });

    const preview = renderer.container.querySelector('button:not([role])');

    act(() => {
      fireEvent.click(preview!);
    });

    expect(onPreview).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps tooltip icons spaced from the label', () => {
    act(() => {
      renderer.root.render(<ToggleItem label="Paste button" checked={true} onChange={vi.fn()} tooltip="Help text" />);
    });

    const switchButton = renderer.container.querySelector('[role="switch"]');
    const labelRow = switchButton?.nextElementSibling;
    expect(labelRow?.className).toContain('gap-1.5');
    expect(switchButton).toHaveAccessibleDescription('Help text');
  });
});
