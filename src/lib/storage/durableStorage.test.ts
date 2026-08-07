import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { durableStorage, requestPersistence, storageState } from './durableStorage';

/**
 * The storage move, tested for the thing that would make it worse than the bug.
 *
 * Switching where state lives is one of the few changes that can destroy the
 * data it was meant to protect: existing users have their settings, themes and
 * saved queries in `localStorage`, and a naive switch to IndexedDB hands every
 * one of them a clean slate. The migration path is the part worth testing.
 */
describe('durable storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips a value', async () => {
    await durableStorage.setItem('round-trip', '{"a":1}');
    expect(await durableStorage.getItem('round-trip')).toBe('{"a":1}');
  });

  it('returns null for a key it has never seen', async () => {
    expect(await durableStorage.getItem('never-written')).toBeNull();
  });

  /**
   * The migration. A user upgrading has their work in localStorage and nothing
   * in IndexedDB; reading must find it rather than reporting an empty store.
   */
  it('adopts a value left behind in localStorage', async () => {
    window.localStorage.setItem('legacy-key', '{"theme":"nord"}');

    expect(await durableStorage.getItem('legacy-key')).toBe('{"theme":"nord"}');
  });

  it('copies the adopted value across, so the next read no longer needs it', async () => {
    window.localStorage.setItem('migrated-key', '{"kept":true}');
    await durableStorage.getItem('migrated-key');

    // Remove the old copy: if the migration worked, the value survives without it.
    window.localStorage.removeItem('migrated-key');

    expect(await durableStorage.getItem('migrated-key')).toBe('{"kept":true}');
  });

  /**
   * The whole point of the change. Safari deletes localStorage after seven days
   * without a visit, so surviving its loss is the behaviour being bought.
   */
  it('keeps state after localStorage is cleared entirely', async () => {
    await durableStorage.setItem('fileview-queries', '{"saved":["$.items[*]"]}');
    window.localStorage.clear();

    expect(await durableStorage.getItem('fileview-queries')).toBe('{"saved":["$.items[*]"]}');
  });

  it('removes a value from both stores', async () => {
    await durableStorage.setItem('fileview-settings', '{"theme":"dark"}');
    await durableStorage.removeItem('fileview-settings');

    expect(await durableStorage.getItem('fileview-settings')).toBeNull();
    expect(window.localStorage.getItem('fileview-settings')).toBeNull();
  });

  /**
   * `public/theme-bootstrap.js` reads this key synchronously before the bundle
   * runs, to set the theme class before first paint. IndexedDB has no
   * synchronous read, so without the mirror that script silently starts
   * failing and every visit flashes the wrong palette.
   */
  it('mirrors the settings key to localStorage for the pre-paint theme script', async () => {
    await durableStorage.setItem('fileview-settings', '{"state":{"theme":"light"}}');

    expect(window.localStorage.getItem('fileview-settings')).toBe('{"state":{"theme":"light"}}');
  });

  it('mirrors nothing else, so localStorage does not become the store again', async () => {
    await durableStorage.setItem('fileview-themes', '{"custom":[]}');

    expect(window.localStorage.getItem('fileview-themes')).toBeNull();
  });

  /**
   * Private browsing and storage-blocked contexts reject the IndexedDB open.
   * Persisted state is a convenience; refusing to start is not an acceptable
   * response to losing it.
   */
  it('degrades quietly when localStorage throws', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    });

    await expect(durableStorage.setItem('blocked-key', '{}')).resolves.toBeUndefined();
  });
});

describe('storage permission', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports false where the browser has no storage manager', async () => {
    vi.stubGlobal('navigator', {});

    expect(await requestPersistence()).toBe(false);
    expect(await storageState()).toEqual({ persisted: false, usage: null, quota: null });
  });

  it('does not ask again once the origin is already persisted', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', {
      storage: { persisted: vi.fn().mockResolvedValue(true), persist },
    });

    expect(await requestPersistence()).toBe(true);
    // A second prompt for a permission already granted is noise, and in some
    // browsers a refusal is remembered.
    expect(persist).not.toHaveBeenCalled();
  });

  it('asks when the origin is not yet persisted', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', {
      storage: { persisted: vi.fn().mockResolvedValue(false), persist },
    });

    expect(await requestPersistence()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
  });

  it('treats a refusal as an answer, not an error', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(false),
        persist: vi.fn().mockRejectedValue(new Error('denied')),
      },
    });

    await expect(requestPersistence()).resolves.toBe(false);
  });

  it('reports usage when the browser will estimate it', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: vi.fn().mockResolvedValue(true),
        estimate: vi.fn().mockResolvedValue({ usage: 1024, quota: 8192 }),
      },
    });

    expect(await storageState()).toEqual({ persisted: true, usage: 1024, quota: 8192 });
  });
});
