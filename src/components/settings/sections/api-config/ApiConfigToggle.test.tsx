import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { ApiConfigToggle } from './ApiConfigToggle';

describe('ApiConfigToggle', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('exposes the row as a keyboard-operable switch', () => {
    const setUseCustomApiConfig = vi.fn();

    act(() => {
      renderer.root.render(
        <ApiConfigToggle useCustomApiConfig={false} setUseCustomApiConfig={setUseCustomApiConfig} hasEnvKey={true} />,
      );
    });

    const row = renderer.container.querySelector<HTMLElement>('[role="switch"]');
    expect(row).not.toBeNull();
    expect(row?.tagName).toBe('BUTTON');
    expect(row?.getAttribute('type')).toBe('button');
    expect(row?.getAttribute('aria-checked')).toBe('false');
    expect(renderer.container.querySelectorAll('[role="switch"]')).toHaveLength(1);

    act(() => {
      row?.click();
    });

    expect(setUseCustomApiConfig).toHaveBeenCalledWith(true);
  });

  it('shows the server key source separately from the custom switch', () => {
    act(() => {
      renderer.root.render(
        <ApiConfigToggle
          useCustomApiConfig={false}
          setUseCustomApiConfig={vi.fn()}
          hasEnvKey={false}
          serverManagedApi={true}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Server-managed API key');
    expect(renderer.container.querySelector('[role="switch"]')?.textContent).not.toContain('Server-managed API key');
  });

  it('shows the server key source when custom settings have no browser key', () => {
    act(() => {
      renderer.root.render(
        <ApiConfigToggle
          useCustomApiConfig={true}
          setUseCustomApiConfig={vi.fn()}
          hasEnvKey={false}
          serverManagedApi={true}
          hasCustomKey={false}
        />,
      );
    });

    expect(renderer.container.textContent).toContain('Server-managed API key');
  });

  it('identifies the browser key when it overrides the server key', () => {
    act(() => {
      renderer.root.render(
        <ApiConfigToggle
          useCustomApiConfig={true}
          setUseCustomApiConfig={vi.fn()}
          hasEnvKey={false}
          serverManagedApi={true}
          hasCustomKey={true}
        />,
      );
    });

    expect(renderer.container.textContent).not.toContain('Server-managed API key');
    expect(renderer.container.textContent).toContain('Browser API key');
  });
});
