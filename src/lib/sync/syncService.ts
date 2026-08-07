import { durableStorage } from '@/lib/storage/durableStorage';
import { differs, mergeDocuments, stamp, unstamp } from './merge';
import { SYNCABLE } from './syncable';
import {
  deleteState,
  ensureFresh,
  pullState,
  pushState,
  type SyncConfig,
  type SyncSession,
  signInAnonymously,
  syncConfig,
} from './syncClient';
import { SyncQueue, type SyncStatus } from './syncQueue';

/**
 * Sync, assembled and switched off.
 *
 * Every piece of this was built separately and proven separately; this is what
 * joins them. The important property is the one that is easiest to lose here:
 * **a user who has not opted in makes no request at all.** Not a request that
 * fails, not a request to a disabled endpoint — none. `e2e/privacy.spec.ts`
 * asserts the application contacts no third-party origin, and that assertion is
 * the product, so nothing below runs until someone asks for it.
 *
 * The shape is deliberately modest. State is pulled once at startup and pushed
 * as it changes, which makes "my settings followed me to a new machine" work.
 * Two devices open simultaneously will not see each other's edits until one of
 * them reloads. Solving that properly needs a live channel and a conflict story
 * for every field in flight, and pretending otherwise would be worse than the
 * limitation.
 */

const ENABLED_KEY = 'fileview-sync-enabled';
const SESSION_KEY = 'fileview-sync-session';

export interface SyncState {
  enabled: boolean;
  status: SyncStatus;
  /** Set when sync could not start, in words a user can act on. */
  error: string | null;
}

type Listener = (state: SyncState) => void;

let config: SyncConfig | null = null;
let session: SyncSession | null = null;
let queue: SyncQueue | null = null;
let state: SyncState = { enabled: false, status: 'idle', error: null };
const listeners = new Set<Listener>();

function emit(patch: Partial<SyncState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener(state);
}

export function subscribeToSync(listener: Listener): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export function syncState(): SyncState {
  return state;
}

/** Whether this build could sync at all, regardless of the user's choice. */
export function syncAvailable(): boolean {
  return syncConfig() !== null;
}

async function readEnabled(): Promise<boolean> {
  return (await durableStorage.getItem(ENABLED_KEY)) === 'true';
}

async function readSession(): Promise<SyncSession | null> {
  const raw = await durableStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as SyncSession;
    return typeof parsed?.accessToken === 'string' && typeof parsed.userId === 'string'
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/** Everything syncable, as it currently sits in storage. */
async function snapshot(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};

  for (const entry of SYNCABLE) {
    const raw = await durableStorage.getItem(entry.key);
    if (!raw) continue;
    try {
      out[entry.key] = JSON.parse(raw);
    } catch {
      // A corrupt local value is not worth failing a sync over.
    }
  }

  return out;
}

/**
 * Merge what the server holds into what this device holds.
 *
 * Returns whether anything changed, because applying a merge means rebuilding
 * the stores — Zustand reads persisted state when a store is created, so there
 * is no way to swap it underneath a running app without reloading. Doing that
 * on every startup would be intolerable; doing it only when the merge actually
 * differs makes it rare and explicable.
 */
async function reconcile(): Promise<boolean> {
  if (!config || !session) return false;

  const remote = await pullState(config, session);
  const local = stamp(await snapshot(), Date.now());

  if (!remote) {
    // Nothing stored yet: this device seeds it.
    await pushState(config, session, unstamp(local));
    return false;
  }

  // The server's timestamps are not carried per field, so its document is
  // stamped as older than anything this device changed since. That makes local
  // edits win a genuine tie, which is the right bias for the person present.
  const merged = mergeDocuments(local, stamp(remote, 0));
  if (!differs(local, merged)) return false;

  for (const [key, payload] of Object.entries(unstamp(merged))) {
    await durableStorage.setItem(key, JSON.stringify(payload));
  }

  return true;
}

/**
 * Start syncing, creating an identity if there is not one already.
 *
 * Returns whether the caller should reload to pick up merged state.
 */
export async function enableSync(): Promise<{ ok: boolean; reload: boolean; error?: string }> {
  config = syncConfig();
  if (!config)
    return { ok: false, reload: false, error: 'Syncing is not available in this build.' };

  emit({ status: 'syncing', error: null });

  session = (await readSession()) ?? (await signInAnonymously(config));
  if (!session) {
    emit({ enabled: false, status: 'failed', error: 'Could not start syncing. Try again later.' });
    return { ok: false, reload: false, error: 'Could not start syncing.' };
  }

  await durableStorage.setItem(SESSION_KEY, JSON.stringify(session));
  await durableStorage.setItem(ENABLED_KEY, 'true');

  const reload = await reconcile();

  startQueue();
  emit({ enabled: true, status: 'idle', error: null });
  return { ok: true, reload };
}

/**
 * Stop syncing on this device.
 *
 * Leaves the server row alone: turning sync off on a laptop should not wipe the
 * copy a phone is still using. `forgetRemoteData` is the destructive one, and it
 * is a separate, explicit action.
 */
export async function disableSync(): Promise<void> {
  queue?.stop();
  queue = null;
  await durableStorage.setItem(ENABLED_KEY, 'false');
  emit({ enabled: false, status: 'idle', error: null });
}

/** Delete everything stored for this user, then stop syncing. */
export async function forgetRemoteData(): Promise<boolean> {
  if (!config || !session) return false;

  const fresh = await ensureFresh(config, session, fetch);
  if (fresh) session = fresh;

  const deleted = await deleteState(config, session);
  if (deleted) {
    await durableStorage.removeItem(SESSION_KEY);
    session = null;
    await disableSync();
  }

  return deleted;
}

function startQueue(): void {
  if (queue) return;

  queue = new SyncQueue(async (payload) => {
    if (!config || !session) return false;

    const fresh = await ensureFresh(config, session, fetch);
    if (!fresh) return false;
    session = fresh;
    await durableStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return pushState(config, session, payload);
  });

  queue.subscribe((status) => emit({ status }));

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => queue?.onReconnect());
  }
}

/**
 * Record that something syncable changed.
 *
 * Cheap and safe to call on every store write: the queue collapses edits and
 * does nothing at all when sync is off.
 */
export function noteLocalChange(): void {
  if (!state.enabled || !queue) return;
  void snapshot().then((current) => queue?.enqueue(current));
}

/**
 * Resume on load, if the user turned sync on previously.
 *
 * Returns whether merged state arrived that needs a reload. Does nothing —
 * makes no request — when sync was never enabled, which is the default and the
 * case the privacy guarantee is about.
 */
export async function resumeSync(): Promise<boolean> {
  if (!syncAvailable()) return false;
  if (!(await readEnabled())) return false;

  const result = await enableSync();
  return result.reload;
}

/** Test seam: forget everything this module is holding. */
export function resetSyncForTests(): void {
  queue?.stop();
  queue = null;
  config = null;
  session = null;
  listeners.clear();
  state = { enabled: false, status: 'idle', error: null };
}
