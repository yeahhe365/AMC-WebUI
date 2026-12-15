import { useEffect, type RefObject } from 'react';

export interface UsePdfHotkeysProps {
  enabled?: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onPrevPage: () => void;
  onNextPage: () => void;
  onFirstPage: () => void;
  onLastPage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotate: () => void;
  onFitToWidth?: () => void;
  onToggleSidebar?: () => void;
}

export function usePdfHotkeys({
  enabled = true,
  containerRef,
  onPrevPage,
  onNextPage,
  onFirstPage,
  onLastPage,
  onZoomIn,
  onZoomOut,
  onRotate,
  onFitToWidth,
  onToggleSidebar,
}: UsePdfHotkeysProps) {
  useEffect(() => {
    if (!enabled) return;

    let isHovered = false;
    const container = containerRef.current;
    const targetDocument = container?.ownerDocument ?? document;
    const targetWindow = targetDocument.defaultView ?? window;

    const handleMouseEnter = () => {
      isHovered = true;
    };
    const handleMouseLeave = () => {
      isHovered = false;
    };

    if (container) {
      container.addEventListener('mouseenter', handleMouseEnter);
      container.addEventListener('mouseleave', handleMouseLeave);
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const currentContainer = containerRef.current;
      if (!currentContainer || currentContainer.closest('[inert], [aria-hidden="true"]')) return;
      const activeEl = targetDocument.activeElement;
      const isInputFocused =
        activeEl instanceof targetWindow.HTMLInputElement ||
        activeEl instanceof targetWindow.HTMLTextAreaElement ||
        (activeEl instanceof targetWindow.HTMLElement && activeEl.isContentEditable);

      if (isInputFocused) return;

      const activeOverlay = activeEl?.closest('[aria-modal="true"], [role="menu"], [role="listbox"]');
      if (activeOverlay && !activeOverlay.contains(currentContainer)) return;
      const preview = currentContainer.closest('[data-file-preview-shell]');
      const dock = currentContainer.closest('[data-chat-preview]');
      const isContainerFocused =
        isHovered || currentContainer.contains(activeEl) || preview === activeEl || dock === activeEl;

      if (!isContainerFocused) return;

      // Do not block system browser shortcuts when Ctrl / Meta / Alt is held
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const key = event.key.toLowerCase();

      if (event.key === 'ArrowLeft' || event.key === 'PageUp' || key === 'k') {
        event.preventDefault();
        onPrevPage();
      } else if (event.key === 'ArrowRight' || event.key === 'PageDown' || key === 'j') {
        event.preventDefault();
        onNextPage();
      } else if (event.key === 'Home') {
        event.preventDefault();
        onFirstPage();
      } else if (event.key === 'End') {
        event.preventDefault();
        onLastPage();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        onZoomIn();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        onZoomOut();
      } else if (key === 'r') {
        event.preventDefault();
        onRotate();
      } else if (key === 'w' && onFitToWidth) {
        event.preventDefault();
        onFitToWidth();
      } else if (key === 't' && onToggleSidebar) {
        event.preventDefault();
        onToggleSidebar();
      }
    };

    targetWindow.addEventListener('keydown', handleKeyDown);

    return () => {
      if (container) {
        container.removeEventListener('mouseenter', handleMouseEnter);
        container.removeEventListener('mouseleave', handleMouseLeave);
      }
      targetWindow.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    enabled,
    containerRef,
    onPrevPage,
    onNextPage,
    onFirstPage,
    onLastPage,
    onZoomIn,
    onZoomOut,
    onRotate,
    onFitToWidth,
    onToggleSidebar,
  ]);
}
