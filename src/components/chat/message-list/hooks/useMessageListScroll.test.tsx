import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VirtuosoHandle } from 'react-virtuoso';
import type { ChatMessage } from '@/types';
import { useMessageListScroll } from './useMessageListScroll';
import { restoreMeasuredPosition } from './useMessageListScrollRestoration';
import { renderHook } from '@/test/render/renderer';

const createMessages = (): ChatMessage[] => [
  {
    id: 'message-1',
    role: 'user',
    content: 'First turn',
    timestamp: new Date('2026-04-15T00:00:00.000Z'),
  },
  {
    id: 'message-2',
    role: 'model',
    content: 'First response',
    timestamp: new Date('2026-04-15T00:00:01.000Z'),
  },
  {
    id: 'message-3',
    role: 'user',
    content: 'Second turn',
    timestamp: new Date('2026-04-15T00:00:02.000Z'),
  },
  {
    id: 'message-4',
    role: 'model',
    content: 'Second response',
    timestamp: new Date('2026-04-15T00:00:03.000Z'),
  },
];

const createLongThreadMessages = (count: number): ChatMessage[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `long-message-${index + 1}`,
    role: index % 2 === 0 ? 'user' : 'model',
    content: `Long thread message ${index + 1}`,
    timestamp: new Date(Date.parse('2026-04-15T00:00:00.000Z') + index * 1000),
  }));

const setElementTop = (element: Element, top: number) => {
  element.getBoundingClientRect = vi.fn(() => ({
    top,
    bottom: top + 40,
    left: 0,
    right: 100,
    width: 100,
    height: 40,
    x: 0,
    y: top,
    toJSON: () => ({}),
  }));
};

// jsdom does not implement Element.prototype.scrollTo; stub it so the
// scroller behaves like a real browser element for imperative scrolls.
const stubScrollTo = (element: HTMLElement) => {
  element.scrollTo = vi.fn();
};

const readStoredScrollSnapshot = (sessionId: string) => {
  const rawSnapshot = localStorage.getItem(`chat_scroll_pos_${sessionId}`);
  expect(rawSnapshot).not.toBeNull();
  return JSON.parse(rawSnapshot!);
};

describe('useMessageListScroll', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('syncs the scroller element, persists a visible message anchor, and respects bottom-state updates', () => {
    const setScrollContainerRef = vi.fn();
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef,
        activeSessionId: 'session-1',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 220, writable: true },
      scrollHeight: { value: 1000, writable: true },
      clientHeight: { value: 200, writable: true },
    });
    setElementTop(scroller, 100);
    stubScrollTo(scroller);

    const firstRenderedMessage = document.createElement('div');
    firstRenderedMessage.dataset.messageId = 'message-1';
    setElementTop(firstRenderedMessage, 60);
    scroller.appendChild(firstRenderedMessage);

    const visibleRenderedMessage = document.createElement('div');
    visibleRenderedMessage.dataset.messageId = 'message-3';
    setElementTop(visibleRenderedMessage, 116);
    scroller.appendChild(visibleRenderedMessage);

    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(50);
    });

    act(() => {
      result.current.handleScroll();
      vi.advanceTimersByTime(300);
      result.current.setAtBottom(false);
    });

    expect(setScrollContainerRef).toHaveBeenCalledWith(scroller);
    expect(readStoredScrollSnapshot('session-1')).toEqual({
      messageId: 'message-3',
      scrollTop: 220,
      topOffset: 16,
    });
    expect(result.current.atBottom).toBe(false);

    setElementTop(firstRenderedMessage, 72);
    act(() => {
      result.current.handleScroll();
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(readStoredScrollSnapshot('session-1')).toEqual({
      messageId: 'message-1',
      scrollTop: 220,
      topOffset: -28,
    });

    unmount();
  });

  it('persists the scroll snapshot captured before a history session switch', () => {
    let messages = [
      {
        id: 'session-a-message',
        role: 'user' as const,
        content: 'Session A',
        timestamp: new Date('2026-04-15T00:00:00.000Z'),
      },
    ];
    let activeSessionId = 'session-a';
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId,
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 220, writable: true },
      scrollHeight: { value: 1000, writable: true },
      clientHeight: { value: 200, writable: true },
    });
    setElementTop(scroller, 100);
    stubScrollTo(scroller);

    const sessionAMessage = document.createElement('div');
    sessionAMessage.dataset.messageId = 'session-a-message';
    setElementTop(sessionAMessage, 124);
    scroller.appendChild(sessionAMessage);

    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(50);
    });

    act(() => {
      result.current.handleScroll();
    });

    scroller.replaceChildren();
    const sessionBMessage = document.createElement('div');
    sessionBMessage.dataset.messageId = 'session-b-message';
    setElementTop(sessionBMessage, 180);
    scroller.appendChild(sessionBMessage);

    messages = [
      {
        id: 'session-b-message',
        role: 'user' as const,
        content: 'Session B',
        timestamp: new Date('2026-04-15T00:00:01.000Z'),
      },
    ];
    activeSessionId = 'session-b';

    act(() => {
      rerender();
      vi.advanceTimersByTime(300);
    });

    expect(readStoredScrollSnapshot('session-a')).toEqual({
      messageId: 'session-a-message',
      scrollTop: 220,
      topOffset: 24,
    });

    unmount();
  });

  it('persists a bottom snapshot instead of a visible message anchor near the bottom', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-near-bottom',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 946, writable: true },
      scrollHeight: { value: 1600, writable: true },
      clientHeight: { value: 630, writable: true },
    });
    setElementTop(scroller, 100);
    stubScrollTo(scroller);

    const visibleUserMessage = document.createElement('div');
    visibleUserMessage.dataset.messageId = 'message-3';
    setElementTop(visibleUserMessage, 124);
    scroller.appendChild(visibleUserMessage);

    const visibleModelMessage = document.createElement('div');
    visibleModelMessage.dataset.messageId = 'message-4';
    setElementTop(visibleModelMessage, 260);
    scroller.appendChild(visibleModelMessage);

    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(50);
    });

    act(() => {
      result.current.handleScroll();
      vi.advanceTimersByTime(300);
    });

    expect(readStoredScrollSnapshot('session-near-bottom')).toEqual({
      atBottom: true,
      scrollTop: 946,
    });

    unmount();
  });

  it('corrects a search hit when list measurement shifts the mounted row above the viewport', () => {
    const scroller = document.createElement('div');
    Object.defineProperties(scroller, { clientHeight: { value: 600 }, scrollHeight: { value: 4000 } });
    const row = scroller.appendChild(document.createElement('div'));
    row.dataset.messageId = 'search-hit';
    setElementTop(row, 300);
    const seek = vi.fn();
    const stop = restoreMeasuredPosition(
      window,
      scroller,
      {
        messageId: 'search-hit',
        topOffset: 80,
        getMatchPosition: () => ({ top: row.getBoundingClientRect().top + 10, minOffset: 0 }),
      },
      seek,
      vi.fn(),
    );
    vi.advanceTimersToNextFrame();
    expect(scroller.scrollTop).toBe(230);
    setElementTop(row, -60);
    vi.advanceTimersToNextFrame();
    stop();
    expect(scroller.scrollTop).toBe(100);
    expect(seek).not.toHaveBeenCalled();
  });

  it('restores long history sessions to the saved message anchor instead of an approximate scrollTop', () => {
    const longMessages = createLongThreadMessages(120);
    localStorage.setItem(
      'chat_scroll_pos_session-long-restore',
      JSON.stringify({ messageId: 'long-message-91', topOffset: 32, scrollTop: 8400 }),
    );

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: longMessages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-long-restore',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 90, align: 'start' });

    unmount();
  });

  it('seeks to the saved message before applying the offset measured in the browser', () => {
    localStorage.setItem(
      'chat_scroll_pos_session-restore',
      JSON.stringify({ messageId: 'message-3', topOffset: 18, scrollTop: 144 }),
    );

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-restore',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 2, align: 'start' });

    unmount();
  });

  it('restores saved bottom snapshots through the footer spacer', () => {
    localStorage.setItem('chat_scroll_pos_session-bottom-restore', JSON.stringify({ atBottom: true, scrollTop: 946 }));

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-bottom-restore',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 'LAST', align: 'end' });

    unmount();
  });

  it('cancels the initial restore if the reader starts scrolling during its delay', () => {
    let messages: ChatMessage[] = [];
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({ messages, setScrollContainerRef: vi.fn(), activeSessionId: 'session-reader-intent' }),
    );
    const scroller = document.createElement('div');
    stubScrollTo(scroller);
    act(() => {
      result.current.handleScrollerRef(scroller);
      messages = createMessages();
      rerender();
    });
    expect(result.current.isScrollRestored).toBe(false);

    act(() => {
      scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: -240 }));
      vi.advanceTimersByTime(100);
    });

    expect(result.current.isScrollRestored).toBe(true);
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    unmount();
  });

  it('keeps support for legacy numeric scroll restoration entries', () => {
    localStorage.setItem('chat_scroll_pos_session-legacy-restore', '144');

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-legacy-restore',
      }),
    );

    const scrollTo = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex: vi.fn(),
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).toHaveBeenCalledWith({ top: 144 });

    unmount();
  });

  it('falls back to scrollTop when a stored JSON snapshot has no message anchor', () => {
    localStorage.setItem('chat_scroll_pos_session-json-fallback', JSON.stringify({ scrollTop: 188 }));

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-json-fallback',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledWith({ top: 188 });

    unmount();
  });

  it('restores new sessions through the footer spacer by default', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-new',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 'LAST', align: 'end' });

    unmount();
  });

  it('scrolls the real scroller element to its full height when jumping to bottom', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-real-bottom',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 0, writable: true },
      scrollHeight: { value: 4200, writable: true },
      clientHeight: { value: 630, writable: true },
    });
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo;

    act(() => {
      result.current.handleScrollerRef(scroller);
    });

    act(() => {
      result.current.scrollToBottom();
    });

    expect(scrollTo).toHaveBeenCalledWith({ top: 4200, behavior: 'smooth' });

    unmount();
  });

  it('restores bottom snapshots against the real scroller height', () => {
    localStorage.setItem('chat_scroll_pos_session-bottom-real', JSON.stringify({ atBottom: true, scrollTop: 946 }));

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-bottom-real',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 946, writable: true },
      scrollHeight: { value: 4200, writable: true },
      clientHeight: { value: 630, writable: true },
    });
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo;

    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).toHaveBeenCalledWith({ top: 4200 });

    unmount();
  });

  it('re-asserts the bottom while the list height settles after a bottom jump', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-bottom-lock',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 0, writable: true },
      scrollHeight: { value: 4200, writable: true },
      clientHeight: { value: 630, writable: true },
    });
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo;

    act(() => {
      result.current.handleScrollerRef(scroller);
    });

    act(() => {
      result.current.scrollToBottom();
    });
    expect(scrollTo).toHaveBeenCalledWith({ top: 4200, behavior: 'smooth' });
    scrollTo.mockClear();

    // Virtuoso re-measures after the jump; the bottom lock corrects the drift.
    Object.defineProperty(scroller, 'scrollHeight', { value: 4400, writable: true });
    act(() => {
      result.current.handleTotalListHeightChanged();
      vi.advanceTimersByTime(900);
    });
    expect(scrollTo).toHaveBeenCalledWith({ top: 4400 });

    // The lock stops once the user scrolls away from the bottom.
    scrollTo.mockClear();
    act(() => {
      scroller.dispatchEvent(new Event('wheel'));
    });
    Object.defineProperty(scroller, 'scrollHeight', { value: 4600, writable: true });
    act(() => {
      result.current.handleTotalListHeightChanged();
      vi.advanceTimersByTime(900);
    });
    expect(scrollTo).not.toHaveBeenCalled();

    // Re-arm the lock, then move away from the bottom programmatically: the
    // upward scroll escape cancels the lock just like a wheel event.
    scrollTo.mockClear();
    Object.defineProperty(scroller, 'scrollHeight', { value: 4800, writable: true });
    Object.defineProperty(scroller, 'scrollTop', { value: 4300, writable: true });
    act(() => {
      result.current.scrollToBottom();
    });
    scrollTo.mockClear();
    Object.defineProperty(scroller, 'scrollTop', { value: 2800, writable: true });
    act(() => {
      vi.advanceTimersByTime(250);
      scroller.dispatchEvent(new Event('scroll'));
    });
    Object.defineProperty(scroller, 'scrollHeight', { value: 5000, writable: true });
    act(() => {
      result.current.handleTotalListHeightChanged();
      vi.advanceTimersByTime(900);
    });
    expect(scrollTo).not.toHaveBeenCalled();

    unmount();
  });

  it('cancels pending scroll restoration when the hook unmounts', () => {
    localStorage.setItem('chat_scroll_pos_session-restore', '144');

    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-restore',
      }),
    );

    const scrollTo = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex: vi.fn(),
    } as unknown as VirtuosoHandle;

    unmount();

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('follows a taller composer after the bottom lock expires only for a reader at the end', () => {
    let chatInputHeight = 110;
    const messages = createMessages();
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({ messages, setScrollContainerRef: vi.fn(), activeSessionId: 'draft', chatInputHeight }),
    );
    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollHeight: { get: () => 1100 + Math.ceil(chatInputHeight) },
      clientHeight: { value: 600 },
    });
    stubScrollTo(scroller);
    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(9000);
    });

    const resizeComposer = (height: number) => {
      chatInputHeight = height;
      act(() => rerender());
      act(() => {
        vi.advanceTimersToNextFrame();
      });
    };
    scroller.scrollTop = 610;
    resizeComposer(212.5);
    expect(scroller.scrollTop).toBe(713);

    // A small manual scroll still falls within Virtuoso's 40px at-bottom threshold.
    scroller.scrollTop -= 18;
    resizeComposer(260);
    expect(scroller.scrollTop).toBe(695);
    unmount();
  });

  it('waits for Virtuoso to commit the new row heights when restoring the bottom after a preview resize', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({ messages: createMessages(), setScrollContainerRef: vi.fn(), activeSessionId: 'preview' }),
    );
    const scroller = document.createElement('div');
    const row = document.createElement('div');
    row.dataset.messageId = 'message-4';
    scroller.append(row);
    const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
    const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
    let height = 1600;
    Object.defineProperties(scroller, {
      scrollHeight: { get: () => height },
      clientHeight: { value: 600 },
    });
    document.body.append(scroller);
    const scrollToIndex = vi.fn();
    result.current.virtuosoRef.current = { scrollToIndex } as unknown as VirtuosoHandle;

    try {
      act(() => {
        result.current.handleScrollerRef(scroller);
        vi.advanceTimersByTime(50);
      });
      scroller.scrollTop = 1000;
      const position = result.current.captureReadingPosition();
      scrollToIndex.mockClear();
      act(() => {
        position?.restore();
        // The old rows still contribute to scrollHeight during the height callback.
        height = 2100;
        result.current.handleTotalListHeightChanged();
      });
      expect(scrollToIndex).toHaveBeenCalledWith({ index: 'LAST', align: 'end', behavior: 'auto' });
      expect(observe).toHaveBeenCalledWith(row);
      expect(scroller.scrollTop).toBe(1000);

      height = 1640;
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(scroller.scrollTop).toBeGreaterThanOrEqual(1040);
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(scrollToIndex).toHaveBeenCalledTimes(1);
    } finally {
      unmount();
      scroller.remove();
    }
  });

  it('corrects a late Markdown resize without issuing another index seek and releases on user scroll', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-late-markdown',
      }),
    );
    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollHeight: { value: 1200, writable: true },
      clientHeight: { value: 600 },
    });
    document.body.append(scroller);
    const scrollToIndex = vi.fn();
    result.current.virtuosoRef.current = { scrollToIndex } as unknown as VirtuosoHandle;

    try {
      act(() => {
        result.current.handleScrollerRef(scroller);
        vi.advanceTimersByTime(50);
      });
      scroller.scrollTop = 600;
      Object.defineProperty(scroller, 'scrollHeight', { value: 1350 });
      act(() => result.current.handleTotalListHeightChanged());
      expect(scroller.scrollTop).toBeGreaterThanOrEqual(750);

      act(() => {
        scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: -400 }));
        scroller.scrollTop = 350;
        result.current.handleTotalListHeightChanged();
        vi.advanceTimersByTime(300);
      });
      expect(scroller.scrollTop).toBe(350);
      expect(scrollToIndex).toHaveBeenCalledTimes(1);
    } finally {
      unmount();
      scroller.remove();
    }
  });

  it('does not let a pending new-turn anchor pull the view upward after navigating to a turn', () => {
    let messages = [createMessages()[0]];
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-bottom-anchor-cancel',
      }),
    );

    const scrollTo = vi.fn();
    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo,
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });

    scrollTo.mockClear();

    messages = [createMessages()[0], createMessages()[1]];

    act(() => {
      rerender();
    });

    act(() => {
      result.current.scrollToTurn({
        turn: 2,
        messageIndex: 1,
        messageId: 'message-2',
        prompt: 'Second question',
        response: '',
      });
      vi.advanceTimersByTime(50);
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollToIndex).toHaveBeenCalledWith({
      index: 1,
      align: 'start',
      behavior: 'smooth',
    });

    unmount();
  });

  it('anchors newly appended model turns in the same restored session', () => {
    let messages = createMessages().slice(0, 2);
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-new-model-turn',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });
    scrollToIndex.mockClear();

    messages = [
      ...messages,
      {
        id: 'message-3',
        role: 'user',
        content: 'Second turn',
        timestamp: new Date('2026-04-15T00:00:02.000Z'),
      },
      {
        id: 'message-4',
        role: 'model',
        content: '',
        timestamp: new Date('2026-04-15T00:00:03.000Z'),
      },
    ];

    act(() => {
      rerender();
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).toHaveBeenCalledWith({
      index: 3,
      align: 'start',
      behavior: 'smooth',
    });

    unmount();
  });

  it('does not anchor newly appended turns while the user is reading history', () => {
    let messages = createMessages().slice(0, 2);
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-reading-history',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });
    scrollToIndex.mockClear();

    // User scrolled away from the bottom to read history.
    act(() => {
      result.current.setAtBottom(false);
    });

    messages = [
      ...messages,
      {
        id: 'message-3',
        role: 'user',
        content: 'Second turn',
        timestamp: new Date('2026-04-15T00:00:02.000Z'),
      },
      {
        id: 'message-4',
        role: 'model',
        content: '',
        timestamp: new Date('2026-04-15T00:00:03.000Z'),
      },
    ];

    act(() => {
      rerender();
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).not.toHaveBeenCalled();

    unmount();
  });

  it('re-anchors newly appended turns once the user returns to the bottom', () => {
    let messages = createMessages().slice(0, 2);
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-back-to-bottom',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });
    scrollToIndex.mockClear();

    // New turn arrives while reading history: not anchored.
    act(() => {
      result.current.setAtBottom(false);
    });
    messages = [
      ...messages,
      {
        id: 'message-3',
        role: 'user',
        content: 'Second turn',
        timestamp: new Date('2026-04-15T00:00:02.000Z'),
      },
      {
        id: 'message-4',
        role: 'model',
        content: '',
        timestamp: new Date('2026-04-15T00:00:03.000Z'),
      },
    ];
    act(() => {
      rerender();
      vi.advanceTimersByTime(50);
    });
    expect(scrollToIndex).not.toHaveBeenCalled();

    // User returns to the bottom; a later appended turn is anchored again.
    scrollToIndex.mockClear();
    act(() => {
      result.current.setAtBottom(true);
    });
    messages = [
      ...messages,
      {
        id: 'message-5',
        role: 'user',
        content: 'Third turn',
        timestamp: new Date('2026-04-15T00:00:04.000Z'),
      },
      {
        id: 'message-6',
        role: 'model',
        content: 'Third response',
        timestamp: new Date('2026-04-15T00:00:05.000Z'),
      },
    ];
    act(() => {
      rerender();
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).toHaveBeenCalledWith({
      index: 5,
      align: 'start',
      behavior: 'smooth',
    });

    unmount();
  });

  it('cancels a pending new-turn anchor when the user scrolls away during the debounce', () => {
    let messages = createMessages().slice(0, 2);
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-anchor-debounce-cancel',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });
    scrollToIndex.mockClear();

    // New turn arrives while at the bottom: the 50ms anchor is scheduled.
    messages = [
      ...messages,
      {
        id: 'message-3',
        role: 'user',
        content: 'Second turn',
        timestamp: new Date('2026-04-15T00:00:02.000Z'),
      },
      {
        id: 'message-4',
        role: 'model',
        content: '',
        timestamp: new Date('2026-04-15T00:00:03.000Z'),
      },
    ];
    act(() => {
      rerender();
    });

    // User scrolls away before the timer fires.
    act(() => {
      result.current.setAtBottom(false);
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).not.toHaveBeenCalled();

    unmount();
  });

  it('keeps the current streaming message in place when only its content changes', () => {
    let messages = createMessages();
    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-stream-content',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      vi.advanceTimersByTime(50);
    });
    scrollToIndex.mockClear();

    messages = messages.map((message) =>
      message.id === 'message-4' ? { ...message, content: `${message.content}\nstreamed token` } : message,
    );

    act(() => {
      rerender();
      vi.advanceTimersByTime(50);
    });

    expect(scrollToIndex).not.toHaveBeenCalled();

    unmount();
  });

  it('does not recalculate bottom-state during scroll handling', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-bottom-state',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollTop: { value: 700, writable: true },
      scrollHeight: { value: 1000, writable: true },
      clientHeight: { value: 200, writable: true },
    });
    stubScrollTo(scroller);

    act(() => {
      result.current.handleScrollerRef(scroller);
      vi.advanceTimersByTime(50);
      result.current.setAtBottom(false);
    });

    act(() => {
      result.current.handleScroll();
      vi.advanceTimersByTime(300);
    });

    expect(result.current.atBottom).toBe(false);

    unmount();
  });

  it('scrolls directly to the target turn using scrollToTurn', () => {
    const { result, unmount } = renderHook(() =>
      useMessageListScroll({
        messages: createMessages(),
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-scroll-to-turn',
      }),
    );

    const scrollToIndex = vi.fn();
    const virtuosoRef = result.current.virtuosoRef as unknown as { current: VirtuosoHandle | null };
    virtuosoRef.current = {
      scrollTo: vi.fn(),
      scrollToIndex,
    } as unknown as VirtuosoHandle;

    act(() => {
      result.current.scrollToTurn({
        turn: 2,
        messageIndex: 2,
        messageId: 'message-3',
        prompt: 'Second question',
        response: 'Second response',
      });
    });

    expect(scrollToIndex).toHaveBeenCalledWith({
      index: 2,
      align: 'start',
      behavior: 'smooth',
    });

    unmount();
  });

  it('re-asserts bottom lock and real bottom scroll when model stream finishes while at bottom', () => {
    let messages = [
      createMessages()[0],
      {
        id: 'msg-model-stream',
        role: 'model' as const,
        content: 'Streaming chunk...',
        isLoading: true,
        timestamp: new Date('2026-05-08T00:01:00.000Z'),
      },
    ];

    const { result, rerender, unmount } = renderHook(() =>
      useMessageListScroll({
        messages,
        setScrollContainerRef: vi.fn(),
        activeSessionId: 'session-stream-end-bottom-lock',
      }),
    );

    const scroller = document.createElement('div');
    Object.defineProperties(scroller, {
      scrollHeight: { value: 3000, writable: true },
      clientHeight: { value: 800, writable: true },
      scrollTop: { value: 2200, writable: true },
    });
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo;

    act(() => {
      result.current.handleScrollerRef(scroller);
    });

    // Complete the model message stream
    messages = [
      messages[0],
      {
        ...messages[1],
        content: 'Streaming completed final text',
        isLoading: false,
      },
    ];

    act(() => {
      rerender();
    });

    expect(scrollTo).toHaveBeenCalledWith({ top: 3000 });

    unmount();
  });
});
