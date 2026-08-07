import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncQueue } from './syncQueue';

/**
 * The queue, tested for the ways sync loses work.
 *
 * An app that installs as a PWA and is tested with the network cut cannot have
 * a sync layer that assumes a connection. The interesting cases are all about
 * what happens to an edit made while there is nowhere to send it.
 */
describe('sync queue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const online = () => true;
  const offline = () => false;

  it('collapses rapid edits into a single write', async () => {
    const push = vi.fn().mockResolvedValue(true);
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: online });

    queue.enqueue({ a: 1 });
    queue.enqueue({ a: 2 });
    queue.enqueue({ a: 3 });
    await vi.advanceTimersByTimeAsync(150);

    // Three versions of the same snapshot; only the last one is true.
    expect(push).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledWith({ a: 3 });
    queue.stop();
  });

  it('holds the edit while offline instead of losing it', async () => {
    const push = vi.fn().mockResolvedValue(true);
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: offline });

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);

    expect(push).not.toHaveBeenCalled();
    expect(queue.hasPending).toBe(true);
    expect(queue.status).toBe('offline');
    queue.stop();
  });

  it('sends what it was holding as soon as the network returns', async () => {
    const push = vi.fn().mockResolvedValue(true);
    let connected = false;
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: () => connected });

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);
    expect(push).not.toHaveBeenCalled();

    connected = true;
    queue.onReconnect();
    await vi.advanceTimersByTimeAsync(10);

    expect(push).toHaveBeenCalledWith({ a: 1 });
    queue.stop();
  });

  /**
   * The failure that would quietly lose a day's work: treating a rejected write
   * as done. The snapshot has to survive until the server actually takes it.
   */
  it('keeps the snapshot pending when the server refuses it', async () => {
    const push = vi.fn().mockResolvedValue(false);
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: online });

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);

    expect(queue.hasPending).toBe(true);
    expect(queue.status).toBe('failed');
    queue.stop();
  });

  it('treats a thrown transport error as a refusal, not a crash', async () => {
    const push = vi.fn().mockRejectedValue(new Error('network down'));
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: online });

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);

    // The rejection was absorbed: the snapshot is still queued, and nothing
    // propagated out of the queue into the application.
    expect(push).toHaveBeenCalledOnce();
    expect(queue.hasPending).toBe(true);
    expect(queue.status).toBe('failed');
    queue.stop();
  });

  it('backs off after repeated failures rather than hammering the server', async () => {
    const push = vi.fn().mockResolvedValue(false);
    const queue = new SyncQueue(push, { debounceMs: 100, maxBackoffMs: 10_000, isOnline: online });

    queue.enqueue({ a: 1 });
    // Debounce elapses at 100ms; the write fails there and schedules a retry.
    await vi.advanceTimersByTimeAsync(100);
    expect(push).toHaveBeenCalledTimes(1);

    // Backoff is debounce x 2^1 = 200ms, so nothing at +150...
    await vi.advanceTimersByTimeAsync(150);
    expect(push).toHaveBeenCalledTimes(1);

    // ...and the retry at +200.
    await vi.advanceTimersByTimeAsync(60);
    expect(push).toHaveBeenCalledTimes(2);

    queue.stop();
  });

  /**
   * An edit made while a request is in flight must not be swallowed by that
   * request succeeding — it describes a state the server has not been told.
   */
  it('does not discard an edit that arrives mid-request', async () => {
    let release: (value: boolean) => void = () => {};
    const push = vi.fn().mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve;
        }),
    );
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: online });

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);

    queue.enqueue({ a: 2 });
    release(true);
    await vi.advanceTimersByTimeAsync(10);

    expect(queue.hasPending).toBe(true);
    queue.stop();
  });

  it('reports status so an indicator can tell the truth', async () => {
    const push = vi.fn().mockResolvedValue(true);
    const queue = new SyncQueue(push, { debounceMs: 100, isOnline: online });
    const seen: string[] = [];
    queue.subscribe((status) => seen.push(status));

    queue.enqueue({ a: 1 });
    await vi.advanceTimersByTimeAsync(150);

    expect(seen).toEqual(['pending', 'syncing', 'idle']);
    queue.stop();
  });

  it('does nothing when flushed with nothing to send', async () => {
    const push = vi.fn().mockResolvedValue(true);
    const queue = new SyncQueue(push, { isOnline: online });

    expect(await queue.flush()).toBe(true);
    expect(push).not.toHaveBeenCalled();
    queue.stop();
  });
});
