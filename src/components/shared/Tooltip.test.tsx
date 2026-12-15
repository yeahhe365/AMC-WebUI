import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';
import { ToggleItem } from './ToggleItem';
import { InfoTooltip, Tooltip } from './Tooltip';

describe('Tooltip', () => {
  it('renders trigger children correctly', () => {
    render(
      <Tooltip text="Sample tooltip info">
        <button type="button">Hover me</button>
      </Tooltip>,
    );

    expect(screen.getByRole('button', { name: 'Hover me' })).toBeInTheDocument();
  });

  it('renders children directly when text is empty', () => {
    render(
      <Tooltip text="">
        <span>Direct Child</span>
      </Tooltip>,
    );

    expect(screen.getByText('Direct Child')).toBeInTheDocument();
  });

  it('renders with dark variant without crashing', () => {
    render(
      <Tooltip text="Dark tooltip info" variant="dark">
        <button type="button">Dark hover</button>
      </Tooltip>,
    );

    expect(screen.getByRole('button', { name: 'Dark hover' })).toBeInTheDocument();
  });
});

describe('InfoTooltip', () => {
  it('opens after keyboard focus scrolls into view and consumes the first Escape inside a modal', async () => {
    const close = vi.fn();
    render(
      <Modal isOpen onClose={close}>
        <button type="button">First control</button>
        <InfoTooltip label="Reading font" text="Used for chat messages" />
      </Modal>,
    );

    const help = screen.getByRole('button', { name: /Reading font/ });
    act(() => help.focus());
    fireEvent.scroll(screen.getByRole('dialog'));
    const tip = await screen.findByRole('tooltip');
    expect(help).toHaveAttribute('aria-describedby', tip.id);
    expect(help).toHaveAccessibleDescription('Used for chat messages');
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(help).toHaveFocus();
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
  });

  it('allows touch to open and dismiss a hint without changing the row switch', () => {
    const change = vi.fn();
    render(<ToggleItem checked={false} label="Sound" tooltip="Play a tone" onChange={change} />);
    const help = screen.getByRole('button', { name: /Sound/ });
    const tap = () => {
      fireEvent.pointerDown(help, { pointerType: 'touch' });
      fireEvent.pointerUp(help, { pointerType: 'touch' });
      fireEvent.click(help, { detail: 1 });
    };

    tap();
    const tip = screen.getByRole('tooltip');
    expect(tip).not.toHaveClass('pointer-events-none');
    tap();
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });
});
