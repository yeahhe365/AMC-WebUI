import { useCallback, useRef, type RefObject } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import { BOTTOM_LOCK_MS, listenForScrollIntent, SCROLL_BOTTOM_THRESHOLD_PX } from './messageScrollSnapshot';

const BOTTOM_RECHECK_MS = 200;
const SMOOTH_RECHECK_MS = 850;
const BOTTOM_LOCATION = { index: 'LAST', align: 'end' } as const;

interface UseMessageListBottomLockOptions {
  scrollerElementRef: RefObject<HTMLElement | null>;
  virtuosoRef: RefObject<VirtuosoHandle | null>;
}

export const useMessageListBottomLock = ({ scrollerElementRef, virtuosoRef }: UseMessageListBottomLockOptions) => {
  const bottomLockUntilRef = useRef(0);
  const detachBottomLockListenersRef = useRef<(() => void) | null>(null);
  const recheckRef = useRef<{ view: Window; id: number } | null>(null);
  const previousScrollRef = useRef({ top: 0, height: 0 });
  const lastSeekAtRef = useRef(0);

  const cancelBottomLock = useCallback(() => {
    bottomLockUntilRef.current = 0;
    const recheck = recheckRef.current;
    if (recheck) recheck.view.clearTimeout(recheck.id);
    recheckRef.current = null;
  }, []);

  const seekBottom = useCallback(
    (behavior?: 'auto' | 'smooth') => {
      lastSeekAtRef.current = Date.now();
      const list = virtuosoRef.current;
      if (list) {
        // Scroll through Virtuoso so it suspends its own offset correction while seeking.
        // Aligning the final item to the end also includes the list footer.
        list.scrollToIndex(behavior ? { ...BOTTOM_LOCATION, behavior } : BOTTOM_LOCATION);
      } else if (scrollerElementRef.current) {
        const scroller = scrollerElementRef.current;
        scroller.scrollTo(behavior ? { top: scroller.scrollHeight, behavior } : { top: scroller.scrollHeight });
      }
    },
    [scrollerElementRef, virtuosoRef],
  );

  const scheduleBottomRecheck = useCallback(
    (delay = BOTTOM_RECHECK_MS) => {
      if (Date.now() > bottomLockUntilRef.current || recheckRef.current) return;
      const scroller = scrollerElementRef.current;
      const view = scroller?.ownerDocument.defaultView;
      if (!scroller || !view) return;

      const verifyBottom = () => {
        recheckRef.current = null;
        if (Date.now() > bottomLockUntilRef.current || scrollerElementRef.current !== scroller) return;
        if (scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1) return;
        seekBottom();
        recheckRef.current = { view, id: view.setTimeout(verifyBottom, BOTTOM_RECHECK_MS) };
      };
      recheckRef.current = { view, id: view.setTimeout(verifyBottom, delay) };
    },
    [scrollerElementRef, seekBottom],
  );

  const handleBottomLockScroll = useCallback(() => {
    const scroller = scrollerElementRef.current;
    if (!scroller) return;
    const { scrollTop, scrollHeight } = scroller;
    const previous = previousScrollRef.current;
    previousScrollRef.current = { top: scrollTop, height: scrollHeight };
    const awayFromBottom = scrollHeight - scroller.clientHeight - scrollTop > SCROLL_BOTTOM_THRESHOLD_PX;

    if (previous.height !== scrollHeight) {
      scheduleBottomRecheck();
    } else if (
      previous.top - scrollTop > 10 &&
      awayFromBottom &&
      Date.now() - lastSeekAtRef.current >= BOTTOM_RECHECK_MS
    ) {
      cancelBottomLock();
    }
  }, [cancelBottomLock, scheduleBottomRecheck, scrollerElementRef]);

  const activateBottomLockListeners = useCallback(() => {
    const scroller = scrollerElementRef.current;
    if (!scroller || detachBottomLockListenersRef.current) return;
    const stopListeningForIntent = listenForScrollIntent(scroller, cancelBottomLock);
    scroller.addEventListener('scroll', handleBottomLockScroll, { capture: true, passive: true });
    detachBottomLockListenersRef.current = () => {
      stopListeningForIntent();
      scroller.removeEventListener('scroll', handleBottomLockScroll, true);
    };
  }, [cancelBottomLock, handleBottomLockScroll, scrollerElementRef]);

  const detachListeners = useCallback(() => {
    cancelBottomLock();
    detachBottomLockListenersRef.current?.();
    detachBottomLockListenersRef.current = null;
  }, [cancelBottomLock]);

  const scrollToRealBottom = useCallback(
    (behavior?: 'auto' | 'smooth') => {
      cancelBottomLock();
      bottomLockUntilRef.current = Date.now() + BOTTOM_LOCK_MS;
      const scroller = scrollerElementRef.current;
      if (scroller) previousScrollRef.current = { top: scroller.scrollTop, height: scroller.scrollHeight };
      activateBottomLockListeners();
      seekBottom(behavior);
      scheduleBottomRecheck(behavior === 'smooth' ? SMOOTH_RECHECK_MS : BOTTOM_RECHECK_MS);
    },
    [activateBottomLockListeners, cancelBottomLock, scheduleBottomRecheck, scrollerElementRef, seekBottom],
  );

  const handleTotalListHeightChanged = useCallback(() => {
    scheduleBottomRecheck();
  }, [scheduleBottomRecheck]);

  return {
    scrollToRealBottom,
    handleTotalListHeightChanged,
    detachListeners,
    resetBottomLock: cancelBottomLock,
  };
};
