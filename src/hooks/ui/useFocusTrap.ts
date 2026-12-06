import { useEffect, type RefObject } from 'react';
import { useWindowContext } from '@/contexts/WindowContext';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"], [data-focus-guard])',
].join(',');

export const getFocusableElements = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    const win = element.ownerDocument?.defaultView ?? window;
    const style = win.getComputedStyle(element);

    return (
      element.tabIndex >= 0 &&
      !element.matches(':disabled') &&
      !element.closest('[inert], [aria-hidden="true"], [hidden]') &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      (element.checkVisibility?.() ?? true)
    );
  });

export const cycleTabFocus = (container: HTMLElement, backwards: boolean) => {
  const elements = getFocusableElements(container);
  if (elements.length === 0) {
    container.focus();
    return;
  }

  const activeIndex = elements.findIndex((element) => element === container.ownerDocument.activeElement);
  if (activeIndex === -1) {
    elements[backwards ? elements.length - 1 : 0].focus();
    return;
  }

  const step = backwards ? -1 : 1;
  elements[(activeIndex + step + elements.length) % elements.length].focus();
};

interface UseFocusTrapOptions {
  document?: Document;
  restoreFocusTo?: HTMLElement | null;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onEscape?: () => void;
}

/**
 * Traps keyboard focus inside a container while it is active: Tab cycles between
 * the container's focusable elements, the first one receives initial focus, and
 * on close focus is returned to the element that opened it.
 */
export const useFocusTrap = (
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  options: UseFocusTrapOptions = {},
) => {
  const { document: contextDocument } = useWindowContext();
  const targetDocument = options.document ?? contextDocument;
  const { initialFocusRef, onEscape, restoreFocusTo } = options;

  useEffect(() => {
    const container = ref.current;
    if (!enabled || !container) {
      return undefined;
    }

    const previouslyFocusedElement = targetDocument.activeElement as HTMLElement | null;
    const targetWindow = targetDocument.defaultView;

    const focusTarget = () => {
      if (container.contains(targetDocument.activeElement) || container.closest('[inert], [aria-hidden="true"]')) {
        return;
      }
      const [firstFocusable] = getFocusableElements(container);
      (initialFocusRef?.current ?? firstFocusable ?? container).focus({ preventScroll: true });
    };

    focusTarget();
    const focusFrame = targetWindow?.requestAnimationFrame(focusTarget);

    return () => {
      if (focusFrame !== undefined) targetWindow?.cancelAnimationFrame(focusFrame);
      const restoreTarget = restoreFocusTo?.isConnected ? restoreFocusTo : previouslyFocusedElement;
      if (!restoreTarget?.isConnected || container.contains(restoreTarget)) return;

      const restoreFocus = () => {
        const active = targetDocument.activeElement;
        if (restoreTarget.isConnected && (active === targetDocument.body || container.contains(active))) {
          restoreTarget.focus({ preventScroll: true });
        }
      };
      restoreFocus();
      targetWindow?.requestAnimationFrame(restoreFocus);
    };
  }, [enabled, initialFocusRef, ref, restoreFocusTo, targetDocument]);

  useEffect(() => {
    const container = ref.current;
    if (!enabled || !container) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || container.closest('[inert], [aria-hidden="true"]')) {
        return;
      }
      if (event.key === 'Escape' && onEscape && !event.isComposing) {
        event.preventDefault();
        onEscape();
        return;
      }
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;

      event.preventDefault();
      cycleTabFocus(container, event.shiftKey);
    };

    targetDocument.addEventListener('keydown', handleKeyDown);

    return () => {
      targetDocument.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, onEscape, ref, targetDocument]);
};
