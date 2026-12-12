import { useCallback, useRef, type RefObject } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import { BOTTOM_LOCK_MS, listenForScrollIntent, SCROLL_BOTTOM_THRESHOLD_PX } from './messageScrollSnapshot';

const BOTTOM_RECHECK_MS = 200;
const SMOOTH_RECHECK_MS = 1200;
const PIN_MAX_FRAMES = 45;
const PIN_STABLE_FRAMES = 3;
const BOTTOM_LOCATION = { index: 'LAST', align: 'end' } as const;

interface UseMessageListBottomLockOptions {
  scrollerElementRef: RefObject<HTMLElement | null>;
  virtuosoRef: RefObject<VirtuosoHandle | null>;
}

export const useMessageListBottomLock = ({ scrollerElementRef, virtuosoRef }: UseMessageListBottomLockOptions) => {
  const bottomLockUntilRef = useRef(0);
  const detachBottomLockListenersRef = useRef<(() => void) | null>(null);
  const recheckRef = useRef<{ view: Window; id: number } | null>(null);
  const correctionRef = useRef<{ view: Window; id: number } | null>(null);
  const previousScrollRef = useRef({ top: 0, height: 0 });
  const lastSeekAtRef = useRef(0);
  const correctionAttemptsRef = useRef(0);
  const pinFrameRef = useRef<{ view: Window; id: number } | null>(null);
  const pinFramesRef = useRef(0);

  const cancelBottomLock = useCallback(() => {
    bottomLockUntilRef.current = 0;
    correctionAttemptsRef.current = 0;
    const recheck = recheckRef.current;
    if (recheck) recheck.view.clearTimeout(recheck.id);
    recheckRef.current = null;
    const correction = correctionRef.current;
    if (correction) correction.view.clearTimeout(correction.id);
    correctionRef.current = null;
    const pin = pinFrameRef.current;
    if (pin) pin.view.cancelAnimationFrame(pin.id);
    pinFrameRef.current = null;
    pinFramesRef.current = 0;
  }, []);

  const seekBottom = useCallback(
    (behavior?: 'auto' | 'smooth', offset?: number) => {
      lastSeekAtRef.current = Date.now();
      const list = virtuosoRef.current;
      if (list) {
        // Scroll through Virtuoso so it suspends its own offset correction while seeking.
        // Aligning the final item to the end also includes the list footer.
        const location = offset ? { ...BOTTOM_LOCATION, offset } : BOTTOM_LOCATION;
        list.scrollToIndex(behavior ? { ...location, behavior } : location);
      } else if (scrollerElementRef.current) {
        const scroller = scrollerElementRef.current;
        scroller.scrollTo(behavior ? { top: scroller.scrollHeight, behavior } : { top: scroller.scrollHeight });
      }
    },
    [scrollerElementRef, virtuosoRef],
  );

  const scheduleBottomRecheck = useCallback(
    (delay = BOTTOM_RECHECK_MS) => {
      if (Date.now() > bottomLockUntilRef.current) return;
      const scroller = scrollerElementRef.current;
      const view = scroller?.ownerDocument.defaultView;
      if (!scroller || !view) return;
      const pendingRecheck = recheckRef.current;
      if (pendingRecheck) {
        pendingRecheck.view.clearTimeout(pendingRecheck.id);
        recheckRef.current = null;
      }

      const verifyBottom = () => {
        recheckRef.current = null;
        if (Date.now() > bottomLockUntilRef.current || scrollerElementRef.current !== scroller) return;
        const remaining = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
        if (remaining <= 1) return;
        seekBottom(undefined, remaining);
        const canPin = Boolean(virtuosoRef.current) && scroller.isConnected;
        if (!canPin) {
          recheckRef.current = { view, id: view.setTimeout(verifyBottom, BOTTOM_RECHECK_MS) };
          return;
        }
        // Virtuoso recomputes its scroll target from estimated item sizes and
        // pulls a one-off correction back on the next frame. Hold the real
        // bottom for a few frames so its size estimates catch up; releasing
        // the pin lets it settle on the true bottom instead of oscillating.
        scroller.scrollTop = scroller.scrollHeight;
        pinFramesRef.current = 0;
        let stableFrames = 0;
        const pinStep = () => {
          pinFrameRef.current = null;
          if (Date.now() > bottomLockUntilRef.current || scrollerElementRef.current !== scroller) return;
          pinFramesRef.current += 1;
          const pinRemaining = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
          if (pinRemaining <= 1) {
            stableFrames += 1;
            if (stableFrames >= PIN_STABLE_FRAMES) {
              scheduleBottomRecheck(BOTTOM_RECHECK_MS);
              return;
            }
          } else {
            stableFrames = 0;
            seekBottom(undefined, pinRemaining);
            scroller.scrollTop = scroller.scrollHeight;
          }
          if (pinFramesRef.current >= PIN_MAX_FRAMES) {
            scheduleBottomRecheck(BOTTOM_RECHECK_MS);
            return;
          }
          pinFrameRef.current = { view, id: view.requestAnimationFrame(pinStep) };
        };
        pinFrameRef.current = { view, id: view.requestAnimationFrame(pinStep) };
      };
      recheckRef.current = { view, id: view.setTimeout(verifyBottom, delay) };
    },
    [scrollerElementRef, seekBottom, virtuosoRef],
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
      correctionAttemptsRef.current = 0;
      bottomLockUntilRef.current = Date.now() + BOTTOM_LOCK_MS;
      const scroller = scrollerElementRef.current;
      if (scroller) previousScrollRef.current = { top: scroller.scrollTop, height: scroller.scrollHeight };
      activateBottomLockListeners();
      seekBottom(behavior);
      if (behavior === 'smooth') {
        const view = scroller?.ownerDocument.defaultView;
        if (scroller && view) {
          const scheduleCorrection = () => {
            correctionRef.current = {
              view,
              id: view.setTimeout(() => {
                correctionRef.current = null;
                const latest = scrollerElementRef.current;
                if (!latest || latest !== scroller || Date.now() > bottomLockUntilRef.current) return;
                const remaining = latest.scrollHeight - latest.clientHeight - latest.scrollTop;
                if (remaining <= 1) return;
                correctionAttemptsRef.current += 1;
                if (correctionAttemptsRef.current <= 8) {
                  seekBottom(undefined, remaining);
                  if (virtuosoRef.current) latest.scrollTop = latest.scrollHeight;
                  scheduleCorrection();
                }
              }, 300),
            };
          };
          scheduleCorrection();
        }
      }
      scheduleBottomRecheck(behavior === 'smooth' ? SMOOTH_RECHECK_MS : BOTTOM_RECHECK_MS);
    },
    [activateBottomLockListeners, cancelBottomLock, scheduleBottomRecheck, scrollerElementRef, seekBottom, virtuosoRef],
  );

  const handleTotalListHeightChanged = useCallback(() => {
    if (bottomLockUntilRef.current > 0) {
      bottomLockUntilRef.current = Date.now() + BOTTOM_LOCK_MS;
    }
    scheduleBottomRecheck();
  }, [scheduleBottomRecheck]);

  return {
    scrollToRealBottom,
    handleTotalListHeightChanged,
    detachListeners,
    resetBottomLock: cancelBottomLock,
  };
};
