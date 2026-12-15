import { create } from 'zustand';
import { toast } from 'sonner';

export type ToastType = 'info' | 'success' | 'error' | 'warning';

export interface ToastEntry {
  id: number | string;
  type: ToastType;
  message: string;
  durationMs: number;
}

interface ShowToastOptions {
  type?: ToastType;
  durationMs?: number;
}

const DEFAULT_TOAST_DURATION_MS = 5000;
const MAX_VISIBLE_TOASTS = 4;

interface ToastState {
  toasts: ToastEntry[];
  showToast: (message: string, options?: ShowToastOptions) => number | string;
  dismissToast: (id: number | string) => void;
}

let nextToastId = 1;

const removeToast = (id: number | string) => {
  useToastStore.setState((state) => ({ toasts: state.toasts.filter((entry) => entry.id !== id) }));
};

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  showToast: (message, options) => {
    const toastId = `amc-${nextToastId++}`;
    const type = options?.type ?? 'info';
    const durationMs = options?.durationMs ?? DEFAULT_TOAST_DURATION_MS;

    if (typeof window !== 'undefined') {
      const remove = () => removeToast(toastId);
      toast[type](message, { id: toastId, duration: durationMs, onAutoClose: remove, onDismiss: remove });
    }

    const entry: ToastEntry = {
      id: toastId,
      type,
      message,
      durationMs,
    };
    set((state) => ({ toasts: [...state.toasts, entry].slice(-MAX_VISIBLE_TOASTS) }));
    return toastId;
  },
  dismissToast: (id) => {
    if (typeof window !== 'undefined') {
      toast.dismiss(id);
    }
    removeToast(id);
  },
}));

export const toastInfo = (message: string): number | string =>
  useToastStore.getState().showToast(message, { type: 'info' });

export const toastSuccess = (message: string): number | string =>
  useToastStore.getState().showToast(message, { type: 'success' });

export const toastWarning = (message: string): number | string =>
  useToastStore.getState().showToast(message, { type: 'warning' });

export const toastError = (message: string): number | string =>
  useToastStore.getState().showToast(message, { type: 'error' });

export { toast };
