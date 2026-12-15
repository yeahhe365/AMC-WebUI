import * as React from 'react';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { Z_INDEX_MODAL_BACKDROP } from '@/constants/layout';
import { SETTINGS_SECONDARY_ACTION_BUTTON_CLASS, SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { useWindowContext } from '@/contexts/WindowContext';

export const AlertDialog = AlertDialogPrimitive.Root;

export type AlertDialogOverlayProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Overlay>;

const AlertDialogOverlay = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Overlay>,
  AlertDialogOverlayProps
>(({ className = '', ...props }, ref) => (
  <AlertDialogPrimitive.Overlay
    ref={ref}
    className={`radix-alert-dialog-overlay fixed inset-0 ${Z_INDEX_MODAL_BACKDROP} bg-black/45 backdrop-blur-xs ${className}`}
    {...props}
  />
));
AlertDialogOverlay.displayName = AlertDialogPrimitive.Overlay.displayName;

export type AlertDialogContentProps = React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>;

export const AlertDialogContent = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Content>,
  AlertDialogContentProps
>(({ className = '', children, ...props }, ref) => {
  // Radix portals to the main document unless told otherwise. Inside a
  // Picture-in-Picture window that puts the dialog (and its Esc/focus
  // handling) in a window the user is not looking at.
  const { document: targetDocument } = useWindowContext();

  return (
    <AlertDialogPrimitive.Portal container={targetDocument.body}>
      <AlertDialogOverlay />
      <div
        className={`fixed inset-0 ${Z_INDEX_MODAL_BACKDROP} flex items-center justify-center p-4 pointer-events-none`}
      >
        <AlertDialogPrimitive.Content
          ref={ref}
          className={`radix-alert-dialog-content custom-scrollbar pointer-events-auto relative max-h-full min-w-0 w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] p-4 text-[var(--theme-text-primary)] shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] sm:p-5 ${className}`}
          {...props}
        >
          {children}
        </AlertDialogPrimitive.Content>
      </div>
    </AlertDialogPrimitive.Portal>
  );
});
AlertDialogContent.displayName = AlertDialogPrimitive.Content.displayName;

export const AlertDialogHeader = ({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`flex flex-col space-y-2 text-left mb-4 ${className}`} {...props} />
);
AlertDialogHeader.displayName = 'AlertDialogHeader';

export const AlertDialogFooter = ({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={`mt-5 flex flex-wrap justify-end gap-2 [&>button]:max-w-full [&>button]:wrap-anywhere ${className}`}
    {...props}
  />
);
AlertDialogFooter.displayName = 'AlertDialogFooter';

export const AlertDialogTitle = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>
>(({ className = '', ...props }, ref) => (
  <AlertDialogPrimitive.Title
    ref={ref}
    className={`flex min-w-0 items-center gap-2.5 wrap-anywhere text-base font-semibold leading-snug text-[var(--theme-text-primary)] ${className}`}
    {...props}
  />
));
AlertDialogTitle.displayName = AlertDialogPrimitive.Title.displayName;

export const AlertDialogDescription = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Description>
>(({ className = '', ...props }, ref) => (
  <AlertDialogPrimitive.Description
    ref={ref}
    className={`mt-3 wrap-anywhere text-sm leading-relaxed text-[var(--theme-text-secondary)] ${className}`}
    {...props}
  />
));
AlertDialogDescription.displayName = AlertDialogPrimitive.Description.displayName;

export const AlertDialogAction = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Action>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Action>
>(({ className = '', ...props }, ref) => (
  <AlertDialogPrimitive.Action
    ref={ref}
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-xl text-white shadow-xs transition-all active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:opacity-50 disabled:pointer-events-none ${className}`}
    {...props}
  />
));
AlertDialogAction.displayName = AlertDialogPrimitive.Action.displayName;

export const AlertDialogCancel = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Cancel>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Cancel>
>(({ className = '', ...props }, ref) => (
  <AlertDialogPrimitive.Cancel
    ref={ref}
    className={`${SETTINGS_SECONDARY_ACTION_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} ${className}`}
    {...props}
  />
));
AlertDialogCancel.displayName = AlertDialogPrimitive.Cancel.displayName;
