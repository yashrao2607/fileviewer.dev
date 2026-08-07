import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/lib/constants';
import { isSyncable, NEVER_SYNCED, pickSyncable, SYNCABLE } from './syncable';

/**
 * The allow-list, tested as a boundary rather than a data structure.
 *
 * These assertions exist because the interesting failure is not "sync is
 * broken" — that gets noticed. It is "sync quietly sent something it should
 * not have", which nobody notices, and which would make a claim printed on
 * forty-two pages false.
 */
describe('what may leave the device', () => {
  it('excludes validation history, which carries the names of validated files', () => {
    const schemas = SYNCABLE.find((entry) => entry.key === 'fileview-schemas');

    expect(schemas?.fields).toContain('schemas');
    // ValidationHistoryEntry.dataFile is a filename, and `/privacy` says
    // filenames never leave the device.
    expect(schemas?.fields, 'validation history carries dataFile').not.toContain('validations');
  });

  it('excludes query history, which is a record of what the user ran', () => {
    const queries = SYNCABLE.find((entry) => entry.key === 'fileview-queries');

    expect(queries?.fields).toContain('saved');
    expect(queries?.fields, 'history is usage telemetry by another name').not.toContain('history');
  });

  it('drops a field nobody added to the list', () => {
    const picked = pickSyncable('fileview-queries', {
      state: { saved: ['$.a'], history: [{ expression: '$.secret' }], future: 'added later' },
      version: 2,
    });

    expect(picked).toEqual({ state: { saved: ['$.a'] }, version: 2 });
  });

  /**
   * The property that makes this safe over time: a store gaining a field does
   * not gain the ability to transmit it. Anything new stays local until someone
   * edits the list on purpose.
   */
  it('defaults new fields to local, so growth does not leak', () => {
    const picked = pickSyncable('fileview-themes', {
      state: {
        activeThemeId: 'nord',
        customThemes: [],
        lastOpenedDocument: 'contains something private',
      },
    }) as { state: Record<string, unknown> };

    expect(Object.keys(picked.state).sort()).toEqual(['activeThemeId', 'customThemes']);
  });

  it('refuses a key that is not on the list at all', () => {
    expect(isSyncable('fileview-recent-files')).toBe(false);
    expect(pickSyncable('fileview-recent-files', { state: { files: ['secret.json'] } })).toBeNull();
  });

  it('never syncs the keys recorded as off-limits', () => {
    for (const excluded of NEVER_SYNCED) {
      expect(isSyncable(excluded.key), `${excluded.key} is on the allow-list`).toBe(false);
    }
  });

  it('keeps recent files off the list, since they are filenames', () => {
    expect(isSyncable(STORAGE_KEYS.recentFiles)).toBe(false);
  });

  it('returns nothing when a payload has no permitted field', () => {
    expect(pickSyncable('fileview-queries', { state: { history: [] } })).toBeNull();
    expect(pickSyncable('fileview-settings', { state: {} })).toBeNull();
  });

  it('survives a malformed payload rather than throwing into the sync loop', () => {
    expect(pickSyncable('fileview-settings', null)).toBeNull();
    expect(pickSyncable('fileview-settings', 'not an object')).toBeNull();
    expect(pickSyncable('fileview-settings', { state: null })).toBeNull();
    expect(pickSyncable('fileview-settings', {})).toBeNull();
  });

  it('carries the version through, so the receiving device can migrate', () => {
    expect(pickSyncable('fileview-views', { state: { splitMode: 'off' }, version: 3 })).toEqual({
      state: { splitMode: 'off' },
      version: 3,
    });
  });

  /**
   * A canary in the shape of the real risk: a document's contents finding their
   * way into a persisted store and out through sync.
   */
  it('cannot transmit document content that leaked into a store', () => {
    const canary = 'e2e-canary-do-not-transmit';

    for (const entry of SYNCABLE) {
      const picked = pickSyncable(entry.key, {
        state: { fileContent: canary, documentText: canary, contents: canary },
      });

      expect(
        JSON.stringify(picked ?? {}),
        `${entry.key} transmitted document content`,
      ).not.toContain(canary);
    }
  });

  it('documents why each store syncs, and why each exclusion does not', () => {
    for (const entry of SYNCABLE) {
      expect(entry.note.length, `${entry.key} has no rationale`).toBeGreaterThan(20);
      expect(entry.fields.length, `${entry.key} syncs nothing`).toBeGreaterThan(0);
    }
    for (const excluded of NEVER_SYNCED) {
      expect(excluded.reason.length, `${excluded.key} has no rationale`).toBeGreaterThan(20);
    }
  });
});
