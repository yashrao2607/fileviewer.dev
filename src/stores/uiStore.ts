import { create } from 'zustand';
import { appEvents } from '@/lib/events/eventBus';

export type DialogId =
  | 'open-url'
  | 'paste'
  | 'settings'
  | 'shortcuts'
  | 'convert'
  | 'themes'
  | 'usage'
  | null;

interface UiStore {
  paletteOpen: boolean;
  openDialog: DialogId;
  /** True while a file is being read; drives the global progress bar. */
  isLoading: boolean;
  /** 0-100, or -1 for an errored read. */
  loadProgress: number;
  loadingLabel: string | null;

  setPaletteOpen: (open: boolean) => void;
  togglePalette: () => void;
  setDialog: (dialog: DialogId) => void;
  closeOverlays: () => void;
  setLoading: (loading: boolean, label?: string | null) => void;
  setProgress: (progress: number) => void;
}

/**
 * Ephemeral UI state: which overlay is open and whether a load is in flight.
 * Separated from `settingsStore` so nothing here is ever persisted.
 */
export const useUiStore = create<UiStore>()((set, get) => ({
  paletteOpen: false,
  openDialog: null,
  isLoading: false,
  loadProgress: 0,
  loadingLabel: null,

  setPaletteOpen: (open) => {
    if (get().paletteOpen === open) return;
    // Only one overlay at a time — the palette takes precedence.
    set({ paletteOpen: open, openDialog: open ? null : get().openDialog });
    if (open) appEvents.emit({ type: 'palette:opened' });
  },

  togglePalette: () => get().setPaletteOpen(!get().paletteOpen),

  setDialog: (dialog) => set({ openDialog: dialog, paletteOpen: false }),

  closeOverlays: () => set({ paletteOpen: false, openDialog: null }),

  setLoading: (loading, label = null) =>
    set({
      isLoading: loading,
      loadingLabel: loading ? label : null,
      loadProgress: loading ? 0 : 0,
    }),

  setProgress: (progress) => set({ loadProgress: progress }),
}));

export const getUiStore = (): UiStore => useUiStore.getState();
