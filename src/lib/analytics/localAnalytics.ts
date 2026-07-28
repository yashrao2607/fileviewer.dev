export type AnalyticsEventType =
  | 'app_loaded'
  | 'file_opened'
  | 'view_switched'
  | 'search_executed'
  | 'conversion_performed'
  | 'diff_viewed'
  | 'schema_validated'
  | 'query_executed'
  | 'theme_changed'
  | 'command_used'
  | 'error_occurred'
  | 'performance_violation';

export interface AnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  timestamp: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface UsageStats {
  totalEvents: number;
  filesOpened: number;
  filesByFormat: Record<string, number>;
  viewsUsed: Record<string, number>;
  searches: number;
  conversions: number;
  queries: number;
  validations: number;
  errors: number;
  performanceViolations: number;
  activeDays: number;
  firstSeen: number | null;
  lastSeen: number | null;
}

export const EMPTY_STATS: UsageStats = {
  totalEvents: 0,
  filesOpened: 0,
  filesByFormat: {},
  viewsUsed: {},
  searches: 0,
  conversions: 0,
  queries: 0,
  validations: 0,
  errors: 0,
  performanceViolations: 0,
  activeDays: 0,
  firstSeen: null,
  lastSeen: null,
};

const DB_NAME = 'fileview-analytics';
const DB_VERSION = 1;
const STORE = 'events';

/** Events kept before the oldest are pruned. */
const MAX_EVENTS = 5000;

/** How long a batch waits before being written. */
const FLUSH_MS = 15_000;

/**
 * Usage statistics that never leave the device.
 *
 * IndexedDB rather than localStorage because the writes are frequent and
 * asynchronous, and a synchronous write on the main thread every time the user
 * switches a view is a jank source for no benefit.
 *
 * Nothing here identifies a file: filenames and contents are deliberately never
 * recorded, only the format and the shape of the interaction. That constraint
 * is what makes it safe to keep at all — and it means the dashboard can be
 * shown to the user as their own data, because it is.
 */
class LocalAnalytics {
  private db: IDBDatabase | null = null;
  private opening: Promise<IDBDatabase | null> | null = null;
  private batch: AnalyticsEvent[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private enabled = true;

  /** Turn collection on or off. Off also stops anything already batched. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.batch = [];
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private open(): Promise<IDBDatabase | null> {
    if (this.db) return Promise.resolve(this.db);
    if (this.opening) return this.opening;

    this.opening = new Promise<IDBDatabase | null>((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp');
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      // Private browsing and storage-blocked contexts reject the open. Losing
      // usage stats is not worth surfacing to the user.
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });

    return this.opening;
  }

  /** Begin batching. Safe to call more than once. */
  start(): void {
    if (this.timer !== null || typeof window === 'undefined') return;
    this.timer = setInterval(() => void this.flush(), FLUSH_MS);

    // A closing tab would otherwise lose everything since the last flush.
    window.addEventListener('pagehide', () => void this.flush());
  }

  stop(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  track(type: AnalyticsEventType, metadata?: AnalyticsEvent['metadata']): void {
    if (!this.enabled) return;

    this.batch.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      type,
      timestamp: Date.now(),
      ...(metadata ? { metadata } : {}),
    });

    if (this.batch.length >= 50) void this.flush();
  }

  async flush(): Promise<void> {
    if (this.batch.length === 0) return;

    const db = await this.open();
    if (!db) {
      this.batch = [];
      return;
    }

    const pending = this.batch;
    this.batch = [];

    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      for (const event of pending) store.put(event);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
      transaction.onabort = () => resolve();
    });

    await this.prune();
  }

  /** Drop the oldest events once the store is over its ceiling. */
  private async prune(): Promise<void> {
    const db = await this.open();
    if (!db) return;

    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const countRequest = store.count();

      countRequest.onsuccess = () => {
        const excess = countRequest.result - MAX_EVENTS;
        if (excess <= 0) {
          resolve();
          return;
        }

        let removed = 0;
        const cursorRequest = store.index('timestamp').openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor || removed >= excess) {
            resolve();
            return;
          }
          cursor.delete();
          removed++;
          cursor.continue();
        };
        cursorRequest.onerror = () => resolve();
      };

      countRequest.onerror = () => resolve();
    });
  }

  async allEvents(): Promise<AnalyticsEvent[]> {
    await this.flush();
    const db = await this.open();
    if (!db) return [];

    return new Promise<AnalyticsEvent[]>((resolve) => {
      const transaction = db.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as AnalyticsEvent[]);
      request.onerror = () => resolve([]);
    });
  }

  async stats(): Promise<UsageStats> {
    return summarise(await this.allEvents());
  }

  async clear(): Promise<void> {
    this.batch = [];
    const db = await this.open();
    if (!db) return;

    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  }
}

/** Roll a list of events up into the numbers the dashboard shows. */
export function summarise(events: readonly AnalyticsEvent[]): UsageStats {
  if (events.length === 0) return EMPTY_STATS;

  const stats: UsageStats = {
    ...EMPTY_STATS,
    filesByFormat: {},
    viewsUsed: {},
    totalEvents: events.length,
  };

  const days = new Set<string>();
  let first = Number.POSITIVE_INFINITY;
  let last = 0;

  for (const event of events) {
    first = Math.min(first, event.timestamp);
    last = Math.max(last, event.timestamp);
    days.add(new Date(event.timestamp).toISOString().slice(0, 10));

    switch (event.type) {
      case 'file_opened': {
        stats.filesOpened++;
        const format = String(event.metadata?.format ?? 'unknown');
        stats.filesByFormat[format] = (stats.filesByFormat[format] ?? 0) + 1;
        break;
      }
      case 'view_switched': {
        const view = String(event.metadata?.view ?? 'unknown');
        stats.viewsUsed[view] = (stats.viewsUsed[view] ?? 0) + 1;
        break;
      }
      case 'search_executed':
        stats.searches++;
        break;
      case 'conversion_performed':
        stats.conversions++;
        break;
      case 'query_executed':
        stats.queries++;
        break;
      case 'schema_validated':
        stats.validations++;
        break;
      case 'error_occurred':
        stats.errors++;
        break;
      case 'performance_violation':
        stats.performanceViolations++;
        break;
      default:
        break;
    }
  }

  stats.activeDays = days.size;
  stats.firstSeen = Number.isFinite(first) ? first : null;
  stats.lastSeen = last || null;

  return stats;
}

export const analytics = new LocalAnalytics();
