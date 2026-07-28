export type WorkerKind = 'parse' | 'convert' | 'diff' | 'graph-layout';

export type TaskPriority = 'high' | 'normal' | 'low';

export interface WorkerTask<P = unknown> {
  id: string;
  kind: WorkerKind;
  payload: P;
  priority?: TaskPriority;
  signal?: AbortSignal;
  /** Overrides the per-kind default. */
  timeoutMs?: number;
}

interface WorkerRequest {
  id: string;
  type: 'execute' | 'cancel';
  payload?: unknown;
}

interface WorkerResponse {
  id: string;
  result?: unknown;
  error?: string;
}

/**
 * Per-kind timeouts.
 *
 * A hung worker is worse than a slow one: without a deadline the caller waits
 * forever and the pool slot never frees. The values come from the work each
 * kind actually does on its largest supported input.
 */
const TIMEOUTS: Record<WorkerKind, number> = {
  parse: 30_000,
  convert: 30_000,
  diff: 15_000,
  'graph-layout': 15_000,
};

/** Workers are terminated after this long idle, to give the memory back. */
const IDLE_TERMINATE_MS = 30_000;

/** Ceiling per kind. Two gives parallelism without exhausting memory. */
const MAX_WORKERS_PER_KIND = 2;

const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };

/**
 * Worker constructors, declared statically.
 *
 * `new Worker(new URL(...))` has to be statically analysable for the bundler to
 * emit the worker chunk — a template string built from a variable produces a
 * runtime 404 in production and works fine in dev, which is the worst kind of
 * bug. The registry keeps the URLs literal.
 */
const FACTORIES: Record<WorkerKind, () => Worker> = {
  parse: () =>
    new Worker(new URL('../../workers/parse.worker.ts', import.meta.url), { type: 'module' }),
  convert: () =>
    new Worker(new URL('../../workers/convert.worker.ts', import.meta.url), { type: 'module' }),
  diff: () =>
    new Worker(new URL('../../workers/diff.worker.ts', import.meta.url), { type: 'module' }),
  'graph-layout': () =>
    new Worker(new URL('../../workers/graphLayout.worker.ts', import.meta.url), { type: 'module' }),
};

interface PendingTask {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  timeoutId: ReturnType<typeof setTimeout>;
  task: WorkerTask;
  worker: Worker | null;
  onAbort: (() => void) | null;
}

interface PooledWorker {
  worker: Worker;
  /** Number of tasks currently routed to it. */
  load: number;
  idleTimer: ReturnType<typeof setTimeout> | null;
}

export interface PoolStats {
  pending: number;
  queued: number;
  active: number;
  workers: Record<string, number>;
}

/** True when this environment can run module workers at all. */
export function workersSupported(): boolean {
  return typeof Worker !== 'undefined';
}

/**
 * Message-routed worker pool.
 *
 * The routing table is the whole point. A worker has one `message` handler for
 * its entire life and responses are dispatched by task id; the obvious
 * alternative — reassigning `onmessage` per task — silently drops results the
 * moment two tasks overlap, and overlapping is the normal case.
 */
export class WorkerPool {
  private readonly pools = new Map<WorkerKind, PooledWorker[]>();
  private readonly pending = new Map<string, PendingTask>();
  private queue: WorkerTask[] = [];
  private activeCount = 0;
  private readonly maxConcurrent: number;

  constructor(maxConcurrent?: number) {
    const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
    this.maxConcurrent = Math.max(1, Math.min(maxConcurrent ?? cores, 4));
  }

  execute<T>(task: WorkerTask): Promise<T> {
    if (task.signal?.aborted) {
      return Promise.reject(new DOMException('Task aborted', 'AbortError'));
    }
    if (!workersSupported()) {
      return Promise.reject(new Error('Web Workers are unavailable in this environment.'));
    }

    return new Promise<T>((resolve, reject) => {
      const timeoutMs = task.timeoutMs ?? TIMEOUTS[task.kind];
      const timeoutId = setTimeout(() => {
        this.settle(task.id, () =>
          reject(new Error(`The ${task.kind} task did not finish within ${timeoutMs / 1000}s.`)),
        );
      }, timeoutMs);

      const onAbort = task.signal ? () => this.cancel(task.id) : null;
      task.signal?.addEventListener('abort', onAbort as () => void, { once: true });

      this.pending.set(task.id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timeoutId,
        task,
        worker: null,
        onAbort,
      });

      this.queue.push(task);
      this.processQueue();
    });
  }

  /** Remove a queued or running task, rejecting its promise. */
  cancel(taskId: string): void {
    const pending = this.pending.get(taskId);
    if (!pending) {
      this.queue = this.queue.filter((task) => task.id !== taskId);
      return;
    }

    // A running task also has to be told to stop, or the worker keeps burning
    // CPU on a result nobody will read.
    if (pending.worker) {
      const request: WorkerRequest = { id: taskId, type: 'cancel' };
      pending.worker.postMessage(request);
    } else {
      this.queue = this.queue.filter((task) => task.id !== taskId);
    }

    this.settle(taskId, () => pending.reject(new DOMException('Task cancelled', 'AbortError')));
  }

  terminate(): void {
    // Snapshot first: `settle` mutates the map it would otherwise be iterating.
    for (const [id, pending] of [...this.pending]) {
      this.settle(id, () => pending.reject(new Error('The worker pool was shut down.')));
    }

    for (const pool of this.pools.values()) {
      for (const entry of pool) {
        if (entry.idleTimer) clearTimeout(entry.idleTimer);
        entry.worker.terminate();
      }
    }

    this.pools.clear();
    this.queue = [];
    this.activeCount = 0;
  }

  stats(): PoolStats {
    const workers: Record<string, number> = {};
    for (const [kind, pool] of this.pools) workers[kind] = pool.length;

    return {
      pending: this.pending.size,
      queued: this.queue.length,
      active: this.activeCount,
      workers,
    };
  }

  private processQueue(): void {
    if (this.queue.length === 0) return;

    // Sorting on drain rather than on insert keeps `execute` O(1) and still
    // honours a high-priority task that arrived after a low-priority one.
    this.queue.sort(
      (a, b) => PRIORITY_ORDER[a.priority ?? 'normal'] - PRIORITY_ORDER[b.priority ?? 'normal'],
    );

    while (this.queue.length > 0 && this.activeCount < this.maxConcurrent) {
      const task = this.queue.shift();
      if (!task) break;

      const pending = this.pending.get(task.id);
      if (!pending) continue;

      if (task.signal?.aborted) {
        this.settle(task.id, () => pending.reject(new DOMException('Task aborted', 'AbortError')));
        continue;
      }

      const entry = this.acquire(task.kind);
      pending.worker = entry.worker;
      entry.load++;
      this.cancelIdleTimer(entry);
      this.activeCount++;

      const request: WorkerRequest = { id: task.id, type: 'execute', payload: task.payload };
      entry.worker.postMessage(request);
    }
  }

  private acquire(kind: WorkerKind): PooledWorker {
    let pool = this.pools.get(kind);
    if (!pool) {
      pool = [];
      this.pools.set(kind, pool);
    }

    const idle = pool.find((entry) => entry.load === 0);
    if (idle) return idle;

    if (pool.length < MAX_WORKERS_PER_KIND) {
      const worker = FACTORIES[kind]();
      const entry: PooledWorker = { worker, load: 0, idleTimer: null };

      worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
        this.routeResponse(kind, entry, event.data);
      });
      worker.addEventListener('error', (event) => {
        this.routeWorkerError(kind, entry, event.message);
      });

      pool.push(entry);
      return entry;
    }

    // Everything is busy; hand the task to the least-loaded worker and let it
    // queue there rather than growing the pool without bound.
    return pool.reduce(
      (least, entry) => (entry.load < least.load ? entry : least),
      pool[0] as PooledWorker,
    );
  }

  private routeResponse(kind: WorkerKind, entry: PooledWorker, data: WorkerResponse): void {
    const pending = this.pending.get(data.id);
    // Already cancelled or timed out; the result is no longer wanted.
    if (!pending) {
      entry.load = Math.max(0, entry.load - 1);
      this.scheduleIdleTermination(kind, entry);
      return;
    }

    this.settle(data.id, () => {
      if (data.error) pending.reject(new Error(data.error));
      else pending.resolve(data.result);
    });

    entry.load = Math.max(0, entry.load - 1);
    this.scheduleIdleTermination(kind, entry);
  }

  /**
   * A worker that threw outside a task handler is unusable. Every task routed
   * to it is failed and the worker is dropped, so the next task builds a fresh
   * one rather than posting into a dead thread.
   */
  private routeWorkerError(kind: WorkerKind, entry: PooledWorker, message: string): void {
    for (const [id, pending] of [...this.pending]) {
      if (pending.worker !== entry.worker) continue;
      this.settle(id, () => pending.reject(new Error(message || 'The worker failed.')));
    }

    const pool = this.pools.get(kind);
    if (pool)
      this.pools.set(
        kind,
        pool.filter((candidate) => candidate !== entry),
      );

    if (entry.idleTimer) clearTimeout(entry.idleTimer);
    entry.worker.terminate();
  }

  /** Clear a task's bookkeeping exactly once, then run its settlement. */
  private settle(taskId: string, run: () => void): void {
    const pending = this.pending.get(taskId);
    if (!pending) return;

    clearTimeout(pending.timeoutId);
    if (pending.onAbort) pending.task.signal?.removeEventListener('abort', pending.onAbort);
    this.pending.delete(taskId);
    if (pending.worker) this.activeCount = Math.max(0, this.activeCount - 1);

    run();
    this.processQueue();
  }

  private cancelIdleTimer(entry: PooledWorker): void {
    if (!entry.idleTimer) return;
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }

  private scheduleIdleTermination(kind: WorkerKind, entry: PooledWorker): void {
    if (entry.load > 0) return;
    this.cancelIdleTimer(entry);

    entry.idleTimer = setTimeout(() => {
      if (entry.load > 0) return;
      const pool = this.pools.get(kind);
      if (pool)
        this.pools.set(
          kind,
          pool.filter((candidate) => candidate !== entry),
        );
      entry.worker.terminate();
    }, IDLE_TERMINATE_MS);
  }
}

/** Shared pool. One per document; workers are expensive to create. */
export const workerPool = new WorkerPool();
