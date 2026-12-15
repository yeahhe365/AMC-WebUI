import { act } from 'react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toast, useToastStore, toastSuccess, toastError, toastInfo } from '@/stores/toastStore';
import { Modal } from '@/components/shared/Modal';
import { WindowProvider } from '@/contexts/WindowContext';
import { ToastViewport } from './ToastViewport';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

describe('ToastViewport', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  const renderViewport = () => {
    act(() => {
      renderer.render(<ToastViewport />);
    });
  };

  afterEach(() => {
    act(() => {
      toast.dismiss();
      useToastStore.setState({ toasts: [] });
    });
  });

  it('keeps notifications dismissible above a modal while isolating the rest of the page', async () => {
    const closeModal = vi.fn();
    renderer.render(
      <>
        <ToastViewport />
        <Modal isOpen onClose={closeModal} ariaLabel="Settings">
          <button type="button">Edit</button>
        </Modal>
      </>,
    );
    act(() => {
      toastSuccess('Preferences saved');
    });
    const message = await screen.findByText('Preferences saved');
    expect(renderer.container).toHaveAttribute('aria-hidden', 'true');
    expect(message.closest('[aria-hidden="true"], [inert]')).toBeNull();
    const notification = message.closest<HTMLElement>('[data-sonner-toast]')!;
    const dismiss = within(notification).getByRole('button', { name: 'Dismiss notification' });
    dismiss.focus();
    fireEvent.keyDown(dismiss, { key: 'Escape' });
    expect(closeModal).not.toHaveBeenCalled();
    expect(useToastStore.getState().toasts).toHaveLength(0);
    await waitFor(() => expect(message).not.toBeInTheDocument());
  });

  it('mounts the live region in the active window', () => {
    const otherDocument = document.implementation.createHTMLDocument('secondary');
    renderer.render(
      <WindowProvider document={otherDocument}>
        <ToastViewport />
      </WindowProvider>,
    );
    expect(otherDocument.body.querySelector('[aria-live="polite"]')).not.toBeNull();
    expect(document.body.querySelector('[data-toast-viewport]')).toBeNull();
  });

  it('returns focus and resumes the remaining notifications after dismissing one in a stack', async () => {
    const closeModal = vi.fn();
    renderer.render(
      <>
        <ToastViewport />
        <Modal isOpen onClose={closeModal} ariaLabel="Settings">
          <button type="button">Edit</button>
        </Modal>
      </>,
    );
    const edit = screen.getByRole('button', { name: 'Edit' });
    edit.focus();
    act(() => {
      toastInfo('First');
      toastInfo('Second');
      toastInfo('Third');
    });
    const newest = (await screen.findByText('Third')).closest('[data-sonner-toast]');
    const list = screen.getByRole('list');
    fireEvent.keyDown(edit, { altKey: true, code: 'KeyT' });
    expect(list).toHaveFocus();
    const dismiss = within(list).getAllByRole('button', { name: 'Dismiss notification' })[1];
    dismiss.focus();
    expect(newest).toHaveAttribute('data-expanded', 'true');
    fireEvent.keyDown(dismiss, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByText('Second')).not.toBeInTheDocument());
    expect(edit).toHaveFocus();
    expect(newest).toHaveAttribute('data-expanded', 'false');
    expect(closeModal).not.toHaveBeenCalled();

    fireEvent.keyDown(edit, { altKey: true, code: 'KeyT' });
    fireEvent.keyDown(list, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(newest).not.toBeInTheDocument());
    expect(edit).toHaveFocus();
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(closeModal).not.toHaveBeenCalled();
  });

  it('renders sonner toaster container', () => {
    renderViewport();
    const section = document.body.querySelector('section[aria-live="polite"]');
    expect(section).not.toBeNull();
  });

  it('renders dispatched toasts with appropriate messages', async () => {
    renderViewport();

    act(() => {
      toastSuccess('saved successfully');
      toastError('connection exploded');
      toastInfo('informational note');
    });

    expect(await screen.findByText('saved successfully')).toBeInTheDocument();
    expect(await screen.findByText('connection exploded')).toBeInTheDocument();
    expect(await screen.findByText('informational note')).toBeInTheDocument();
  });

  it('dismisses toast when store dismissToast is called', async () => {
    renderViewport();

    let id: string | number = '';
    act(() => {
      id = useToastStore.getState().showToast('stuck around');
    });

    expect(await screen.findByText('stuck around')).toBeInTheDocument();

    act(() => {
      useToastStore.getState().dismissToast(id);
    });

    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
