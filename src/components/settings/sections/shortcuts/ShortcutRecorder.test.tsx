import { act } from 'react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutRecorder } from './ShortcutRecorder';

describe('ShortcutRecorder', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  it('commits the recorded shortcut after the short confirmation delay', () => {
    vi.useFakeTimers();

    try {
      const onChange = vi.fn();

      act(() => {
        renderer.root.render(<ShortcutRecorder actionLabel="New chat" value="" defaultValue="" onChange={onChange} />);
      });

      const recordButton = renderer.container.querySelector('button');
      expect(recordButton).not.toBeNull();

      act(() => {
        recordButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });

      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true }));
      });

      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(149);
      });

      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(onChange).toHaveBeenCalledWith('k');
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels a pending shortcut when tapping the recorder again or leaving the window', () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      act(() =>
        renderer.render(<ShortcutRecorder actionLabel="New chat" value="k" defaultValue="k" onChange={onChange} />),
      );
      const button = renderer.container.querySelector('button')!;
      for (const cancel of [() => button.click(), () => window.dispatchEvent(new Event('blur'))]) {
        act(() => button.click());
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 't' }));
        });
        expect(button).toHaveAttribute('aria-pressed', 'true');
        act(() => {
          cancel();
        });
        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(button).toHaveAttribute('aria-pressed', 'false');
        expect(button).toHaveTextContent('K');
        expect(onChange).not.toHaveBeenCalled();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears the pending commit when the recorder unmounts', () => {
    vi.useFakeTimers();

    try {
      const onChange = vi.fn();

      act(() => {
        renderer.root.render(<ShortcutRecorder actionLabel="New chat" value="" defaultValue="" onChange={onChange} />);
      });

      const recordButton = renderer.container.querySelector('button');
      expect(recordButton).not.toBeNull();

      act(() => {
        recordButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });

      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true }));
      });

      act(() => {
        renderer.unmount();
        vi.advanceTimersByTime(150);
      });

      expect(onChange).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the pending key when the parent renders a new change handler', () => {
    vi.useFakeTimers();
    try {
      const latest = vi.fn();
      act(() =>
        renderer.root.render(<ShortcutRecorder actionLabel="New chat" value="" defaultValue="" onChange={vi.fn()} />),
      );
      act(() => renderer.container.querySelector('button')?.click());
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
      });
      act(() =>
        renderer.root.render(<ShortcutRecorder actionLabel="New chat" value="" defaultValue="" onChange={latest} />),
      );
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(latest).toHaveBeenCalledWith('k');
    } finally {
      vi.useRealTimers();
    }
  });
});
