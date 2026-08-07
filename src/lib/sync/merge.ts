import { SYNCABLE } from './syncable';

/**
 * Reconciling two devices that both changed something.
 *
 * The naive version — whichever device wrote last replaces the whole document —
 * loses data silently and constantly. A laptop that changed the font size and a
 * phone that added a saved query are not in conflict; they touched different
 * fields. Whole-document last-write-wins discards one of them anyway, and the
 * user never finds out which.
 *
 * So the unit of conflict is a field, not a document. Two devices only actually
 * conflict when they changed the *same* field, and only then does a timestamp
 * decide. Everything else merges.
 *
 * Timestamps come from device clocks, which are not trustworthy in general —
 * but the failure they cause here is bounded and mild: a device with a fast
 * clock wins conflicts it should have lost, on fields it did edit. That is a
 * preference reverting, not data loss, and it is a far better failure than
 * silently dropping unrelated edits.
 */

/** One field, with when the device that wrote it last touched it. */
export interface TimestampedField {
  value: unknown;
  /** Epoch milliseconds, from the writing device's clock. */
  at: number;
}

/** A store's syncable state, per field. */
export type FieldMap = Record<string, TimestampedField>;

/** Everything syncable, keyed by storage key. */
export type SyncDocument = Record<string, FieldMap>;

/**
 * Stamp a plain snapshot so it can be merged later.
 *
 * Everything gets the same time, which is correct: this is the moment the
 * device is asserting its state, not a reconstruction of when each field was
 * individually edited. Tracking real per-field edit times would mean threading
 * a timestamp through every store mutation, for a resolution nobody would
 * notice.
 */
export function stamp(snapshot: Record<string, unknown>, at: number): SyncDocument {
  const document: SyncDocument = {};

  for (const [key, payload] of Object.entries(snapshot)) {
    if (payload === null || typeof payload !== 'object') continue;
    const state = (payload as { state?: unknown }).state;
    if (state === null || typeof state !== 'object') continue;

    const fields: FieldMap = {};
    for (const [field, value] of Object.entries(state as Record<string, unknown>)) {
      fields[field] = { value, at };
    }
    document[key] = fields;
  }

  return document;
}

/** Strip the timestamps back off, for handing to the stores. */
export function unstamp(document: SyncDocument): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {};

  for (const [key, fields] of Object.entries(document)) {
    const state: Record<string, unknown> = {};
    for (const [field, entry] of Object.entries(fields)) state[field] = entry.value;
    if (Object.keys(state).length > 0) snapshot[key] = { state };
  }

  return snapshot;
}

/**
 * Merge two documents, field by field.
 *
 * A field present on one side only is kept — that is a device having something
 * the other has not seen, not a conflict. A field on both sides is decided by
 * timestamp, and ties go to `mine`, because a device preferring its own state
 * when there is nothing to choose between them is the least surprising
 * behaviour for the person sitting in front of it.
 */
export function mergeDocuments(mine: SyncDocument, theirs: SyncDocument): SyncDocument {
  const merged: SyncDocument = {};
  const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)]);

  for (const key of keys) {
    // A store the allow-list no longer names is dropped rather than carried
    // forward, so removing something from the list actually removes it.
    if (!SYNCABLE.some((entry) => entry.key === key)) continue;

    const ours = mine[key] ?? {};
    const others = theirs[key] ?? {};
    const fields: FieldMap = {};

    const permitted = SYNCABLE.find((entry) => entry.key === key)?.fields ?? [];
    for (const field of permitted) {
      const a = ours[field];
      const b = others[field];

      if (a && b) fields[field] = b.at > a.at ? b : a;
      else if (a) fields[field] = a;
      else if (b) fields[field] = b;
    }

    if (Object.keys(fields).length > 0) merged[key] = fields;
  }

  return merged;
}

/**
 * Whether a merge changed anything on this device.
 *
 * Used to decide whether to touch the stores at all. Rehydrating them on every
 * poll would reset transient UI state — a half-typed query, a scroll position —
 * for no reason, which is the kind of thing that makes sync feel haunted.
 */
export function differs(before: SyncDocument, after: SyncDocument): boolean {
  return JSON.stringify(unstamp(before)) !== JSON.stringify(unstamp(after));
}
