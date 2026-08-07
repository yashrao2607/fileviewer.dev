/**
 * Sync that survives being offline.
 *
 * This app is offline-first on purpose — it installs as a PWA, keeps working
 * with the network cut, and a test enforces that. So the sync layer cannot
 * assume a connection exists, and it cannot make the interface wait for one.
 *
 * The design is deliberately dull. There is no queue of individual edits to
 * replay, because replaying an ordered log across devices needs vector clocks
 * or a server that arbitrates, and neither is worth it for a few kilobytes of
 * preferences. Instead there is one pending snapshot: the latest state of this
 * device. Edits collapse into it, and a device that has been shut in a drawer
 * for a fortnight pushes the same thing whether it made one change or four
 * hundred.
 *
 * Nothing here throws. A sync failure is a normal outcome to be retried, not an
 * error the application should have to catch.
 */

export type SyncStatus = 'idle' | 'pending' | 'syncing' | 'offline' | 'failed';

export interface QueueOptions {
  /** Collapse rapid edits into one write. */
  debounceMs?: number;
  /** Ceiling for exponential backoff after a failure. */
  maxBackoffMs?: number;
  /** Injected for tests; defaults to the browser's view of connectivity. */
  isOnline?: () => boolean;
}

const DEFAULT_DEBOUNCE_MS = 2_000;
const DEFAULT_MAX_BACKOFF_MS = 5 * 60_000;

/**
 * Holds at most one pending snapshot and pushes it when it can.
 *
 * Deliberately not a store: it has no rendering concerns and nothing subscribes
 * to it except a status indicator, so keeping it a plain object avoids adding a
 * Zustand store whose only cross-store rule would be "call this on change".
 */
export class SyncQueue {
  private pending: Record<string, unknown> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;
  private failures = 0;
  private currentStatus: SyncStatus = 'idle';

  private readonly debounceMs: number;
  private readonly maxBackoffMs: number;
  private readonly isOnline: () => boolean;
  private readonly listeners = new Set<(status: SyncStatus) => void>();

  constructor(
    private readonly push: (snapshot: Record<string, unknown>) => Promise<boolean>,
    options: QueueOptions = {},
  ) {
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    this.maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
    this.isOnline = options.isOnline ?? (() => navigator.onLine !== false);
  }

  get status(): SyncStatus {
    return this.currentStatus;
  }

  /** Subscribe to status, for an indicator. Returns an unsubscribe. */
  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setStatus(status: SyncStatus): void {
    if (this.currentStatus === status) return;
    this.currentStatus = status;
    for (const listener of this.listeners) listener(status);
  }

  /**
   * Record the device's current state.
   *
   * Replaces whatever was pending rather than appending. Twenty edits while
   * offline are twenty versions of the same snapshot, and only the last one is
   * true — sending the earlier nineteen would be work whose only effect is to
   * be overwritten.
   */
  enqueue(snapshot: Record<string, unknown>): void {
    this.pending = snapshot;
    this.setStatus('pending');

    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.debounceMs);
  }

  /** Attempt the pending write now. Safe to call at any time. */
  async flush(): Promise<boolean> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.pending === null) {
      this.setStatus('idle');
      return true;
    }

    // Do not consume the snapshot: a failed attempt must leave it pending.
    if (this.inFlight) return false;

    if (!this.isOnline()) {
      this.setStatus('offline');
      return false;
    }

    this.inFlight = true;
    this.setStatus('syncing');

    const snapshot = this.pending;
    let accepted = false;
    try {
      accepted = await this.push(snapshot);
    } catch {
      // A rejected promise from the transport is the same outcome as a refusal.
      accepted = false;
    } finally {
      this.inFlight = false;
    }

    if (accepted) {
      // Only clear if nothing arrived while the request was in flight;
      // otherwise the newer snapshot would be dropped on the floor.
      if (this.pending === snapshot) this.pending = null;
      this.failures = 0;
      this.setStatus(this.pending === null ? 'idle' : 'pending');
      return true;
    }

    this.failures += 1;
    this.setStatus('failed');
    this.scheduleRetry();
    return false;
  }

  /**
   * Back off after a failure.
   *
   * Doubling from the debounce interval, capped. A device that cannot reach the
   * server should not keep asking every two seconds for a week — that is a
   * flat battery and, at scale, a bill.
   */
  private scheduleRetry(): void {
    const delay = Math.min(this.debounceMs * 2 ** this.failures, this.maxBackoffMs);
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  /** Coming back online is the one event worth reacting to immediately. */
  onReconnect(): void {
    this.failures = 0;
    if (this.pending !== null) void this.flush();
  }

  /** Whether anything is waiting to be sent. */
  get hasPending(): boolean {
    return this.pending !== null;
  }

  /** Stop all timers. For teardown and tests. */
  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.listeners.clear();
  }
}
