import { create } from 'zustand';
import { createId } from '@/lib/utils';
import type { Toast, ToastAction } from '@/types/palette';

export interface ToastInput {
  type: Toast['type'];
  message: string;
  description?: string;
  /** Milliseconds. `0` keeps the toast until dismissed. */
  duration?: number;
  action?: ToastAction;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

/** Errors stay put; transient confirmations fade. */
const DEFAULT_DURATIONS: Record<Toast['type'], number> = {
  success: 3000,
  info: 4000,
  warning: 6000,
  error: 0,
};

/** Cap the stack so a burst of failures cannot cover the app. */
const MAX_TOASTS = 4;

export const useToastStore = create<ToastStore>()((set, get) => ({
  toasts: [],

  addToast: (input) => {
    const id = createId();
    const toast: Toast = {
      id,
      type: input.type,
      message: input.message,
      ...(input.description !== undefined ? { description: input.description } : {}),
      duration: input.duration ?? DEFAULT_DURATIONS[input.type],
      ...(input.action !== undefined ? { action: input.action } : {}),
      createdAt: Date.now(),
    };

    set((state) => ({ toasts: [...state.toasts, toast].slice(-MAX_TOASTS) }));

    if (toast.duration > 0) {
      setTimeout(() => get().dismissToast(id), toast.duration);
    }

    return id;
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },

  clearToasts: () => set({ toasts: [] }),
}));

/** Imperative helper for non-React callers (stores, loaders, actions). */
export const toast = {
  success: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) =>
    useToastStore.getState().addToast({ ...options, type: 'success', message }),
  error: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) =>
    useToastStore.getState().addToast({ ...options, type: 'error', message }),
  warning: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) =>
    useToastStore.getState().addToast({ ...options, type: 'warning', message }),
  info: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) =>
    useToastStore.getState().addToast({ ...options, type: 'info', message }),
};
