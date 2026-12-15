import { act } from 'react';
import { renderWithProviders, setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { APP_ASSISTANT_AVATAR_URL } from '@/constants/assets';
import { MessageActions } from './MessageActions';
import type { ChatMessage } from '@/types';
import { useChatStore } from '@/stores/chatStore';

const copyToClipboard = vi.fn().mockResolvedValue(true);
vi.mock('@/hooks/ui/useCopyToClipboard', () => ({
  useCopyToClipboard: () => ({ isCopied: false, copyToClipboard }),
}));

describe('MessageActions', () => {
  const renderer = setupTestRenderer();

  const message: ChatMessage = {
    id: 'message-1',
    role: 'model',
    content: 'Hello from the model',
    timestamp: new Date('2026-04-13T00:00:00.000Z'),
  };

  afterEach(() => {
    vi.clearAllMocks();
  });

  const renderMessageActions = (overrides: Partial<React.ComponentProps<typeof MessageActions>> = {}) => {
    renderer.root.render(
      <MessageActions
        message={message}
        sessionTitle="Session"
        messageIndex={0}
        isGrouped={false}
        onEditMessage={() => {}}
        onDeleteMessage={() => {}}
        onRetryMessage={() => {}}
        onContinueGeneration={() => {}}
        onForkMessage={() => {}}
        themeId="pearl"
        {...overrides}
      />,
    );
  };

  it('does not render a read-aloud action for model messages', () => {
    act(() => {
      renderMessageActions();
    });

    expect(renderer.container.querySelector('[aria-label="Read message aloud"]')).not.toBeInTheDocument();
  });

  it('shows only copy and the overflow trigger directly on a completed reply', () => {
    act(() => {
      renderMessageActions();
    });

    const actions = within(renderer.container.querySelector<HTMLElement>('.message-actions')!);
    expect(actions.getAllByRole('button')).toHaveLength(2);
    expect(actions.getByRole('button', { name: 'Copy content' })).toBeVisible();
    const more = actions.getByRole('button', { name: 'More message actions' });
    expect(more).toBeVisible();
    expect(more.className).not.toContain('scale');
  });

  it('copies readable OpenUI replies while preserving ordinary Markdown and invalid source', async () => {
    const content = '**Before**\n~~~openui-lang\nroot = Answer([Metric("Space", "4 GB")])\n~~~\nAfter';
    const invalid = content.replace('Metric', 'Unknown');
    const quoted = '> ~~~openui-lang\n> root = Answer([Text("Ready")], "Status")\n> ~~~';
    const example = ['~~~~markdown', quoted, '~~~~'].join('\n');
    for (const [responseFormat, source, expected] of [
      ['markdown', content, content],
      ['live-ui', content, '**Before**\nSpace — 4 GB\nAfter'],
      ['live-ui', quoted, '> Status\n>\n> Ready'],
      ['live-ui', '~~~openui-lang\nroot = Answer([Text("Done")])', 'Done'],
      ['live-ui', example, example],
      ['live-ui', invalid, invalid],
    ] as const) {
      act(() => renderMessageActions({ message: { ...message, content: source, responseFormat } }));
      fireEvent.click(screen.getByRole('button', { name: 'Copy content' }));
      await waitFor(() => expect(copyToClipboard).toHaveBeenLastCalledWith(expected));
    }
  });

  it('keeps generation and management actions in the overflow menu', () => {
    const handleContinueGeneration = vi.fn();
    const handleForkMessage = vi.fn();

    act(() => {
      renderMessageActions({
        onContinueGeneration: handleContinueGeneration,
        onForkMessage: handleForkMessage,
      });
    });

    const more = screen.getByRole('button', { name: 'More message actions' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    const menu = screen.getByRole('menu');
    const actions = within(menu);
    const forkItem = actions.getByRole('menuitem', { name: 'Fork from here' });
    expect(forkItem.querySelector('svg')).toHaveAttribute('viewBox', '0 0 16 16');
    expect(actions.queryByRole('menuitem', { name: 'Visualize with Live Artifacts' })).not.toBeInTheDocument();
    expect(actions.getByRole('menuitem', { name: 'Retry' })).toBeVisible();
    expect(actions.getByRole('menuitem', { name: 'Export' })).toBeVisible();
    expect(actions.getByRole('menuitem', { name: 'Delete' })).toBeVisible();

    fireEvent.click(forkItem);
    expect(handleForkMessage).toHaveBeenCalledWith('message-1');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(more);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Continue Generating' }));
    expect(handleContinueGeneration).toHaveBeenCalledWith('message-1');
  });

  it('listens for overflow menu dismissal in the provided document', () => {
    const iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    const pipDocument = iframe.contentDocument!;
    const pipWindow = iframe.contentWindow!;
    pipWindow.matchMedia = window.matchMedia;
    const pipContainer = pipDocument.createElement('div');
    pipDocument.body.appendChild(pipContainer);
    const pipRenderer = renderWithProviders(
      <MessageActions
        message={message}
        sessionTitle="Session"
        messageIndex={0}
        isGrouped={false}
        onEditMessage={() => {}}
        onDeleteMessage={() => {}}
        onRetryMessage={() => {}}
        onContinueGeneration={() => {}}
        onForkMessage={() => {}}
        themeId="pearl"
      />,
      {
        window: pipWindow,
        document: pipDocument,
        container: pipContainer,
        baseElement: pipDocument.body,
      },
    );

    const more = pipRenderer.getByRole('button', { name: 'More message actions' });
    fireEvent.click(more);
    const menu = pipRenderer.getByRole('menu');
    expect(menu.ownerDocument).toBe(pipDocument);

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(pipRenderer.queryByRole('menu')).not.toBeInTheDocument();
    iframe.remove();
  });

  it('uses the custom assistant avatar image for model messages only', () => {
    const userMessage: ChatMessage = {
      ...message,
      id: 'message-2',
      role: 'user',
      content: 'Hello from the user',
    };

    act(() => {
      renderer.root.render(
        <>
          <MessageActions
            message={message}
            sessionTitle="Session"
            messageIndex={0}
            isGrouped={false}
            onEditMessage={() => {}}
            onDeleteMessage={() => {}}
            onRetryMessage={() => {}}
            onContinueGeneration={() => {}}
            onForkMessage={() => {}}
            themeId="pearl"
          />
          <MessageActions
            message={userMessage}
            sessionTitle="Session"
            messageIndex={1}
            isGrouped={false}
            onEditMessage={() => {}}
            onDeleteMessage={() => {}}
            onRetryMessage={() => {}}
            onContinueGeneration={() => {}}
            onForkMessage={() => {}}
            themeId="pearl"
          />
        </>,
      );
    });

    const assistantAvatar = renderer.container.querySelector<HTMLImageElement>('img[alt="Assistant avatar"]');

    expect(assistantAvatar).toBeInTheDocument();
    expect(assistantAvatar?.getAttribute('src')).toBe(APP_ASSISTANT_AVATAR_URL);
    expect(assistantAvatar?.className).toContain('object-contain');
    expect(assistantAvatar?.className).not.toContain('rounded-full');
    expect(renderer.container.querySelectorAll('img[alt="Assistant avatar"]')).toHaveLength(1);
  });

  it('exposes message avatars as keyboard-focusable edit buttons', () => {
    const onEditMessage = vi.fn();

    act(() => {
      renderMessageActions({ onEditMessage });
    });

    const avatarButton = renderer.container.querySelector<HTMLButtonElement>('button[aria-label="Edit"]');
    expect(avatarButton).not.toBeNull();
    expect(avatarButton?.querySelector('img[alt="Assistant avatar"]')).not.toBeNull();

    act(() => {
      avatarButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onEditMessage).toHaveBeenCalledWith('message-1', 'update');
  });

  it('keeps save-only editing separate from regeneration for grouped user messages', () => {
    const onEditMessage = vi.fn();
    act(() => {
      renderMessageActions({ message: { ...message, role: 'user' }, isGrouped: true, onEditMessage });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit (save only)' }));
    expect(onEditMessage).toHaveBeenLastCalledWith(message.id, 'update');
    fireEvent.click(screen.getByRole('button', { name: 'More message actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit and regenerate' }));
    expect(onEditMessage).toHaveBeenLastCalledWith(message.id, 'resend');
  });

  it('hides continue generation action for audio messages, empty text, or image/tts models', () => {
    // 1. Audio message
    act(() => {
      renderMessageActions({
        message: {
          ...message,
          content: '',
          audioSrc: 'blob:http://localhost/audio-1',
        },
      });
    });
    const more = screen.getByRole('button', { name: 'More message actions' });
    fireEvent.click(more);
    expect(screen.queryByRole('menuitem', { name: 'Continue Generating' })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    act(() => {
      useChatStore.setState({
        activeSessionId: 'sess-img',
        savedSessions: [
          {
            id: 'sess-img',
            title: 'Image Test',
            messages: [],
            settings: {
              modelId: 'imagen-3.0-generate-002',
            },
          } as any,
        ],
      });
      renderMessageActions({ message: { ...message, content: 'Generated image' } });
    });

    fireEvent.click(more);
    expect(screen.getByRole('menu')).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: 'Continue Generating' })).not.toBeInTheDocument();
  });
});
