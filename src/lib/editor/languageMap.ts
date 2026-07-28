import { FORMATS } from '@/lib/constants';
import type { FileFormat } from '@/types/file';

/**
 * Monaco language id for a format.
 *
 * CSV has no built-in Monaco language; `csvLanguage.ts` registers one, and
 * `FORMATS` records the id so there is a single source of truth.
 */
export function monacoLanguageFor(format: FileFormat): string {
  return FORMATS[format].monacoLanguage;
}

/**
 * Stable model URI for a tab.
 *
 * The extension matters: Monaco's JSON language service keys schema
 * associations and diagnostics off the URI, not off the language id alone.
 * The tab id keeps URIs unique even when two tabs share a filename.
 */
export function modelUriFor(tabId: string, format: FileFormat): string {
  const extension = FORMATS[format].extensions[0] ?? 'txt';
  return `file:///${tabId}.${extension}`;
}

/** Recover the tab id from a model URI produced by {@link modelUriFor}. */
export function tabIdFromUri(uri: string): string | null {
  const match = /^file:\/\/\/([^/]+)\.[^.]+$/.exec(uri);
  return match?.[1] ?? null;
}
