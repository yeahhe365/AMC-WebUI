import React, { useState, useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useWindowContext } from '@/contexts/WindowContext';
import { Z_INDEX_MODAL_BACKDROP } from '@/constants/layout';
import { getFocusableElements } from '@/hooks/ui/useFocusTrap';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  contentClassName?: string;
  backdropClassName?: string;
  enterAnimationClassName?: string;
  exitAnimationClassName?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  noPadding?: boolean;
  closeOnEscape?: boolean;
  containFrameFocus?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  role?: 'dialog' | 'alertdialog';
}

type InertElement = HTMLElement & { inert?: boolean };

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  contentClassName = '',
  backdropClassName = 'bg-black/60',
  enterAnimationClassName = 'modal-enter-animation',
  exitAnimationClassName = 'modal-exit-animation',
  ariaLabel,
  ariaLabelledBy,
  noPadding = false,
  closeOnEscape = true,
  containFrameFocus = false,
  initialFocusRef,
  returnFocusRef,
  role = 'dialog',
}) => {
  const [isActuallyOpen, setIsActuallyOpen] = useState(isOpen);
  const backdropRef = useRef<HTMLDivElement>(null);
  const modalContentRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);
  const { document: targetDocument } = useWindowContext();

  useEffect(() => {
    if (isOpen) {
      setIsActuallyOpen(true);
    }
  }, [isOpen]);

  useEffect(() => {
    const modalNode = modalContentRef.current;
    if (!isOpen || !modalNode) {
      return undefined;
    }

    const activeElement = targetDocument.activeElement as HTMLElement | null;
    if (returnFocusRef?.current || !modalNode.contains(activeElement)) {
      previouslyFocusedElementRef.current = returnFocusRef?.current ?? activeElement;
    }

    const focusTarget = () => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus({ preventScroll: true });
        return;
      }

      const [firstFocusable] = getFocusableElements(modalNode);
      (firstFocusable ?? modalNode).focus({ preventScroll: true });
    };

    focusTarget();
    const targetWindow = targetDocument.defaultView;
    const focusFrame = targetWindow?.requestAnimationFrame(() => {
      if (!modalNode.contains(targetDocument.activeElement)) focusTarget();
    });

    const originalTrigger = previouslyFocusedElementRef.current;
    const restoreFocus = () => {
      // Responsive layouts can replace the trigger while the dialog is open.
      const previousElement = originalTrigger?.isConnected ? originalTrigger : returnFocusRef?.current;
      const focused = targetDocument.activeElement;
      if (
        previousElement?.isConnected &&
        previousElement.ownerDocument === targetDocument &&
        !previousElement.closest('[inert]') &&
        (focused === targetDocument.body || modalNode.contains(focused))
      ) {
        previousElement.focus({ preventScroll: true });
      }
    };

    return () => {
      if (focusFrame !== undefined) targetWindow?.cancelAnimationFrame(focusFrame);
      restoreFocus();
      targetWindow?.requestAnimationFrame(restoreFocus);
    };
  }, [isOpen, targetDocument, initialFocusRef, returnFocusRef]);

  useEffect(() => {
    const modalNode = modalContentRef.current;
    if (!modalNode) {
      return undefined;
    }

    const handleAnimationEnd = (event: AnimationEvent) => {
      if (event.target === modalNode && !isOpen) {
        setIsActuallyOpen(false);
      }
    };

    modalNode.addEventListener('animationend', handleAnimationEnd);

    return () => {
      modalNode.removeEventListener('animationend', handleAnimationEnd);
    };
  }, [isOpen, isActuallyOpen]);

  useEffect(() => {
    const isTopmostDialog = (modalNode: HTMLElement) => {
      const dialogs = targetDocument.querySelectorAll('[role="dialog"], [role="alertdialog"]');
      return dialogs.length === 0 || dialogs[dialogs.length - 1] === modalNode;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const modalNode = modalContentRef.current;
      if (!modalNode || !isTopmostDialog(modalNode)) {
        return;
      }

      if (event.defaultPrevented || targetDocument.activeElement?.closest('[data-toast-viewport]')) {
        return;
      }

      if (event.key === 'Escape' && closeOnEscape && !event.isComposing) {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusableElements = getFocusableElements(modalNode);
      if (focusableElements.length === 0) {
        event.preventDefault();
        modalNode.focus();
        return;
      }

      const firstFocusable = focusableElements[0];
      const lastFocusable = focusableElements[focusableElements.length - 1];
      const activeElement = targetDocument.activeElement;

      if (!modalNode.contains(activeElement)) {
        event.preventDefault();
        firstFocusable.focus();
      } else if (event.shiftKey && activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      } else if (!event.shiftKey && activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    };

    if (isOpen) {
      targetDocument.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      targetDocument.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeOnEscape, isOpen, onClose, targetDocument]);

  useEffect(() => {
    const backdropNode = backdropRef.current;
    if (!isOpen || !backdropNode) {
      return undefined;
    }

    const targetWindow = targetDocument.defaultView ?? window;
    const allBodyChildren = Array.from(targetDocument.body.children);
    const backdropIndex = allBodyChildren.indexOf(backdropNode);

    const siblingStates = allBodyChildren
      .filter((element): element is InertElement => {
        if (
          element === backdropNode ||
          !(element instanceof targetWindow.HTMLElement) ||
          element.hasAttribute('data-toast-viewport')
        ) {
          return false;
        }
        // Do not mark other modal backdrops as inert if they were mounted after this one (stacked on top)
        if (element.getAttribute('data-modal-backdrop') === 'true') {
          const elementIndex = allBodyChildren.indexOf(element);
          if (elementIndex > backdropIndex) {
            return false;
          }
        }
        return true;
      })
      .map((element) => ({
        element,
        inert: element.inert,
        ariaHidden: element.getAttribute('aria-hidden'),
      }));

    siblingStates.forEach(({ element }) => {
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
    });

    return () => {
      siblingStates.forEach(({ element, inert, ariaHidden }) => {
        element.inert = inert;
        if (ariaHidden === null) {
          element.removeAttribute('aria-hidden');
        } else {
          element.setAttribute('aria-hidden', ariaHidden);
        }
      });
    };
  }, [isOpen, targetDocument]);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    // Only close if the click is on the backdrop itself, not on any of its children
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  if (!isOpen && !isActuallyOpen) {
    return null;
  }

  return createPortal(
    <div
      ref={backdropRef}
      data-modal-backdrop="true"
      className={`fixed inset-0 ${Z_INDEX_MODAL_BACKDROP} flex items-center justify-center ${noPadding ? '' : 'p-2 sm:p-4'} ${backdropClassName}`}
      onClick={handleBackdropClick}
    >
      <div
        ref={modalContentRef}
        role={role}
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        className={`${contentClassName} ${isOpen ? enterAnimationClassName : exitAnimationClassName}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
        {containFrameFocus && (
          // Tab from inside an iframe doesn't dispatch a key event to the modal document.
          <span
            className="sr-only"
            tabIndex={0}
            data-focus-guard
            onFocus={() => {
              const modalNode = modalContentRef.current;
              if (modalNode) (getFocusableElements(modalNode)[0] ?? modalNode).focus({ preventScroll: true });
            }}
          />
        )}
      </div>
    </div>,
    targetDocument.body,
  );
};
