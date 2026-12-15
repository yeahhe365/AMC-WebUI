import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatPreview } from './ChatPreview';

vi.mock('@/components/message/blocks/OpenUiAnswerBlock', () => ({
  OpenUiVisualPreview: () => <div>Preview content</div>,
}));

async function openPreview(width: number) {
  const { container } = render(
    <div className="chat-message-list-scroller" tabIndex={0}>
      <button type="button">Preview</button>
    </div>,
  );
  if (!(container instanceof HTMLDivElement)) throw new Error('Expected a div as the preview host.');
  Object.defineProperty(container, 'clientWidth', { value: width });
  const trigger = screen.getByRole('button');
  const scroller = trigger.parentElement!;
  trigger.focus();
  const preview = render(
    <ChatPreview
      request={{ kind: 'openui', part: 'Comparison', value: {} }}
      trigger={trigger}
      containerRef={{ current: container }}
      onClose={() => preview.unmount()}
    />,
  );

  await screen.findByText('Preview content');
  const panel = screen.getByRole(width >= 1024 ? 'complementary' : 'dialog');
  expect(panel.contains(document.activeElement)).toBe(true);
  return { trigger, scroller, panel };
}

describe('OpenUI preview focus', () => {
  it.each([1280, 390])('returns to the transcript when the trigger is virtualized at %ipx', async (width) => {
    const { trigger, scroller, panel } = await openPreview(width);
    trigger.remove();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(panel).not.toBeInTheDocument();
    await waitFor(() => expect(scroller).toHaveFocus());
  });

  it('recovers focus if the wider rows displace the trigger after closing the dock', async () => {
    const { trigger, scroller } = await openPreview(1280);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    // Chromium fires blur before detaching a focused element. JSDOM only detaches it.
    trigger.blur();
    trigger.remove();
    await waitFor(() => expect(scroller).toHaveFocus());
  });

  it('respects an explicit focus change during reflow', async () => {
    const { trigger } = await openPreview(1280);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    const { getByRole } = render(<textarea />);
    const composer = getByRole('textbox');
    composer.focus();
    trigger.remove();
    await Promise.resolve();
    expect(composer).toHaveFocus();
  });
});
