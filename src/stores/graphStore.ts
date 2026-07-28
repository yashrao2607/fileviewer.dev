import { create } from 'zustand';
import type { LayoutMode } from '@/lib/graph/layout';

/** Zoom bounds. Below 0.1 nothing is legible; above 5 one node fills the pane. */
export const ZOOM_BOUNDS = { min: 0.1, max: 5 } as const;

interface GraphStore {
  zoom: number;
  pan: { x: number; y: number };
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  /** Node the view is focused on; null shows the whole graph. */
  focusNodeId: string | null;
  layout: LayoutMode;
  filter: string;
  /** Node ids highlighted by a query result. */
  highlighted: Set<string>;
  isLayoutRunning: boolean;

  setZoom: (zoom: number) => void;
  zoomBy: (factor: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  panBy: (dx: number, dy: number) => void;
  resetView: () => void;
  selectNode: (id: string | null) => void;
  hoverNode: (id: string | null) => void;
  focusOn: (id: string | null) => void;
  setLayout: (layout: LayoutMode) => void;
  setFilter: (filter: string) => void;
  setHighlighted: (ids: readonly string[]) => void;
  setLayoutRunning: (running: boolean) => void;
}

const clampZoom = (zoom: number) => Math.min(ZOOM_BOUNDS.max, Math.max(ZOOM_BOUNDS.min, zoom));

/**
 * Graph viewport and selection state.
 *
 * Deliberately not persisted and not per-tab: a camera position is a momentary
 * thing, and restoring a stale one when the user reopens a file is disorienting
 * rather than helpful. Durable choices — layout mode, node filter — live in
 * `viewStore`'s per-tab view state instead.
 */
export const useGraphStore = create<GraphStore>()((set, get) => ({
  zoom: 1,
  pan: { x: 0, y: 0 },
  selectedNodeId: null,
  hoveredNodeId: null,
  focusNodeId: null,
  layout: 'force',
  filter: '',
  highlighted: new Set(),
  isLayoutRunning: false,

  setZoom: (zoom) => set({ zoom: clampZoom(zoom) }),
  zoomBy: (factor) => set({ zoom: clampZoom(get().zoom * factor) }),
  setPan: (pan) => set({ pan }),
  panBy: (dx, dy) => set((state) => ({ pan: { x: state.pan.x + dx, y: state.pan.y + dy } })),

  resetView: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),

  selectNode: (id) => set({ selectedNodeId: id }),
  hoverNode: (id) => set({ hoveredNodeId: id }),

  focusOn: (id) => set({ focusNodeId: id, zoom: 1, pan: { x: 0, y: 0 }, selectedNodeId: id }),

  setLayout: (layout) => set({ layout }),
  setFilter: (filter) => set({ filter }),

  setHighlighted: (ids) => set({ highlighted: new Set(ids) }),
  setLayoutRunning: (running) => set({ isLayoutRunning: running }),
}));

export const getGraphStore = (): GraphStore => useGraphStore.getState();
