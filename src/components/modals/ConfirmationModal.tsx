import React, { useRef } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/shared/AlertDialog';
import { Button } from '@/components/shared/Button';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { cycleTabFocus } from '@/hooks/ui/useFocusTrap';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  isDanger?: boolean;
  confirmOnEnter?: boolean;
  getReturnFocusTarget?: () => HTMLElement | null;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  isDanger = false,
  confirmOnEnter = false,
  getReturnFocusTarget,
}) => {
  const { t } = useI18n();
  const { document: targetDocument } = useWindowContext();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [pending, setPending] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const handleConfirm = async () => {
    if (pending) return;
    setFailed(false);
    try {
      const result = onConfirm();
      if (result) {
        setPending(true);
        await result;
      }
    } catch {
      setFailed(true);
      return;
    } finally {
      setPending(false);
    }
    onClose();
  };

  const handleConfirmKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      !confirmOnEnter ||
      event.key !== 'Enter' ||
      event.nativeEvent.isComposing ||
      event.target === cancelRef.current
    ) {
      return;
    }

    event.preventDefault();
    if (!event.repeat) handleConfirm();
  };

  const handleTabKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    // Move focus before the Radix handler can wrap it a second time.
    event.preventDefault();
    event.stopPropagation();
    cycleTabFocus(event.currentTarget, event.shiftKey);
  };

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogContent
        aria-busy={pending}
        onKeyDown={handleConfirmKeyDown}
        onKeyDownCapture={handleTabKey}
        onOpenAutoFocus={(event) => {
          setFailed(false);
          previousFocusRef.current = targetDocument.activeElement as HTMLElement | null;
          if (confirmOnEnter) {
            event.preventDefault();
            confirmRef.current?.focus({ preventScroll: true });
          }
        }}
        onCloseAutoFocus={(event) => {
          const previousFocus = getReturnFocusTarget?.() ?? previousFocusRef.current;
          previousFocusRef.current = null;
          if (previousFocus?.isConnected) {
            event.preventDefault();
            previousFocus.focus({ preventScroll: true });
          }
        }}
      >
        <AlertDialogTitle>
          <span
            aria-hidden="true"
            className={`grid size-8 shrink-0 place-items-center rounded-lg ${
              isDanger
                ? 'bg-[var(--theme-text-danger)]/10 text-[var(--theme-text-danger)]'
                : 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]'
            }`}
            data-testid={isDanger ? 'confirmation-danger-icon' : 'confirmation-info-icon'}
          >
            {isDanger ? <AlertTriangle size={18} /> : <Info size={18} />}
          </span>
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div>{message}</div>
        </AlertDialogDescription>
        {failed && (
          <p role="alert" className="mt-2 text-sm text-[var(--theme-text-danger)]">
            {t('confirmationActionFailed')}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={pending}>
            {cancelLabel ?? t('cancel')}
          </AlertDialogCancel>
          <Button
            ref={confirmRef}
            variant={isDanger ? 'dangerSolid' : 'primary'}
            aria-disabled={pending}
            onClick={handleConfirm}
          >
            {pending && <Loader2 size={16} className="shrink-0 animate-spin" aria-hidden="true" />}
            {confirmLabel ?? t('confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
