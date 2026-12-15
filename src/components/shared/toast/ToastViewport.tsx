import React from 'react';
import { createPortal } from 'react-dom';
import { Toaster as SonnerToaster } from 'sonner';
import { X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { MODAL_CLOSE_BUTTON_CLASS } from '@/constants/buttonClasses';

export const ToastViewport: React.FC = () => {
  const { t } = useI18n();
  const { document: targetDocument, window: targetWindow } = useWindowContext();

  const ignoreTouchHover = (event: React.MouseEvent<HTMLDivElement>) => {
    // A tap can synthesize hover on the next toast as the dismissed one slides away.
    if (targetWindow.matchMedia('(hover: none)').matches) event.stopPropagation();
  };

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!(event.target as Element).closest('[data-close-button]')) return;
    // Let Sonner restore the previous control on blur before the focused toast unmounts.
    event.currentTarget.querySelector<HTMLElement>(':focus')?.blur();
  };

  const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    // Sonner pauses timers on Alt+T and relies on mouse leave to resume them.
    const list = event.target.closest('[data-sonner-toaster]');
    if (!list || (targetWindow.matchMedia('(hover: hover)').matches && list.matches(':hover'))) return;
    list.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    const activeToast = targetDocument.activeElement?.closest('[data-sonner-toast]');
    const closeButton = (activeToast ?? event.currentTarget).querySelector<HTMLButtonElement>('[data-close-button]');
    if (closeButton) {
      event.preventDefault();
      closeButton.click();
    }
  };

  // Keep the live region and its controls outside the inert application root while a modal is open.
  return createPortal(
    <div
      data-toast-viewport
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      onBlur={handleBlur}
      onMouseEnter={ignoreTouchHover}
      onMouseMoveCapture={ignoreTouchHover}
    >
      <SonnerToaster
        position="bottom-right"
        mobileOffset={{ bottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        containerAriaLabel={t('notifications')}
        closeButton
        icons={{ close: <X size={16} aria-hidden="true" /> }}
        expand={false}
        visibleToasts={4}
        duration={5000}
        toastOptions={{
          unstyled: true,
          closeButtonAriaLabel: t('dismissNotification'),
          className:
            'amc-sonner-toast pointer-events-auto flex w-full items-center gap-2.5 rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] py-1.5 pl-4 pr-1.5 font-sans text-sm leading-relaxed text-[var(--theme-text-primary)] shadow-premium data-[visible=false]:invisible data-[expanded=false]:data-[front=false]:[&>*]:opacity-0 [@media(max-height:480px)]:touch-pan-y!',
          classNames: {
            content:
              'min-w-0 flex-1 wrap-anywhere py-1 [@media(max-height:480px)]:max-h-[calc(25dvh-2.25rem)] [@media(max-height:480px)]:overflow-y-auto [@media(max-height:480px)]:py-0.5 [@media(max-height:480px)]:leading-snug',
            icon: 'shrink-0',
            success: '[&_[data-icon]]:text-[var(--theme-text-success)]',
            error: '[&_[data-icon]]:text-[var(--theme-text-danger)]',
            warning: '[&_[data-icon]]:text-[var(--theme-text-warning)]',
            info: '[&_[data-icon]]:text-[var(--theme-text-link)]',
            closeButton: `${MODAL_CLOSE_BUTTON_CLASS} order-last grid size-9 shrink-0 place-items-center`,
          },
        }}
      />
    </div>,
    targetDocument.body,
  );
};
