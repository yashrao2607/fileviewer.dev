import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { BREAKPOINTS, CURRENT_PHASE, VIEWS } from '@/lib/constants';
import { appEvents } from '@/lib/events/eventBus';
import { durableStorage } from '@/lib/storage/durableStorage';
import type { FileFormat } from '@/types/file';
import type { ViewMode } from '@/types/view';

export type SplitMode = 'horizontal' | 'vertical';

/**
 * Per-tab, per-view state that must survive a view switch.
 *
 * Losing a table's sort order or a tree's expanded branches when the user
 * glances at the code and comes back would make the switcher feel destructive.
 */
export interface ViewState {
  scrollOffset: number;
  treeExpanded: string[];
  treeSelectedPath: string | null;
  tableSorting: { id: string; desc: boolean }[];
  tableGlobalFilter: string;
  tableColumnFilters: { id: string; value: unknown }[];
  tablePageIndex: number;
  previewShowToc: boolean;
  /** Graph layout mode and node filter. */
  graphLayout: 'force' | 'tree' | 'radial' | 'circular';
  graphFilter: string;
  /** Tab id the diff view compares against. */
  diffAgainstTabId: string | null;
  diffMode: 'split' | 'unified' | 'structural';
}

export const DEFAULT_VIEW_STATE: ViewState = {
  scrollOffset: 0,
  treeExpanded: [],
  treeSelectedPath: null,
  tableSorting: [],
  tableGlobalFilter: '',
  tableColumnFilters: [],
  tablePageIndex: 0,
  previewShowToc: true,
  graphLayout: 'force',
  graphFilter: '',
  diffAgainstTabId: null,
  diffMode: 'split',
};

interface ViewStore {
  /** Active view per tab id. */
  activeView: Record<string, ViewMode>;
  /** Second pane per tab id; null means single-pane. */
  secondaryView: Record<string, ViewMode | null>;
  splitMode: SplitMode;
  /** Percentage of the container given to the first pane, 20–80. */
  splitRatio: number;
  /** `${tabId}:${view}` → state. */
  viewStates: Record<string, ViewState>;
  /** Remembered per format, so a preference survives closing every tab. */
  formatPreference: Partial<Record<FileFormat, ViewMode>>;

  setActiveView: (tabId: string, view: ViewMode) => void;
  getActiveView: (tabId: string, format: FileFormat) => ViewMode;
  setSecondaryView: (tabId: string, view: ViewMode | null) => void;
  toggleSecondaryView: (tabId: string, format: FileFormat) => void;
  setSplitMode: (mode: SplitMode) => void;
  toggleSplitMode: () => void;
  setSplitRatio: (ratio: number) => void;
  getViewState: (tabId: string, view: ViewMode) => ViewState;
  setViewState: (tabId: string, view: ViewMode, patch: Partial<ViewState>) => void;
  clearTabState: (tabId: string) => void;
}

/** Views that both support `format` and are implemented in the current phase. */
export function availableViews(format: FileFormat | null): ViewMode[] {
  if (!format) return ['code'];
  return Object.values(VIEWS)
    .filter((view) => view.availableFrom <= CURRENT_PHASE && view.formats.includes(format))
    .map((view) => view.id);
}

export function isViewAvailable(view: ViewMode, format: FileFormat | null): boolean {
  return availableViews(format).includes(view);
}

/**
 * The view a newly opened file should land on.
 *
 * CSV opens as a table because a spreadsheet is what a CSV *is*; structured
 * formats open as code because that is the representation the user chose to
 * store them in, and the tree is one keystroke away.
 */
export function getDefaultViewForFormat(format: FileFormat): ViewMode {
  const preferred: Record<FileFormat, ViewMode> = {
    json: 'code',
    yaml: 'code',
    xml: 'code',
    csv: 'table',
    markdown: 'preview',
  };

  const candidate = preferred[format];
  return isViewAvailable(candidate, format) ? candidate : 'code';
}

/**
 * Whether the viewport can host two panes at once.
 *
 * A phone splitting 375px into two panes gives neither enough room to read, so
 * the toggle is refused rather than producing an unusable layout.
 */
export function splitViewSupported(
  width: number = typeof window === 'undefined' ? 1280 : window.innerWidth,
): boolean {
  return width >= BREAKPOINTS.mobile;
}

/** A view that pairs well with `primary` for side-by-side use. */
export function complementaryView(primary: ViewMode, format: FileFormat): ViewMode | null {
  const options = availableViews(format).filter((view) => view !== primary);
  if (options.length === 0) return null;

  // Code alongside a structured view is the pairing that earns its screen space.
  if (primary !== 'code') return 'code';
  // The Phase 4 surfaces are full-width workbenches; pairing one with code
  // leaves neither enough room to be useful.
  return options.find((view) => view === 'tree' || view === 'table' || view === 'preview') ?? null;
}

const stateKey = (tabId: string, view: ViewMode) => `${tabId}:${view}`;

export const useViewStore = create<ViewStore>()(
  persist(
    (set, get) => ({
      activeView: {},
      secondaryView: {},
      splitMode: 'horizontal',
      splitRatio: 50,
      viewStates: {},
      formatPreference: {},

      setActiveView: (tabId, view) => {
        const current = get().activeView[tabId];
        if (current === view) return;

        set((state) => ({
          activeView: { ...state.activeView, [tabId]: view },
          // The second pane must never mirror the first.
          secondaryView:
            state.secondaryView[tabId] === view
              ? { ...state.secondaryView, [tabId]: null }
              : state.secondaryView,
        }));

        appEvents.emit({ type: 'view:switched', view });
      },

      getActiveView: (tabId, format) => {
        const stored = get().activeView[tabId];
        if (stored && isViewAvailable(stored, format)) return stored;

        const preference = get().formatPreference[format];
        if (preference && isViewAvailable(preference, format)) return preference;

        return getDefaultViewForFormat(format);
      },

      setSecondaryView: (tabId, view) => {
        set((state) => ({ secondaryView: { ...state.secondaryView, [tabId]: view } }));
      },

      toggleSecondaryView: (tabId, format) => {
        const { secondaryView, getActiveView } = get();
        if (!splitViewSupported() && !secondaryView[tabId]) return;
        if (secondaryView[tabId]) {
          set((state) => ({ secondaryView: { ...state.secondaryView, [tabId]: null } }));
          return;
        }

        const primary = getActiveView(tabId, format);
        const complement = complementaryView(primary, format);
        if (!complement) return;

        set((state) => ({ secondaryView: { ...state.secondaryView, [tabId]: complement } }));
      },

      setSplitMode: (mode) => set({ splitMode: mode }),
      toggleSplitMode: () =>
        set((state) => ({
          splitMode: state.splitMode === 'horizontal' ? 'vertical' : 'horizontal',
        })),

      // Clamped: a pane narrower than a fifth of the container is unusable.
      setSplitRatio: (ratio) => set({ splitRatio: Math.min(80, Math.max(20, ratio)) }),

      getViewState: (tabId, view) => get().viewStates[stateKey(tabId, view)] ?? DEFAULT_VIEW_STATE,

      setViewState: (tabId, view, patch) => {
        const key = stateKey(tabId, view);
        set((state) => ({
          viewStates: {
            ...state.viewStates,
            [key]: { ...(state.viewStates[key] ?? DEFAULT_VIEW_STATE), ...patch },
          },
        }));
      },

      clearTabState: (tabId) => {
        set((state) => {
          const viewStates = Object.fromEntries(
            Object.entries(state.viewStates).filter(([key]) => !key.startsWith(`${tabId}:`)),
          );
          const { [tabId]: _active, ...activeView } = state.activeView;
          const { [tabId]: _secondary, ...secondaryView } = state.secondaryView;
          return { viewStates, activeView, secondaryView };
        });
      },
    }),
    {
      name: 'fileview-views',
      // IndexedDB rather than the localStorage default: Safari deletes
      // localStorage after seven days without a visit, which is what was
      // losing returning users their work. Reads migrate the old value.
      storage: createJSONStorage(() => durableStorage),
      version: 1,
      // Scroll offsets and expanded branches belong to a session, not to the
      // browser profile; only durable preferences are persisted.
      partialize: (state) => ({
        splitMode: state.splitMode,
        splitRatio: state.splitRatio,
        formatPreference: state.formatPreference,
      }),
    },
  ),
);

export const getViewStore = (): ViewStore => useViewStore.getState();

/**
 * Remember that the user chose `view` for `format`, so the next file of that
 * kind opens the same way.
 */
export function rememberFormatPreference(format: FileFormat, view: ViewMode): void {
  useViewStore.setState((state) => ({
    formatPreference: { ...state.formatPreference, [format]: view },
  }));
}
