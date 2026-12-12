import { act } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render/providerRenderer';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './Dialog';

describe('Dialog primitive', () => {
  it('opens and closes via trigger and close button', () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <button type="button">Open Settings</button>
        </DialogTrigger>
        <DialogContent closeLabel="Close">
          <DialogHeader>
            <DialogTitle>Settings Modal</DialogTitle>
            <DialogDescription>Adjust your preferences.</DialogDescription>
          </DialogHeader>
          <div>Dialog Body</div>
          <DialogFooter>
            <DialogClose asChild>
              <button type="button">Done</button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.queryByText('Settings Modal')).toBeNull();

    const trigger = screen.getByText('Open Settings');
    act(() => {
      fireEvent.click(trigger);
    });

    expect(screen.getByText('Settings Modal')).not.toBeNull();
    expect(screen.getByText('Adjust your preferences.')).not.toBeNull();
    expect(screen.getByText('Dialog Body')).not.toBeNull();

    const closeBtn = screen.getByText('Done');
    act(() => {
      fireEvent.click(closeBtn);
    });

    expect(screen.queryByText('Settings Modal')).toBeNull();
  });

  it('closes when pressing Escape key', () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent closeLabel="Close">
          <DialogHeader>
            <DialogTitle>Escape Test</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByText('Escape Test')).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('mounts in the document the window context points at, not the main one', () => {
    // Document Picture-in-Picture hands the app a second document; a dialog
    // opened from there must land in it, or its Esc/focus handling is
    // attached to a window the user is not looking at.
    const pipDocument = document.implementation.createHTMLDocument('pip');

    renderWithProviders(
      <Dialog open>
        <DialogContent closeLabel="Close">
          <DialogTitle>Rename chat</DialogTitle>
          <DialogDescription>Pick a new name.</DialogDescription>
        </DialogContent>
      </Dialog>,
      { document: pipDocument },
    );

    expect(pipDocument.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });
});
