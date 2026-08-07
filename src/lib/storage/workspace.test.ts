import { beforeEach, describe, expect, it } from 'vitest';
import { durableStorage } from './durableStorage';
import { exportWorkspace, importWorkspace, workspaceFilename } from './workspace';

/**
 * Export and import, tested as the recovery path they are.
 *
 * This is what someone reaches for when the automatic durability has already
 * failed them — a new machine, a deliberately cleared browser, a dead disk. It
 * has to work on a file that has been sitting on a disk for a year, and it has
 * to refuse anything that is not what it claims to be, because the input comes
 * from outside the application entirely.
 */
describe('workspace export', () => {
  beforeEach(async () => {
    for (const key of ['fileview-settings', 'fileview-themes', 'fileview-queries']) {
      await durableStorage.removeItem(key);
    }
    window.localStorage.clear();
  });

  it('captures what the user actually saved', async () => {
    await durableStorage.setItem(
      'fileview-settings',
      JSON.stringify({ state: { theme: 'nord', fontSize: 15 } }),
    );
    await durableStorage.setItem(
      'fileview-themes',
      JSON.stringify({ state: { customThemes: [] } }),
    );

    const exported = await exportWorkspace();

    expect(exported.format).toBe('fileviewer-workspace');
    expect(exported.data['fileview-settings']).toEqual({ state: { theme: 'nord', fontSize: 15 } });
    expect(exported.data['fileview-themes']).toBeDefined();
  });

  it('omits a key with nothing stored, rather than writing null', async () => {
    const exported = await exportWorkspace();

    expect(Object.keys(exported.data)).not.toContain('fileview-queries');
  });

  /**
   * One corrupt value must not cost the user everything else. The point of the
   * feature is recovery, and a recovery tool that refuses to run when anything
   * is wrong is useless exactly when it is needed.
   */
  it('skips a corrupt value and exports the rest', async () => {
    await durableStorage.setItem('fileview-settings', 'not json at all');
    await durableStorage.setItem('fileview-themes', JSON.stringify({ state: { a: 1 } }));

    const exported = await exportWorkspace();

    expect(exported.data['fileview-settings']).toBeUndefined();
    expect(exported.data['fileview-themes']).toBeDefined();
  });

  it('names the file so it sorts by date and says what it is', () => {
    expect(workspaceFilename(new Date('2026-07-31T12:00:00Z'))).toBe(
      'fileviewer-workspace-2026-07-31.json',
    );
  });
});

describe('workspace import', () => {
  beforeEach(async () => {
    for (const key of ['fileview-settings', 'fileview-recent-files']) {
      await durableStorage.removeItem(key);
    }
  });

  it('round-trips an export', async () => {
    await durableStorage.setItem(
      'fileview-settings',
      JSON.stringify({ state: { theme: 'solarized' } }),
    );
    const exported = JSON.stringify(await exportWorkspace());

    await durableStorage.removeItem('fileview-settings');
    const result = await importWorkspace(exported);

    expect(result.restored).toContain('fileview-settings');
    expect(await durableStorage.getItem('fileview-settings')).toContain('solarized');
  });

  /**
   * The file comes from a disk, so it can be anything — hand-edited, from
   * another tool, or crafted. An import must not be a way to plant state under
   * a key the application trusts.
   */
  it('refuses a key that is not part of a workspace', async () => {
    const result = await importWorkspace(
      JSON.stringify({
        format: 'fileviewer-workspace',
        version: 1,
        data: {
          'fileview-settings': { state: { theme: 'dark' } },
          'fileview-licence': { state: { tier: 'pro' } },
          'some-other-app': { state: { anything: true } },
        },
      }),
    );

    expect(result.restored).toEqual(['fileview-settings']);
    expect(result.skipped.sort()).toEqual(['fileview-licence', 'some-other-app']);
    // A licence granted by editing a JSON file would be no licence at all.
    expect(await durableStorage.getItem('fileview-licence')).toBeNull();
  });

  it('rejects a file that is not JSON', async () => {
    await expect(importWorkspace('<html>nope</html>')).rejects.toThrow(/not valid JSON/);
  });

  it('rejects a JSON file that is not a workspace', async () => {
    await expect(importWorkspace('{"hello":"world"}')).rejects.toThrow(/not a File Viewer/);
  });

  /**
   * A file from a future version may use a shape this build cannot read.
   * Importing it partially would leave a mix of two formats, which is worse
   * than refusing.
   */
  it('refuses a file from a newer format version', async () => {
    await expect(
      importWorkspace(JSON.stringify({ format: 'fileviewer-workspace', version: 99, data: {} })),
    ).rejects.toThrow(/newer version/);
  });

  it('reports when a valid file restores nothing this build understands', async () => {
    await expect(
      importWorkspace(
        JSON.stringify({
          format: 'fileviewer-workspace',
          version: 1,
          data: { 'retired-store': { state: {} } },
        }),
      ),
    ).rejects.toThrow(/nothing this version can restore/);
  });

  it('rejects a workspace with no data at all', async () => {
    await expect(
      importWorkspace(JSON.stringify({ format: 'fileviewer-workspace', version: 1 })),
    ).rejects.toThrow(/no data/);
  });
});
