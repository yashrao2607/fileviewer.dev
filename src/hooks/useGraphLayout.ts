import { useEffect, useRef, useState } from 'react';
import type { GraphData } from '@/lib/graph/graphAdapter';
import { computeLayout, type LayoutMode, type Positions } from '@/lib/graph/layout';
import { perfMonitor } from '@/lib/performance/budgets';
import { createId } from '@/lib/utils';
import { workerPool, workersSupported } from '@/lib/workers/workerPool';
import type { LayoutRequest, LayoutResponse } from '@/workers/graphLayout.worker';

/** Below this, computing on the main thread is faster than starting a worker. */
const WORKER_THRESHOLD_NODES = 250;

/** Iterations for the first pass, so something appears quickly. */
const PREVIEW_ITERATIONS = 60;

export interface GraphLayoutState {
  positions: Positions;
  isComputing: boolean;
  /** True while showing the rough first pass. */
  isPreview: boolean;
  computeMs: number;
}

const EMPTY: GraphLayoutState = {
  positions: new Map(),
  isComputing: false,
  isPreview: false,
  computeMs: 0,
};

/**
 * Compute a graph layout, off the main thread when it is worth it.
 *
 * Two passes: a 60-iteration sketch that lands almost immediately, then the
 * full 300-iteration result. Watching the graph settle reads as responsive in a
 * way that a blank pane followed by a finished layout does not.
 */
export function useGraphLayout(graph: GraphData, mode: LayoutMode): GraphLayoutState {
  const [state, setState] = useState<GraphLayoutState>(EMPTY);
  const taskIds = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    const runInline = () => {
      const started = performance.now();
      const positions = computeLayout(graph, mode);
      const computeMs = performance.now() - started;
      perfMonitor.record('graphLayout', computeMs);
      if (!cancelled) setState({ positions, isComputing: false, isPreview: false, computeMs });
    };

    if (graph.nodes.length === 0) {
      setState(EMPTY);
      return;
    }

    // Small graphs: the round trip costs more than the computation. No worker
    // support at all: the graph still has to render, just on this thread.
    if (graph.nodes.length < WORKER_THRESHOLD_NODES || !workersSupported()) {
      runInline();
      return () => {
        cancelled = true;
      };
    }

    setState((previous) => ({ ...previous, isComputing: true }));

    const previewId = createId();
    const finalId = createId();
    taskIds.current = [previewId, finalId];

    const preview: LayoutRequest = { graph, mode, iterations: PREVIEW_ITERATIONS };
    const full: LayoutRequest = { graph, mode };

    workerPool
      .execute<LayoutResponse>({
        id: previewId,
        kind: 'graph-layout',
        payload: preview,
        // The sketch is what removes the blank pane, so it goes first.
        priority: 'high',
      })
      .then((response) => {
        if (cancelled) return;
        setState({
          positions: new Map(response.positions),
          isComputing: true,
          isPreview: true,
          computeMs: response.computeMs,
        });
      })
      .catch(() => {
        // The full pass below is the one that matters; a failed sketch only
        // means the spinner stays up a moment longer.
      });

    workerPool
      .execute<LayoutResponse>({
        id: finalId,
        kind: 'graph-layout',
        payload: full,
        priority: 'low',
      })
      .then((response) => {
        if (cancelled) return;
        perfMonitor.record('graphLayout', response.computeMs);
        setState({
          positions: new Map(response.positions),
          isComputing: false,
          isPreview: false,
          computeMs: response.computeMs,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        // A worker that failed or timed out must not leave an empty canvas.
        console.warn('[graph] layout failed in the worker; computing inline.', error);
        runInline();
      });

    return () => {
      cancelled = true;
      for (const id of taskIds.current) workerPool.cancel(id);
      taskIds.current = [];
    };
  }, [graph, mode]);

  return state;
}
