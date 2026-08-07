import type { StateStorage } from 'zustand/middleware';

/**
 * Where persisted state actually lives.
 *
 * Zustand's `persist` defaults to `localStorage`, which is the least durable
 * store a browser offers. Safari's Intelligent Tracking Prevention deletes it
 * after seven days without a visit; Chrome and Firefox evict it first under
 * storage pressure; any "clear browsing data" takes it. That is the whole
 * reported bug — a user returns after a while and their settings, themes,
 * schemas and saved queries are gone. Nothing was failing to save; it was being
 * thrown away afterwards.
 *
 * IndexedDB is not immune to a deliberate clear, but it is not first in line for
 * eviction and, once the origin is granted persistent storage, is exempt from
 * the seven-day rule entirely. See `requestPersistence`.
 *
 * Reads fall back to `localStorage` and migrate what they find, so an existing
 * user keeps their work rather than being handed a clean slate by the fix.
 */

const DB_NAME = 'fileview-state';
const DB_VERSION = 1;
const STORE = 'keyval';

let db: IDBDatabase | null = null;
let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (db) return Promise.resolve(db);
  if (opening) return opening;

  opening = new Promise<IDBDatabase | null>((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
    };

    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    // Private browsing and storage-blocked contexts reject the open. Falling
    // back to localStorage is worse than IndexedDB but far better than losing
    // the user's settings for the session.
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });

  return opening;
}

function readIdb(key: string): Promise<string | null> {
  return open().then(
    (database) =>
      new Promise<string | null>((resolve) => {
        if (!database) {
          resolve(null);
          return;
        }

        const request = database.transaction(STORE, 'readonly').objectStore(STORE).get(key);
        request.onsuccess = () => resolve((request.result as string | undefined) ?? null);
        request.onerror = () => resolve(null);
      }),
  );
}

function writeIdb(key: string, value: string): Promise<void> {
  return open().then(
    (database) =>
      new Promise<void>((resolve) => {
        if (!database) {
          resolve();
          return;
        }

        const request = database.transaction(STORE, 'readwrite').objectStore(STORE).put(value, key);
        // Resolve either way: a failed write must not reject into Zustand's
        // rehydration path, which would leave the store unusable.
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      }),
  );
}

function deleteIdb(key: string): Promise<void> {
  return open().then(
    (database) =>
      new Promise<void>((resolve) => {
        if (!database) {
          resolve();
          return;
        }

        const request = database.transaction(STORE, 'readwrite').objectStore(STORE).delete(key);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      }),
  );
}

/** `localStorage` access that cannot throw. Blocked contexts make it throw. */
function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Quota exceeded, or storage blocked. IndexedDB is the real store.
  }
}

/**
 * Keys whose value must also stay in `localStorage`.
 *
 * `public/theme-bootstrap.js` runs before the bundle and reads the resolved
 * theme synchronously, so the page paints in the right palette on the first
 * frame. IndexedDB has no synchronous read, so moving the settings key there
 * outright would reintroduce the light/dark flash that script exists to
 * prevent. The mirror is a cache for one reader, not the source of truth.
 */
const SYNCHRONOUS_MIRRORS = new Set(['fileview-settings']);

export const durableStorage: StateStorage = {
  async getItem(key) {
    const stored = await readIdb(key);
    if (stored !== null) return stored;

    // Nothing in IndexedDB: either a first run, or a user whose state predates
    // this change. Adopt whatever localStorage has and move it across, so the
    // fix does not itself wipe the data it was written to protect.
    const legacy = readLocal(key);
    if (legacy !== null) await writeIdb(key, legacy);

    return legacy;
  },

  async setItem(key, value) {
    await writeIdb(key, value);
    if (SYNCHRONOUS_MIRRORS.has(key)) writeLocal(key, value);
  },

  async removeItem(key) {
    await deleteIdb(key);
    if (SYNCHRONOUS_MIRRORS.has(key)) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Nothing to do; the durable copy is already gone.
      }
    }
  },
};

export interface StorageState {
  /** Whether the browser has promised not to evict this origin's data. */
  persisted: boolean;
  /** Bytes in use, when the browser will say. */
  usage: number | null;
  /** Bytes available, when the browser will say. */
  quota: number | null;
}

/**
 * Ask the browser to stop evicting this origin.
 *
 * The single most effective thing available here, and the direct fix for the
 * reported problem: a persisted origin is exempt from Safari's seven-day
 * deletion and is not evicted under storage pressure.
 *
 * Deliberately not called on load. Firefox prompts the user, and a permission
 * request from a page someone has just arrived at is refused as reflex — and a
 * refusal is remembered. Call it once the visitor has done something that
 * implies they intend to come back, which is what makes the request legible.
 */
export async function requestPersistence(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;

  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** What the browser will tell us about this origin's storage. */
export async function storageState(): Promise<StorageState> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { persisted: false, usage: null, quota: null };
  }

  try {
    const persisted = (await navigator.storage.persisted?.()) ?? false;
    const estimate = (await navigator.storage.estimate?.()) ?? {};

    return {
      persisted,
      usage: estimate.usage ?? null,
      quota: estimate.quota ?? null,
    };
  } catch {
    return { persisted: false, usage: null, quota: null };
  }
}
