import type { ViewMode } from '@/types/view';

/**
 * Dynamic imports for each view, shared by the renderer and the prefetcher.
 *
 * The same module specifier has to appear in both, or the bundler emits two
 * chunks and prefetching warms a file the renderer never asks for.
 */
export const VIEW_MODULES: Record<ViewMode, () => Promise<unknown>> = {
  code: () => import('@/components/editor/MonacoWrapper'),
  tree: () => import('@/components/tree/TreeView'),
  table: () => import('@/components/table/DataTable'),
  preview: () => import('@/components/markdown/MarkdownPreview'),
  graph: () => import('@/components/graph/GraphView'),
  diff: () => import('@/components/diff/DiffView'),
  schema: () => import('@/components/schema/SchemaView'),
  query: () => import('@/components/query/QueryView'),
  chart: () => import('@/components/chart/ChartView'),
};

/**
 * Views worth warming while the user reads the one they are on.
 *
 * Only the cheap, likely-next destinations: from the code view a reader most
 * often reaches for the tree, and vice versa. The Phase 4 workbenches are
 * deliberately absent — they are large and reached deliberately, so prefetching
 * them would spend bandwidth on a guess.
 */
const ADJACENT: Record<ViewMode, ViewMode[]> = {
  code: ['tree', 'table'],
  tree: ['code', 'table'],
  table: ['code', 'chart'],
  preview: ['code'],
  graph: ['tree'],
  diff: ['code'],
  schema: ['code'],
  query: ['tree'],
  chart: ['table'],
};

const warmed = new Set<ViewMode>();

/** Run `task` when the browser is idle, or soon if idle callbacks are absent. */
function whenIdle(task: () => void, timeout = 2000): void {
  const idle = (globalThis as { requestIdleCallback?: typeof requestIdleCallback })
    .requestIdleCallback;

  if (typeof idle === 'function') {
    idle(() => task(), { timeout });
    return;
  }

  // Safari has no requestIdleCallback; a timeout is a coarse stand-in that at
  // least keeps this off the critical path.
  setTimeout(task, 200);
}

/** Warm one view's chunk. Repeat calls are free. */
export function prefetchView(view: ViewMode): void {
  if (warmed.has(view)) return;
  warmed.add(view);

  whenIdle(() => {
    VIEW_MODULES[view]().catch(() => {
      // A failed prefetch is not a failure: the renderer will import it again
      // when the user actually switches, and report that failure properly.
      warmed.delete(view);
    });
  });
}

/** Warm the views a reader is most likely to reach for next. */
export function prefetchAdjacentViews(current: ViewMode): void {
  for (const view of ADJACENT[current]) prefetchView(view);
}

/** Test helper — forgets what has been warmed. */
export function resetPrefetchCache(): void {
  warmed.clear();
}
