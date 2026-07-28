/// <reference lib="webworker" />

import type { GraphData } from '@/lib/graph/graphAdapter';
import { computeLayout, type LayoutMode } from '@/lib/graph/layout';
import { serveWorker } from './harness';

export interface LayoutRequest {
  graph: GraphData;
  mode: LayoutMode;
  /** Fewer iterations for the first, rough pass. */
  iterations?: number;
}

export interface LayoutResponse {
  positions: [string, { x: number; y: number }][];
  computeMs: number;
}

/**
 * Layout runs off the main thread.
 *
 * A 3,000-node force layout is ~300 iterations of an O(n log n) pass — several
 * hundred milliseconds. On the main thread that is a visibly frozen tab; here
 * the UI keeps painting and the graph appears when it is ready.
 *
 * A Map is structured-cloneable, but entries survive every engine and make the
 * shape of the message obvious at the boundary.
 */
serveWorker<LayoutRequest, LayoutResponse>(({ graph, mode, iterations }) => {
  const started = performance.now();
  const positions = computeLayout(
    graph,
    mode,
    iterations !== undefined ? { iterations } : undefined,
  );

  return { positions: [...positions.entries()], computeMs: performance.now() - started };
});
