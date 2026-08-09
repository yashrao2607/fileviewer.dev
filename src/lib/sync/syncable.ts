/**
 * Exactly what is allowed to leave this device.
 *
 * The product's one claim is that a file never leaves the tab it was opened in,
 * and `/privacy` invites readers to verify that in their own network panel. Sync
 * is only compatible with that claim if the set of things it can transmit is
 * closed, small, and reviewed — so this list is an allow-list of *fields*, not
 * of stores.
 *
 * The distinction matters. Every persisted store was inspected for this file and
 * two of them carry data derived from the user's documents:
 *
 * - `fileview-schemas` persists `validations`, whose entries carry `dataFile` —
 *   the name of the file that was validated. The privacy page promises "never
 *   filenames", so syncing the store wholesale would have transmitted the one
 *   thing it says it never does.
 * - `fileview-queries` persists `history`, which is a record of what the user
 *   ran and when. No file content, but it is usage telemetry by another name,
 *   and this app does not send usage telemetry.
 *
 * Neither is on the list. A store-level allow-list would have shipped both.
 *
 * Because entries pick named fields, a field added to a store later is excluded
 * until someone edits this file. That is the intended failure mode: new data
 * stays local by default, and making it leave the device is a deliberate,
 * reviewable change rather than a side effect of an unrelated feature.
 */

/** A persisted store, and the subset of it that may be transmitted. */
export interface SyncableEntry {
  /** The storage key, matching the store's `persist({ name })`. */
  key: string;
  /** Field names permitted to leave the device. */
  fields: readonly string[];
  /** Why this store syncs, or why parts of it do not. */
  note: string;
}

export const SYNCABLE: readonly SyncableEntry[] = [
  {
    key: 'fileview-settings',
    fields: [
      'theme',
      'accentColor',
      'fontSize',
      'lineHeight',
      'wordWrap',
      'tabSize',
      'minimap',
      'lineNumbers',
      'reducedMotion',
      'autoDetectFormat',
      'defaultView',
      'sidebarWidth',
      'sidebarCollapsed',
      'maxFileSizeMb',
      'jsonSchema',
    ],
    note: 'Preferences, and the default JSON Schema — all authored by the user, none derived from a document.',
  },
  {
    key: 'fileview-themes',
    fields: ['activeThemeId', 'customThemes'],
    note: 'A custom theme is work someone did by hand and would resent redoing.',
  },
  {
    key: 'fileview-schemas',
    fields: ['schemas'],
    note: 'Saved schemas only. `validations` is excluded: its entries carry `dataFile`, the name of a validated file, and the privacy page promises filenames never leave.',
  },
  {
    key: 'fileview-queries',
    fields: ['saved'],
    note: 'Saved queries only. `history` is excluded: a record of what was run and when is usage telemetry, which this app does not transmit.',
  },
  {
    key: 'fileview-views',
    fields: ['splitMode', 'splitRatio', 'formatPreference'],
    note: 'Layout preferences. Per-tab view state is deliberately absent — it is keyed by tab id, which means nothing on another device.',
  },
] as const;

/**
 * Stores that exist but must never sync, and why.
 *
 * Recorded rather than merely omitted, so the absence is legible as a decision.
 * A reader who wonders why the licence does not follow the user finds the
 * reason here instead of assuming it was forgotten.
 */
export const NEVER_SYNCED: readonly { key: string; reason: string }[] = [
  {
    key: 'fileview-licence',
    reason:
      'A licence follows the person who bought it, not a browser. Syncing it through an anonymous identity anyone can create would make it a sharing mechanism.',
  },
  {
    key: 'fileview-session',
    reason:
      'The documents someone has open. Stored locally so closing a tab does not lose them, and never transmitted — this is the file content the entire product promises stays on the device.',
  },
  {
    key: 'fileview-recent-files',
    reason: 'Filenames. The privacy page states plainly that these never leave the device.',
  },
  {
    key: 'fileview-analytics',
    reason:
      'Local usage counting, off by default, and its whole guarantee is that it is never transmitted.',
  },
];

/**
 * Reduce a persisted payload to the fields permitted to leave.
 *
 * Returns null when nothing survives, so a caller can skip the request rather
 * than send an empty object. Operates on the `state` wrapper Zustand's `persist`
 * writes, and leaves the version field alone — the receiving device needs it to
 * migrate.
 */
export function pickSyncable(key: string, persisted: unknown): unknown | null {
  const entry = SYNCABLE.find((candidate) => candidate.key === key);
  if (!entry) return null;

  if (persisted === null || typeof persisted !== 'object') return null;
  const envelope = persisted as { state?: unknown; version?: unknown };

  const state = envelope.state;
  if (state === null || typeof state !== 'object') return null;

  const source = state as Record<string, unknown>;
  const picked: Record<string, unknown> = {};
  for (const field of entry.fields) {
    if (Object.hasOwn(source, field)) picked[field] = source[field];
  }

  if (Object.keys(picked).length === 0) return null;

  return envelope.version === undefined
    ? { state: picked }
    : { state: picked, version: envelope.version };
}

/** Whether a storage key may be transmitted at all. */
export function isSyncable(key: string): boolean {
  return SYNCABLE.some((entry) => entry.key === key);
}
