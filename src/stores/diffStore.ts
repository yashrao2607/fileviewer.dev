import { create } from 'zustand';
import { HUNK_CONTEXT } from '@/lib/diff/diffEngine';

export type DiffViewMode = 'split' | 'unified' | 'structural';

/** What the user decided about one change, when merging. */
export type ChangeResolution = 'accepted' | 'rejected';

interface DiffStore {
  mode: DiffViewMode;
  /** Index into the change-anchor list, for next/previous navigation. */
  activeChangeIndex: number;
  contextLines: number;
  collapseUnchanged: boolean;
  showUnchangedInStructural: boolean;
  /** Line index → the user's accept/reject decision. */
  resolutions: Record<number, ChangeResolution>;

  setMode: (mode: DiffViewMode) => void;
  setActiveChangeIndex: (index: number) => void;
  /** Move `delta` changes, wrapping at either end. */
  stepChange: (delta: number, total: number) => void;
  setContextLines: (lines: number) => void;
  toggleCollapseUnchanged: () => void;
  toggleShowUnchanged: () => void;
  resolve: (lineIndex: number, resolution: ChangeResolution) => void;
  clearResolutions: () => void;
}

/**
 * Diff view state.
 *
 * Session-scoped and not persisted: a diff is between two specific tabs, and
 * restoring "change 14 of 23" against a different pair of files would point at
 * nothing.
 */
export const useDiffStore = create<DiffStore>()((set, get) => ({
  mode: 'split',
  activeChangeIndex: 0,
  contextLines: HUNK_CONTEXT,
  collapseUnchanged: true,
  showUnchangedInStructural: false,
  resolutions: {},

  setMode: (mode) => set({ mode }),
  setActiveChangeIndex: (index) => set({ activeChangeIndex: Math.max(0, index) }),

  stepChange: (delta, total) => {
    if (total <= 0) return;
    // Wrapping is what makes "next" usable at the end of a file.
    const next = (((get().activeChangeIndex + delta) % total) + total) % total;
    set({ activeChangeIndex: next });
  },

  setContextLines: (lines) => set({ contextLines: Math.min(20, Math.max(0, lines)) }),
  toggleCollapseUnchanged: () => set((state) => ({ collapseUnchanged: !state.collapseUnchanged })),
  toggleShowUnchanged: () =>
    set((state) => ({ showUnchangedInStructural: !state.showUnchangedInStructural })),

  resolve: (lineIndex, resolution) =>
    set((state) => ({ resolutions: { ...state.resolutions, [lineIndex]: resolution } })),

  clearResolutions: () => set({ resolutions: {} }),
}));

export const getDiffStore = (): DiffStore => useDiffStore.getState();
