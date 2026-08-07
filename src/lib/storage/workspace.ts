import { SYNCABLE } from '@/lib/sync/syncable';
import { durableStorage } from './durableStorage';

/**
 * The whole of a user's saved work, as one file.
 *
 * The recovery path that needs no account, no server and no trust. Moving to a
 * new machine, clearing a browser deliberately, or handing a setup to a
 * colleague all become one file rather than a sync feature that has to be
 * running, configured and reachable.
 *
 * It is also the honest answer to the durability problem underneath all of
 * this. IndexedDB survives far more than localStorage did, and persistent
 * storage survives more again, but neither survives a user who clears
 * everything or a disk that dies. A file the user holds does.
 *
 * Deliberately the same set of keys sync would send. Two different definitions
 * of "your saved work" would drift, and the one that drifted would be the one
 * that quietly stopped including something.
 */

/** Bumped when the shape changes in a way an older build cannot read. */
const FORMAT_VERSION = 1;

export interface WorkspaceExport {
  format: 'fileviewer-workspace';
  version: number;
  exportedAt: string;
  /** Persisted payloads, keyed by storage key. */
  data: Record<string, unknown>;
}

/**
 * Read everything exportable out of storage.
 *
 * Reads through the same adapter the app uses, so anything the migration path
 * would have found is found here too — including a value still sitting in
 * localStorage from before the move to IndexedDB.
 */
export async function exportWorkspace(): Promise<WorkspaceExport> {
  const data: Record<string, unknown> = {};

  for (const entry of SYNCABLE) {
    const raw = await durableStorage.getItem(entry.key);
    if (raw === null) continue;

    try {
      data[entry.key] = JSON.parse(raw);
    } catch {
      // A corrupt value is not worth failing the whole export over; the rest of
      // the user's work is still recoverable without it.
    }
  }

  return {
    format: 'fileviewer-workspace',
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export interface ImportResult {
  restored: string[];
  skipped: string[];
}

/**
 * Restore from a file, taking only what belongs.
 *
 * Validated rather than trusted. This file arrives from the user's disk, which
 * means it can be anything — hand-edited, from a different tool, or crafted.
 * Keys not on the allow-list are skipped, so an import cannot introduce state
 * the application has no code to read, and cannot be used to plant a value
 * under a key the app treats as its own.
 *
 * Does not reload the page or touch the running stores. Zustand reads persisted
 * state at creation, so the caller reloads once this resolves — which also
 * means a failed import leaves the current session exactly as it was.
 */
export async function importWorkspace(contents: string): Promise<ImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  if (parsed === null || typeof parsed !== 'object') {
    throw new Error('That file is not a workspace export.');
  }

  const file = parsed as Partial<WorkspaceExport>;
  if (file.format !== 'fileviewer-workspace') {
    throw new Error('That file is not a File Viewer workspace export.');
  }

  if (typeof file.version !== 'number' || file.version > FORMAT_VERSION) {
    throw new Error(
      `That workspace was exported by a newer version of File Viewer (format ${String(file.version)}).`,
    );
  }

  const data = file.data;
  if (data === null || typeof data !== 'object') {
    throw new Error('That workspace export contains no data.');
  }

  const restored: string[] = [];
  const skipped: string[] = [];

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (!SYNCABLE.some((entry) => entry.key === key)) {
      skipped.push(key);
      continue;
    }

    await durableStorage.setItem(key, JSON.stringify(value));
    restored.push(key);
  }

  if (restored.length === 0) {
    throw new Error('That workspace export contained nothing this version can restore.');
  }

  return { restored, skipped };
}

/** A filename that sorts by date and says what it is. */
export function workspaceFilename(now = new Date()): string {
  return `fileviewer-workspace-${now.toISOString().slice(0, 10)}.json`;
}
