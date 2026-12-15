import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { createChatSettings } from '@/test/data/factories';
import type { SavedChatSession } from '@/types';
import { SessionItem } from './SessionItem';
import { useChatStore } from '@/stores/chatStore';

const makeBlankSession = (id = 'blank-1'): SavedChatSession => ({
  id,
  title: 'New Chat',
  titleSource: 'default',
  timestamp: Date.now(),
  messages: [],
  settings: createChatSettings(),
  blank: true,
});

describe('SessionItem blank draft placeholder', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  beforeEach(() => {
    useChatStore.setState({
      activeSessionId: null,
      activeMessages: [],
    });
  });

  it('labels blank sessions and hides their timestamp, actions, and rename entry', () => {
    const handleStartEdit = vi.fn();
    const session = makeBlankSession();

    act(() => {
      renderer.render(<SessionItem session={session} handleStartEdit={handleStartEdit} />);
    });

    // 1. Relative time is hidden
    expect(renderer.container.querySelector('[data-testid="session-relative-time"]')).toBeNull();

    // 2. Trailing action buttons (pin, more options) are not rendered
    expect(renderer.container.querySelector('button[title="Pin"]')).toBeNull();
    expect(renderer.container.querySelector('button[title="More options"]')).toBeNull();

    const link = renderer.container.querySelector('a');
    expect(link?.textContent).toBe('Empty chat');

    // 4. Double click does NOT trigger rename
    if (link) {
      fireEvent.doubleClick(link);
    }
    expect(handleStartEdit).not.toHaveBeenCalled();
  });

  it('restores the default title, relative time, actions, and rename once a message is sent', () => {
    const handleStartEdit = vi.fn();
    const session = makeBlankSession('active-blank');

    const message = { id: 'msg-1', role: 'user' as const, content: 'Hello world', timestamp: new Date() };
    useChatStore.setState({
      activeSessionId: session.id,
      activeMessages: [{ ...message, isInternalToolMessage: true }],
    });

    act(() => {
      renderer.render(
        <SessionItem session={session} handleStartEdit={handleStartEdit} activeSessionId="active-blank" />,
      );
    });
    expect(renderer.container.querySelector('a')?.textContent).toBe('Empty chat');

    act(() => useChatStore.setState({ activeMessages: [message] }));

    // 1. Relative time is visible
    expect(renderer.container.querySelector('[data-testid="session-relative-time"]')).not.toBeNull();

    // 2. Trailing action buttons are present
    expect(renderer.container.querySelector('button[title="Pin"]')).not.toBeNull();
    expect(renderer.container.querySelector('button[title="Session options"]')).not.toBeNull();

    const link = renderer.container.querySelector('a');
    expect(link?.textContent).toBe('New Chat');

    // 4. Double click triggers rename
    if (link) {
      fireEvent.doubleClick(link);
    }
    expect(handleStartEdit).toHaveBeenCalledWith(session);
  });
});
