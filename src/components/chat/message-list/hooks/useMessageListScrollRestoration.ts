import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import type { ChatMessage } from '@/types';
import { useWindowContext } from '@/contexts/WindowContext';
import { readPersistentStorageItem, writePersistentStorageItem } from '@/stores/persistentStorage';
import {
  createScrollSnapshot,
  getRenderedMessageRows,
  getScrollStorageKey,
  listenForScrollIntent,
  parseStoredScrollSnapshot,
  RESTORE_SCROLL_DELAY_MS,
} from './messageScrollSnapshot';

const SAVE_DELAY_MS = 300;
const RESTORE_SETTLE_MS = 200;
const RESTORE_TIMEOUT_MS = 10000;
const INITIAL_BOTTOM_INDEX = { index: 'LAST', align: 'end' } as const;

type ScrollTarget = {
  messageId: string;
  topOffset: number;
  getMatchPosition?: () => { top: number; minOffset: number } | undefined;
};

export const restoreMeasuredPosition = (
  view: Window,
  scroller: HTMLElement,
  target: ScrollTarget,
  seekMessage: () => void,
  onComplete: () => void,
) => {
  const start = view.performance.now();
  let nextSeek = start;
  let alignedSince: number | undefined;
  let previousMaxScrollTop: number | undefined;
  let measuredSearchRow: HTMLElement | undefined;
  let frame = 0;

  const align = (now: number) => {
    const renderedRows = getRenderedMessageRows(scroller);
    const anchor = renderedRows.find((row) => row.dataset.messageId === target.messageId);
    const bounds = anchor?.getBoundingClientRect();
    const viewportTop = scroller.getBoundingClientRect().top;
    const viewportHeight = scroller.clientHeight;
    const maxScrollTop = Math.max(0, scroller.scrollHeight - viewportHeight);
    const listResized = previousMaxScrollTop !== maxScrollTop;
    previousMaxScrollTop = maxScrollTop;
    // 锚点上方的占位行升级为真实高度会推移锚点位置，完成前必须等它们渲染完
    const anchorRowIndex = anchor ? renderedRows.indexOf(anchor) : -1;
    const hasPendingAbove =
      anchorRowIndex >= 0 &&
      renderedRows.slice(0, anchorRowIndex + 1).some((row) => row.querySelector('[data-export-pending="true"]'));
    // Virtuoso may move a long row just outside the viewport after it measures
    // adjacent messages. Keep adjusting from the range instead of restarting at the row top.
    const visible = bounds && bounds.bottom > viewportTop && bounds.top < viewportTop + viewportHeight;
    if (visible && target.getMatchPosition) measuredSearchRow = anchor;
    if (bounds && bounds.height > 0 && (visible || anchor === measuredSearchRow)) {
      const match = target.getMatchPosition?.();
      const matchTop = match?.top ?? bounds.top;
      const offset = match ? Math.max(target.topOffset, match.minOffset) : target.topOffset;
      const savedOffset = Math.max(1 - bounds.height, Math.min(viewportHeight - 1, offset));
      const desiredTop = Math.max(0, Math.min(maxScrollTop, scroller.scrollTop + matchTop - viewportTop - savedOffset));
      if (Math.abs(scroller.scrollTop - desiredTop) > 1) {
        scroller.scrollTop = desiredTop;
        alignedSince = undefined;
      } else if (listResized || hasPendingAbove) {
        alignedSince = undefined;
      } else {
        alignedSince ??= now;
      }
    } else {
      alignedSince = undefined;
      if (now >= nextSeek) {
        nextSeek = now + RESTORE_SETTLE_MS;
        seekMessage();
      }
    }
    if ((alignedSince !== undefined && now - alignedSince >= RESTORE_SETTLE_MS) || now - start >= RESTORE_TIMEOUT_MS) {
      onComplete();
      return;
    }
    frame = view.requestAnimationFrame(align);
  };

  frame = view.requestAnimationFrame(align);
  return () => view.cancelAnimationFrame(frame);
};

interface UseMessageListScrollRestorationOptions {
  activeSessionId: string | null;
  messages: ChatMessage[];
  scrollerRef: RefObject<HTMLElement | null>;
  virtuosoRef: RefObject<VirtuosoHandle | null>;
  scrollToRealBottom: (behavior?: 'auto' | 'smooth', source?: 'layout') => void;
}

export const useMessageListScrollRestoration = ({
  activeSessionId,
  messages,
  scrollerRef,
  virtuosoRef,
  scrollToRealBottom,
}: UseMessageListScrollRestorationOptions) => {
  const { document: targetDocument, window: targetWindow } = useWindowContext();
  const pendingWriteRef = useRef<{ sessionId: string; json: string; timer: number; chases?: number } | null>(null);
  const userAnchorRef = useRef<{ sessionId: string; json: string } | null>(null);
  const lastWrittenRef = useRef<{ sessionId: string; json: string } | null>(null);
  const pendingRestoreRef = useRef<{ sessionId: string; dispose: () => void } | null>(null);
  const stopLayoutRestoreRef = useRef<(() => void) | null>(null);
  const lastRestoredSessionIdRef = useRef<string | null>(null);
  // 程序化定位（初始回到底部、Virtuoso 测量修正）途中的滚动事件不算阅读位置，
  // 只有真实用户滚动意图之后的捕获才能成为可恢复的阅读锚点。
  const userScrollIntentRef = useRef(false);
  const [restoredSessionId, setRestoredSessionId] = useState<string | null>(null);
  const savedSnapshot = useMemo(
    () =>
      activeSessionId
        ? parseStoredScrollSnapshot(readPersistentStorageItem(getScrollStorageKey(activeSessionId)))
        : null,
    [activeSessionId],
  );
  const savedAnchor =
    savedSnapshot && typeof savedSnapshot !== 'number' && 'messageId' in savedSnapshot ? savedSnapshot : null;
  const anchorIndex = useMemo(
    () => (savedAnchor ? messages.findIndex((message) => message.id === savedAnchor.messageId) : -1),
    [messages, savedAnchor],
  );
  const restoreAtBottom = savedSnapshot === null || (typeof savedSnapshot !== 'number' && 'atBottom' in savedSnapshot);

  const flushScrollSnapshot = useCallback(() => {
    const pending = pendingWriteRef.current;
    if (pending) {
      pendingWriteRef.current = null;
      targetWindow.clearTimeout(pending.timer);
    }
    // 无 pending 时仅页隐/隐藏路径在会话已恢复后调用：布局可能在最后一次定时写入后
    // 才沉降（如占位行升级完成），仍需按当前布局补写最新锚点。
    const sessionId = pending?.sessionId ?? lastRestoredSessionIdRef.current;
    if (!sessionId) return;
    let json = pending?.json;
    // 写入时按当前布局重新捕获锚点：滚动期间虚拟列表的占位行会升级为真实高度，
    // 事件时刻捕获的锚点可能指向错误的可见行；跨会话的旧 pending 不重新捕获。
    if (lastRestoredSessionIdRef.current === sessionId && (!pending || pending.sessionId === sessionId)) {
      const container = scrollerRef.current;
      const snapshot = container ? createScrollSnapshot(container) : null;
      if (snapshot && 'messageId' in snapshot) {
        json = JSON.stringify(snapshot);
        if (userScrollIntentRef.current) userAnchorRef.current = { sessionId, json };
      } else if (snapshot && 'atBottom' in snapshot && userAnchorRef.current?.sessionId === sessionId) {
        json = userAnchorRef.current.json;
      }
    }
    if (!json) return;
    const last = lastWrittenRef.current;
    if (!(last?.sessionId === sessionId && last.json === json)) {
      if (writePersistentStorageItem(getScrollStorageKey(sessionId), json)) {
        lastWrittenRef.current = { sessionId, json };
      }
    }
    // 布局在捕获之后又变化（占位行升级、Virtuoso 重新测量）时再追赶一次捕获，
    // 直到锚点稳定，避免存下滚动途中或占位高度下的中间位置。
    const chases = pending?.chases ?? 0;
    if (
      pending &&
      json !== pending.json &&
      chases < 120 &&
      lastRestoredSessionIdRef.current === sessionId &&
      !targetDocument.hidden
    ) {
      pendingWriteRef.current = {
        sessionId,
        json,
        chases: chases + 1,
        timer: targetWindow.setTimeout(flushScrollSnapshot, SAVE_DELAY_MS),
      };
    }
  }, [scrollerRef, targetDocument, targetWindow]);

  const handleScroll = useCallback(() => {
    if (targetDocument.hidden) return;
    const container = scrollerRef.current;
    if (!container || !activeSessionId || lastRestoredSessionIdRef.current !== activeSessionId || !messages.length)
      return;

    let snapshot = createScrollSnapshot(container) ?? { scrollTop: Math.max(0, Math.round(container.scrollTop)) };
    if ('messageId' in snapshot && userScrollIntentRef.current) {
      userAnchorRef.current = { sessionId: activeSessionId, json: JSON.stringify(snapshot) };
    } else if ('atBottom' in snapshot && userAnchorRef.current?.sessionId === activeSessionId) {
      // Programmatic bottom-lock scrolls must not overwrite the reading anchor
      // recorded moments earlier; the wheel that moved away is what matters.
      const anchor = parseStoredScrollSnapshot(userAnchorRef.current.json);
      if (anchor && typeof anchor === 'object' && 'messageId' in anchor) snapshot = anchor;
    }
    const pending = pendingWriteRef.current;
    if (pending?.sessionId === activeSessionId) targetWindow.clearTimeout(pending.timer);
    else if (pending) flushScrollSnapshot();
    pendingWriteRef.current = {
      sessionId: activeSessionId,
      json: JSON.stringify(snapshot),
      timer: targetWindow.setTimeout(flushScrollSnapshot, SAVE_DELAY_MS),
    };
  }, [activeSessionId, flushScrollSnapshot, messages.length, scrollerRef, targetDocument, targetWindow]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (targetDocument.hidden) flushScrollSnapshot();
    };
    const handlePageHide = () => flushScrollSnapshot();
    targetWindow.addEventListener('pagehide', handlePageHide);
    targetDocument.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      targetWindow.removeEventListener('pagehide', handlePageHide);
      targetDocument.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushScrollSnapshot, targetDocument, targetWindow]);

  useEffect(() => {
    userScrollIntentRef.current = false;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    return listenForScrollIntent(scroller, () => {
      userScrollIntentRef.current = true;
    });
  }, [activeSessionId, messages.length, restoredSessionId, scrollerRef]);

  useEffect(() => {
    setRestoredSessionId(null);
    return () => {
      stopLayoutRestoreRef.current?.();
      pendingRestoreRef.current?.dispose();
      pendingRestoreRef.current = null;
      lastRestoredSessionIdRef.current = null;
      lastWrittenRef.current = null;
      userAnchorRef.current = null;
      userScrollIntentRef.current = false;
      flushScrollSnapshot();
    };
  }, [activeSessionId, flushScrollSnapshot]);

  const cancelScrollRestoration = useCallback(() => {
    const pending = pendingRestoreRef.current;
    if (pending) {
      pending.dispose();
      pendingRestoreRef.current = null;
      lastRestoredSessionIdRef.current = pending.sessionId;
      setRestoredSessionId(pending.sessionId);
    }
  }, []);

  const captureReadingPosition = useCallback(() => {
    const scroller = scrollerRef.current;
    const snapshot = scroller && createScrollSnapshot(scroller);
    if (!scroller || !snapshot) return undefined;

    stopLayoutRestoreRef.current?.();
    let cancelled = false;
    let stopAligning: (() => void) | undefined;
    const cancel = () => {
      if (cancelled) return;
      cancelled = true;
      stopListening();
      stopAligning?.();
      if (stopLayoutRestoreRef.current === cancel) stopLayoutRestoreRef.current = null;
    };
    const stopListening = listenForScrollIntent(scroller, cancel);
    stopLayoutRestoreRef.current = cancel;

    const restore = () => {
      if (cancelled || stopAligning) return;
      if (scrollerRef.current !== scroller) {
        cancel();
        return;
      }
      cancelScrollRestoration();
      if ('atBottom' in snapshot) {
        cancel();
        scrollToRealBottom('auto', 'layout');
        return;
      }

      const index = messages.findIndex(({ id }) => id === snapshot.messageId);
      if (index < 0) {
        cancel();
        return;
      }
      const seek = () => virtuosoRef.current?.scrollToIndex({ index, align: 'start' });
      stopAligning = restoreMeasuredPosition(targetWindow, scroller, snapshot, seek, cancel);
    };
    return { restore, cancel };
  }, [cancelScrollRestoration, messages, scrollerRef, scrollToRealBottom, targetWindow, virtuosoRef]);

  useEffect(() => {
    if (
      !activeSessionId ||
      !messages.length ||
      pendingRestoreRef.current ||
      lastRestoredSessionIdRef.current === activeSessionId
    )
      return;

    let stopMeasuring: (() => void) | undefined;
    let stopListening: (() => void) | undefined;
    const listen = (scroller: HTMLElement | null) => {
      if (scroller && !stopListening) stopListening = listenForScrollIntent(scroller, cancelScrollRestoration);
    };
    listen(scrollerRef.current);

    const timer = targetWindow.setTimeout(() => {
      const scroller = scrollerRef.current;
      const view = scroller?.ownerDocument.defaultView;
      listen(scroller);
      const seekMessage = () => virtuosoRef.current?.scrollToIndex({ index: anchorIndex, align: 'start' });
      if (restoreAtBottom) {
        scrollToRealBottom();
      } else if (savedAnchor && anchorIndex >= 0 && scroller?.isConnected && view) {
        stopMeasuring = restoreMeasuredPosition(view, scroller, savedAnchor, seekMessage, cancelScrollRestoration);
        return;
      } else if (anchorIndex >= 0) {
        seekMessage();
      } else {
        virtuosoRef.current?.scrollTo({
          top: typeof savedSnapshot === 'number' ? savedSnapshot : savedSnapshot.scrollTop,
        });
      }
      cancelScrollRestoration();
    }, RESTORE_SCROLL_DELAY_MS);
    pendingRestoreRef.current = {
      sessionId: activeSessionId,
      dispose: () => {
        targetWindow.clearTimeout(timer);
        stopMeasuring?.();
        stopListening?.();
      },
    };
  }, [
    activeSessionId,
    anchorIndex,
    cancelScrollRestoration,
    messages.length,
    restoreAtBottom,
    savedAnchor,
    savedSnapshot,
    scrollerRef,
    scrollToRealBottom,
    targetWindow,
    virtuosoRef,
  ]);

  return {
    captureReadingPosition,
    cancelScrollRestoration,
    handleScroll,
    lastRestoredSessionIdRef,
    isScrollRestored: activeSessionId === null || activeSessionId === restoredSessionId,
    initialTopMostItemIndex: restoreAtBottom ? INITIAL_BOTTOM_INDEX : anchorIndex >= 0 ? anchorIndex : undefined,
  };
};
