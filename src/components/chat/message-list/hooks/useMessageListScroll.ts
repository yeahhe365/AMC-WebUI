import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import type { ChatMessage } from '@/types';
import type { TurnNavigationItem } from './useTurnNavigationItems';
import { useMessageListBottomLock } from './useMessageListBottomLock';
import { useMessageListScrollRestoration } from './useMessageListScrollRestoration';
import { useMessageListNewTurnAnchor } from './useMessageListNewTurnAnchor';

interface UseMessageListScrollProps {
  messages: ChatMessage[];
  setScrollContainerRef: (node: HTMLDivElement | null) => void;
  activeSessionId: string | null;
  chatInputHeight?: number;
}

export const useMessageListScroll = ({
  messages,
  setScrollContainerRef,
  activeSessionId,
  chatInputHeight = 0,
}: UseMessageListScrollProps) => {
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const scrollerElementRef = useRef<HTMLElement | null>(null);
  const [atBottom, setAtBottomState] = useState(true);
  const atBottomRef = useRef(true);
  const setAtBottom = useCallback((value: boolean) => {
    atBottomRef.current = value;
    setAtBottomState(value);
  }, []);

  const [scrollerRef, setInternalScrollerRef] = useState<HTMLElement | null>(null);

  const activeSessionIdRef = useRef(activeSessionId);
  const lastScrollTarget = useRef<number | null>(null);

  const { scrollToRealBottom, handleTotalListHeightChanged, detachListeners, resetBottomLock } =
    useMessageListBottomLock({
      scrollerElementRef,
      virtuosoRef,
    });

  const lastMsg = messages[messages.length - 1];
  const isLastMessageLoading = lastMsg?.role === 'model' && Boolean(lastMsg?.isLoading);
  const prevIsLastMessageLoadingRef = useRef(isLastMessageLoading);

  useEffect(() => {
    if (prevIsLastMessageLoadingRef.current && !isLastMessageLoading) {
      if (atBottomRef.current) {
        scrollToRealBottom();
      }
    }
    prevIsLastMessageLoadingRef.current = isLastMessageLoading;
  }, [isLastMessageLoading, scrollToRealBottom]);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
    resetBottomLock();
  }, [activeSessionId, resetBottomLock]);

  const handleScrollerRef = useCallback(
    (ref: Window | HTMLElement | null) => {
      if (ref === null || 'nodeType' in ref) {
        if (scrollerElementRef.current !== ref) {
          detachListeners();
        }
        scrollerElementRef.current = ref;
        setInternalScrollerRef(ref);
        setScrollContainerRef(ref as HTMLDivElement | null);
      }
    },
    [detachListeners, setScrollContainerRef],
  );

  const {
    captureReadingPosition,
    cancelScrollRestoration,
    handleScroll,
    isScrollRestored,
    lastRestoredSessionIdRef,
    initialTopMostItemIndex,
  } = useMessageListScrollRestoration({
    activeSessionId,
    messages,
    scrollerRef: scrollerElementRef,
    virtuosoRef,
    scrollToRealBottom,
  });

  const previousInputHeight = useRef(chatInputHeight);
  useLayoutEffect(() => {
    const growth = Math.ceil(chatInputHeight) - Math.ceil(previousInputHeight.current);
    previousInputHeight.current = chatInputHeight;
    const scroller = scrollerElementRef.current;
    if (!scroller || !isScrollRestored || !atBottomRef.current || growth <= 0) return;

    // Virtuoso commits its footer separately. Follow only the gap created by its growth.
    const view = scroller.ownerDocument.defaultView;
    if (!view) return;
    const frame = view.requestAnimationFrame(() => {
      const bottom = scroller.scrollHeight - scroller.clientHeight;
      if (bottom - scroller.scrollTop <= growth + 1) scroller.scrollTop = bottom;
    });
    return () => view.cancelAnimationFrame(frame);
  }, [chatInputHeight, isScrollRestored]);

  const { clearAnchorTimeout } = useMessageListNewTurnAnchor({
    messages,
    activeSessionId,
    lastRestoredSessionIdRef,
    atBottomRef,
    virtuosoRef,
    lastScrollTarget,
    activeSessionIdRef,
  });

  const scrollToMessage = useCallback(
    (index: number, behavior: 'auto' | 'smooth' = 'auto') => {
      clearAnchorTimeout();
      cancelScrollRestoration();
      resetBottomLock();
      lastScrollTarget.current = index;
      virtuosoRef.current?.scrollToIndex({ index, align: 'start', behavior });
    },
    [cancelScrollRestoration, clearAnchorTimeout, resetBottomLock],
  );

  const scrollToTurn = useCallback(
    (item: TurnNavigationItem) => {
      const view = scrollerElementRef.current?.ownerDocument.defaultView;
      const reduceMotion = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      scrollToMessage(item.messageIndex, reduceMotion ? 'auto' : 'smooth');
    },
    [scrollToMessage],
  );

  const scrollToBottom = useCallback(
    (behavior: 'auto' | 'smooth' = 'smooth') => {
      clearAnchorTimeout();
      cancelScrollRestoration();
      scrollToRealBottom(behavior);
    },
    [cancelScrollRestoration, clearAnchorTimeout, scrollToRealBottom],
  );

  useEffect(() => {
    return () => {
      detachListeners();
    };
  }, [detachListeners]);

  return {
    virtuosoRef,
    captureReadingPosition,
    handleScrollerRef,
    atBottom,
    setAtBottom,
    handleTotalListHeightChanged,
    isScrollRestored,
    initialTopMostItemIndex,
    scrollToTurn,
    scrollToMessage,
    scrollToBottom,
    scrollerRef,
    handleScroll,
  };
};
