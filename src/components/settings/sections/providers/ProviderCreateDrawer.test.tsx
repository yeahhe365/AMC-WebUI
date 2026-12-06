import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { ProviderCreateDrawer } from './ProviderCreateDrawer';

describe('ProviderCreateDrawer', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  it('renders custom provider modal fields and no tabs', () => {
    const onComplete = vi.fn();
    const onClose = vi.fn();

    act(() => {
      renderer.render(<ProviderCreateDrawer onClose={onClose} onComplete={onComplete} />);
    });

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('tablist')).toBeNull();
    expect(dialog.querySelector('#provider-drawer-name')).toHaveValue('Custom Provider');
    expect(dialog.querySelector('#provider-drawer-baseurl')).toBeInTheDocument();
    expect(dialog.querySelector('#provider-drawer-apikey')).toBeInTheDocument();
    expect(dialog.querySelector('details')).not.toHaveAttribute('open');
    expect(within(dialog).getByTestId('add-provider-confirm-button')).toBeEnabled();
  });

  it('allows creating a custom provider with custom values', () => {
    const onComplete = vi.fn();
    const onClose = vi.fn();

    act(() => {
      renderer.render(<ProviderCreateDrawer onClose={onClose} onComplete={onComplete} />);
    });

    const dialog = screen.getByRole('dialog');
    const nameInput = dialog.querySelector<HTMLInputElement>('#provider-drawer-name');
    const notesInput = dialog.querySelector<HTMLInputElement>('#provider-drawer-notes');
    const urlInput = dialog.querySelector<HTMLInputElement>('#provider-drawer-baseurl');
    const keyInput = dialog.querySelector<HTMLInputElement>('#provider-drawer-apikey');
    const imageInput = dialog.querySelector<HTMLInputElement>('details input[placeholder*="http"]');
    expect(imageInput).not.toBeNull();

    act(() => {
      fireEvent.change(nameInput!, { target: { value: 'My OneAPI Proxy' } });
      fireEvent.change(notesInput!, { target: { value: 'Work Team' } });
      fireEvent.change(imageInput!, { target: { value: 'https://example.com/logo.png' } });
      fireEvent.change(urlInput!, { target: { value: 'https://oneapi.example.com/v1' } });
      fireEvent.change(keyInput!, { target: { value: 'sk-proxy-123456' } });
    });

    fireEvent.click(within(dialog).getByRole('combobox'));
    fireEvent.click(within(dialog).getByRole('option', { name: 'Anthropic' }));
    fireEvent.click(within(dialog).getByTestId('add-provider-confirm-button'));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'My OneAPI Proxy',
        baseUrl: 'https://oneapi.example.com/v1',
        apiKey: 'sk-proxy-123456',
        protocol: 'anthropic',
        templateId: 'custom-anthropic',
        icon: 'https://example.com/logo.png',
        notes: 'Work Team',
        enabled: true,
      }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles closing the modal via cancel button', () => {
    const onComplete = vi.fn();
    const onClose = vi.fn();

    act(() => {
      renderer.render(<ProviderCreateDrawer onClose={onClose} onComplete={onComplete} />);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
