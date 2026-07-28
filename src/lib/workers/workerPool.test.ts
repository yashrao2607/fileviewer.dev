import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkerPool, workersSupported } from './workerPool';

/**
 * A stand-in for a real module worker.
 *
 * The pool's whole job is routing by task id and cleaning up after itself;
 * exercising that needs a worker whose timing the test controls, not a real one
 * whose scheduling it cannot.
 */
class FakeWorker implements Pick<Worker, 'postMessage' | 'terminate'> {
  static instances: FakeWorker[] = [];

  readonly posted: { id: string; type: string; payload?: unknown }[] = [];
  terminated = false;

  private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

  /** Set by a test to decide how each task resolves. */
  static behaviour: (payload: unknown) => { result?: unknown; error?: string } | 'hang' = (
    payload,
  ) => ({ result: payload });

  constructor() {
    FakeWorker.instances.push(this);
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  postMessage(message: { id: string; type: string; payload?: unknown }): void {
    this.posted.push(message);
    if (message.type !== 'execute') return;

    const outcome = FakeWorker.behaviour(message.payload);
    if (outcome === 'hang') return;

    // Asynchronous, like a real worker: a synchronous reply would let the pool
    // pass while relying on ordering it cannot rely on in production.
    queueMicrotask(() => this.emit('message', { data: { id: message.id, ...outcome } }));
  }

  emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  terminate(): void {
    this.terminated = true;
  }
}

const originalWorker = globalThis.Worker;

beforeEach(() => {
  FakeWorker.instances = [];
  FakeWorker.behaviour = (payload) => ({ result: payload });
  (globalThis as { Worker?: unknown }).Worker = FakeWorker;
});

afterEach(() => {
  (globalThis as { Worker?: unknown }).Worker = originalWorker;
  vi.useRealTimers();
});

describe('workersSupported', () => {
  it('reports whether the environment has workers at all', () => {
    expect(workersSupported()).toBe(true);

    (globalThis as { Worker?: unknown }).Worker = undefined;
    expect(workersSupported()).toBe(false);
  });
});

describe('WorkerPool', () => {
  it('resolves a task with the result the worker sent', async () => {
    const pool = new WorkerPool(2);
    await expect(pool.execute({ id: 'a', kind: 'parse', payload: 42 })).resolves.toBe(42);
    pool.terminate();
  });

  it('rejects with the error the worker reported', async () => {
    FakeWorker.behaviour = () => ({ error: 'the document is broken' });
    const pool = new WorkerPool(2);

    await expect(pool.execute({ id: 'a', kind: 'parse', payload: 1 })).rejects.toThrow(
      'the document is broken',
    );
    pool.terminate();
  });

  it('routes concurrent results to the right callers', async () => {
    // The routing table is the reason this class exists: one `onmessage` per
    // task would drop every result but the last.
    FakeWorker.behaviour = (payload) => ({ result: payload });
    const pool = new WorkerPool(4);

    const results = await Promise.all([
      pool.execute({ id: 'one', kind: 'parse', payload: 'first' }),
      pool.execute({ id: 'two', kind: 'parse', payload: 'second' }),
      pool.execute({ id: 'three', kind: 'convert', payload: 'third' }),
    ]);

    expect(results).toEqual(['first', 'second', 'third']);
    pool.terminate();
  });

  it('reuses a worker per kind rather than creating one per task', async () => {
    const pool = new WorkerPool(1);

    await pool.execute({ id: 'a', kind: 'parse', payload: 1 });
    await pool.execute({ id: 'b', kind: 'parse', payload: 2 });

    expect(FakeWorker.instances).toHaveLength(1);
    pool.terminate();
  });

  it('runs different kinds in different workers', async () => {
    const pool = new WorkerPool(4);

    await Promise.all([
      pool.execute({ id: 'a', kind: 'parse', payload: 1 }),
      pool.execute({ id: 'b', kind: 'diff', payload: 2 }),
    ]);

    expect(FakeWorker.instances.length).toBeGreaterThanOrEqual(2);
    pool.terminate();
  });

  it('refuses a task whose signal is already aborted', async () => {
    const pool = new WorkerPool(2);
    const controller = new AbortController();
    controller.abort();

    await expect(
      pool.execute({ id: 'a', kind: 'parse', payload: 1, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    pool.terminate();
  });

  it('cancels a running task and tells the worker to stop', async () => {
    FakeWorker.behaviour = () => 'hang';
    const pool = new WorkerPool(2);

    const pending = pool.execute({ id: 'a', kind: 'parse', payload: 1 });
    // Let the queue drain so the task is actually assigned to a worker.
    await Promise.resolve();

    pool.cancel('a');

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(FakeWorker.instances[0]?.posted.some((message) => message.type === 'cancel')).toBe(true);
    pool.terminate();
  });

  it('aborts through a signal as well as through cancel', async () => {
    FakeWorker.behaviour = () => 'hang';
    const pool = new WorkerPool(2);
    const controller = new AbortController();

    const pending = pool.execute({
      id: 'a',
      kind: 'parse',
      payload: 1,
      signal: controller.signal,
    });
    await Promise.resolve();
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    pool.terminate();
  });

  it('times a task out rather than waiting forever', async () => {
    vi.useFakeTimers();
    FakeWorker.behaviour = () => 'hang';
    const pool = new WorkerPool(2);

    const pending = pool.execute({ id: 'a', kind: 'parse', payload: 1, timeoutMs: 1000 });
    const assertion = expect(pending).rejects.toThrow(/did not finish/);

    await vi.advanceTimersByTimeAsync(1100);
    await assertion;
    pool.terminate();
  });

  it('runs high-priority work before low-priority work', async () => {
    const order: string[] = [];
    FakeWorker.behaviour = (payload) => {
      order.push(String(payload));
      return { result: payload };
    };

    // One slot, so the queue genuinely has to choose.
    const pool = new WorkerPool(1);

    const first = pool.execute({ id: 'blocker', kind: 'parse', payload: 'blocker' });
    const low = pool.execute({ id: 'low', kind: 'parse', payload: 'low', priority: 'low' });
    const high = pool.execute({ id: 'high', kind: 'parse', payload: 'high', priority: 'high' });

    await Promise.all([first, low, high]);

    expect(order[0]).toBe('blocker');
    expect(order.indexOf('high')).toBeLessThan(order.indexOf('low'));
    pool.terminate();
  });

  it('fails every task on a worker that errored, and drops the worker', async () => {
    FakeWorker.behaviour = () => 'hang';
    const pool = new WorkerPool(2);

    const pending = pool.execute({ id: 'a', kind: 'parse', payload: 1 });
    await Promise.resolve();

    const worker = FakeWorker.instances[0] as FakeWorker;
    worker.emit('error', { message: 'the worker died' });

    await expect(pending).rejects.toThrow('the worker died');
    expect(worker.terminated).toBe(true);
    pool.terminate();
  });

  it('rejects everything outstanding when the pool shuts down', async () => {
    FakeWorker.behaviour = () => 'hang';
    const pool = new WorkerPool(2);

    const pending = pool.execute({ id: 'a', kind: 'parse', payload: 1 });
    await Promise.resolve();

    pool.terminate();

    await expect(pending).rejects.toThrow(/shut down/);
    expect(FakeWorker.instances[0]?.terminated).toBe(true);
  });

  it('reports what it is doing', async () => {
    const pool = new WorkerPool(2);
    await pool.execute({ id: 'a', kind: 'parse', payload: 1 });

    const stats = pool.stats();
    expect(stats.pending).toBe(0);
    expect(stats.queued).toBe(0);
    expect(stats.workers.parse).toBe(1);
    pool.terminate();
  });

  it('refuses to run at all without worker support', async () => {
    (globalThis as { Worker?: unknown }).Worker = undefined;
    const pool = new WorkerPool(2);

    await expect(pool.execute({ id: 'a', kind: 'parse', payload: 1 })).rejects.toThrow(
      /unavailable/,
    );
  });

  it('ignores a cancel for a task it has never heard of', () => {
    const pool = new WorkerPool(2);
    expect(() => pool.cancel('nope')).not.toThrow();
    pool.terminate();
  });
});
