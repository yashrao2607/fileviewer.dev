import { describe, expect, it } from 'vitest';
import { differs, mergeDocuments, type SyncDocument, stamp, unstamp } from './merge';

/**
 * The merge, tested for the failure that would make sync worse than no sync.
 *
 * Whole-document last-write-wins looks correct in every manual test — one
 * device, one change, the change survives. It only fails when two devices each
 * changed something different, which is the entire point of sync, and it fails
 * silently: the losing edit is simply gone, with nothing to indicate it existed.
 */
describe('merging two devices', () => {
  const laptop: SyncDocument = {
    'fileview-settings': {
      fontSize: { value: 15, at: 1_000 },
      theme: { value: 'dark', at: 1_000 },
    },
  };

  it('keeps edits to different fields, which are not a conflict at all', () => {
    const phone: SyncDocument = {
      'fileview-settings': { theme: { value: 'nord', at: 2_000 } },
    };

    const merged = mergeDocuments(laptop, phone);

    // The phone never touched fontSize. A document-level overwrite would have
    // discarded it anyway, and the user would never know which device did it.
    expect(merged['fileview-settings']?.fontSize?.value).toBe(15);
    expect(merged['fileview-settings']?.theme?.value).toBe('nord');
  });

  it('lets the later write win when both devices changed the same field', () => {
    const phone: SyncDocument = {
      'fileview-settings': { theme: { value: 'nord', at: 2_000 } },
    };

    expect(mergeDocuments(laptop, phone)['fileview-settings']?.theme?.value).toBe('nord');
  });

  it('ignores an older write, however recently it arrived', () => {
    const stalePhone: SyncDocument = {
      'fileview-settings': { theme: { value: 'solarized', at: 500 } },
    };

    // Arriving late is not the same as being newer — a device that was offline
    // for a week must not overwrite a change made yesterday.
    expect(mergeDocuments(laptop, stalePhone)['fileview-settings']?.theme?.value).toBe('dark');
  });

  it('prefers the local value on an exact tie', () => {
    const tied: SyncDocument = {
      'fileview-settings': { theme: { value: 'nord', at: 1_000 } },
    };

    expect(mergeDocuments(laptop, tied)['fileview-settings']?.theme?.value).toBe('dark');
  });

  it('adopts a store the other device has and this one has never seen', () => {
    const phone: SyncDocument = {
      'fileview-themes': { activeThemeId: { value: 'nord', at: 2_000 } },
    };

    const merged = mergeDocuments(laptop, phone);

    expect(Object.keys(merged).sort()).toEqual(['fileview-settings', 'fileview-themes']);
  });

  /**
   * The allow-list is enforced here too. A row written by an older client can
   * carry a key that is no longer permitted, and merging must not resurrect it.
   */
  it('drops a store the allow-list no longer names', () => {
    const withRemoved: SyncDocument = {
      'fileview-recent-files': { files: { value: ['secret.json'], at: 9_000 } },
    };

    expect(mergeDocuments({}, withRemoved)).toEqual({});
  });

  it('drops a field the allow-list does not permit, even inside a permitted store', () => {
    const withExtra: SyncDocument = {
      'fileview-schemas': {
        schemas: { value: [{ name: 'user' }], at: 2_000 },
        validations: { value: [{ dataFile: 'payroll.json' }], at: 2_000 },
      },
    };

    const merged = mergeDocuments({}, withExtra);

    expect(Object.keys(merged['fileview-schemas'] ?? {})).toEqual(['schemas']);
  });
});

describe('stamping and unstamping', () => {
  it('round-trips a snapshot', () => {
    const snapshot = { 'fileview-views': { state: { splitMode: 'off', splitRatio: 0.5 } } };

    expect(unstamp(stamp(snapshot, 1_000))).toEqual(snapshot);
  });

  it('ignores a malformed payload rather than throwing mid-sync', () => {
    expect(stamp({ 'fileview-views': null }, 1)).toEqual({});
    expect(stamp({ 'fileview-views': { state: 'not an object' } }, 1)).toEqual({});
  });

  it('reports whether a merge actually changed anything', () => {
    const before = stamp({ 'fileview-views': { state: { splitMode: 'off' } } }, 1_000);
    const same = stamp({ 'fileview-views': { state: { splitMode: 'off' } } }, 9_999);
    const changed = stamp({ 'fileview-views': { state: { splitMode: 'on' } } }, 2_000);

    // A newer timestamp on an identical value is not a change. Rehydrating the
    // stores for it would reset transient UI state for no reason.
    expect(differs(before, same)).toBe(false);
    expect(differs(before, changed)).toBe(true);
  });
});
