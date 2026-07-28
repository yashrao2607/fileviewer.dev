/// <reference lib="webworker" />

export interface WorkerRequest<P = unknown> {
  id: string;
  type: 'execute' | 'cancel';
  payload?: P;
}

export interface WorkerResponse<R = unknown> {
  id: string;
  result?: R;
  error?: string;
}

/**
 * Shared request/response plumbing for every pooled worker.
 *
 * Each worker only supplies the function that does the work; the id routing,
 * error shaping and cancellation bookkeeping are identical everywhere and
 * getting one of them subtly wrong in one worker is exactly the kind of bug
 * that only shows up under concurrency.
 */
export function serveWorker<P, R>(handle: (payload: P) => R | Promise<R>): void {
  /** Ids cancelled before their result was posted. */
  const cancelled = new Set<string>();

  self.addEventListener('message', async (event: MessageEvent<WorkerRequest<P>>) => {
    const { id, type, payload } = event.data;

    if (type === 'cancel') {
      cancelled.add(id);
      return;
    }

    try {
      const result = await handle(payload as P);
      // The caller stopped waiting; posting would only cost a structured clone
      // of a potentially large result.
      if (cancelled.delete(id)) return;

      const response: WorkerResponse<R> = { id, result };
      self.postMessage(response);
    } catch (error) {
      if (cancelled.delete(id)) return;

      const response: WorkerResponse<R> = {
        id,
        error: error instanceof Error ? error.message : 'The worker task failed.',
      };
      self.postMessage(response);
    }
  });
}
