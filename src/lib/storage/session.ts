import type { FileTab } from '@/types/file';
import { durableStorage } from './durableStorage';

/**
 * The documents someone had open, kept for when they come back.
 *
 * This is the thing users actually meant by "my work disappeared". Settings and
 * themes were being lost too and are now durable, but a person who opens a
 * config file, closes the tab and returns on Monday is asking about the file.
 * Nothing persisted it — not for a week, not for a second. `fileStore` had no
 * persistence at all, so closing the tab discarded the document immediately.
 *
 * Storing it locally does not weaken the privacy claim; it is the claim. "Your
 * files never leave your device" is a statement about transmission, and writing
 * to the user's own IndexedDB is the opposite of sending it somewhere. What must
 * never happen is this reaching the sync layer, which is why the session key is
 * absent from the allow-list in `lib/sync/syncable.ts` and named in
 * `NEVER_SYNCED` so the omission reads as a decision.
 *
 * Kept separate from the Zustand `persist` middleware the other stores use.
 * Documents are far larger than preferences and need their own size budget,
 * their own write cadence, and the ability to restore partially — none of which
 * fit a middleware that serialises a whole store on every change.
 */

const SESSION_KEY = 'fileview-session';

/**
 * Per-document ceiling.
 *
 * The app accepts files up to 500 MB. Writing one of those to IndexedDB on a
 * debounce would stall the tab and fill the origin's quota with a single
 * document, evicting everything else the user cares about. Five megabytes
 * covers the overwhelming majority of what people actually open here, and
 * anything larger is a file they still have on disk.
 */
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

/** Ceiling across the whole session, oldest dropped first. */
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;

export interface RestoredSession {
  tabs: FileTab[];
  activeTabId: string | null;
  /** Documents that were open but too large to keep. */
  omitted: string[];
}

interface StoredSession {
  version: 1;
  savedAt: string;
  activeTabId: string | null;
  tabs: FileTab[];
  omitted: string[];
}

/** Rough byte length without allocating a second copy of the string. */
function byteLength(value: string): number {
  // Two bytes per code unit is an over-estimate for ASCII and correct enough
  // for a budget; measuring exactly would mean encoding every document twice.
  return value.length * 2;
}

/**
 * Save the open documents.
 *
 * Oldest-first eviction, so the tab someone is looking at is the last thing
 * dropped. A document over the per-file ceiling is recorded by name rather than
 * silently vanishing, because a session that quietly restores four of five tabs
 * is worse than one that says which it could not keep.
 */
export async function saveSession(
  tabs: readonly FileTab[],
  activeTabId: string | null,
): Promise<void> {
  if (tabs.length === 0) {
    await durableStorage.removeItem(SESSION_KEY);
    return;
  }

  const kept: FileTab[] = [];
  const omitted: string[] = [];
  let total = 0;

  // Newest first, so eviction drops the least recently opened.
  for (const tab of [...tabs].reverse()) {
    const size = byteLength(tab.content);

    if (size > MAX_DOCUMENT_BYTES || total + size > MAX_TOTAL_BYTES) {
      omitted.push(tab.name);
      continue;
    }

    kept.unshift(tab);
    total += size;
  }

  const payload: StoredSession = {
    version: 1,
    savedAt: new Date().toISOString(),
    activeTabId: kept.some((tab) => tab.id === activeTabId) ? activeTabId : (kept[0]?.id ?? null),
    tabs: kept,
    omitted,
  };

  try {
    await durableStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Out of quota, or storage blocked. The documents are still open in this
    // tab; failing loudly here would interrupt someone mid-edit for something
    // they cannot act on.
  }
}

/** Read back what was open, or null if there was nothing. */
export async function restoreSession(): Promise<RestoredSession | null> {
  const raw = await durableStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (parsed.version !== 1 || !Array.isArray(parsed.tabs) || parsed.tabs.length === 0) {
      return null;
    }

    // Validate each tab rather than trusting the shape: this survived a browser
    // upgrade, possibly a version of the app that stored something different.
    const tabs = parsed.tabs.filter(
      (tab): tab is FileTab =>
        tab !== null &&
        typeof tab === 'object' &&
        typeof (tab as FileTab).id === 'string' &&
        typeof (tab as FileTab).name === 'string' &&
        typeof (tab as FileTab).content === 'string',
    );

    if (tabs.length === 0) return null;

    return {
      tabs,
      activeTabId: tabs.some((tab) => tab.id === parsed.activeTabId)
        ? (parsed.activeTabId ?? null)
        : (tabs[0]?.id ?? null),
      omitted: Array.isArray(parsed.omitted)
        ? parsed.omitted.filter((n) => typeof n === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

/** Forget the open documents. Used by "close all" and by the storage panel. */
export async function clearSession(): Promise<void> {
  await durableStorage.removeItem(SESSION_KEY);
}

/** Roughly how much space the stored session takes, for the storage panel. */
export async function sessionSize(): Promise<number> {
  const raw = await durableStorage.getItem(SESSION_KEY);
  return raw ? byteLength(raw) : 0;
}
