/**
 * Human-readable, locale-aware byte formatting.
 *
 * Uses `Intl.NumberFormat` so grouping and decimal separators follow the user's
 * locale (a requirement of the i18n architecture, see plan 1.6.4).
 */

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

export function formatFileSize(bytes: number, locale?: string): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';

  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), UNITS.length - 1);
  const value = bytes / 1024 ** exponent;
  // Bytes are never fractional; larger units get up to one decimal below 100.
  // `minimumFractionDigits: 0` keeps whole values clean — "1 MB", not "1.0 MB".
  const maximumFractionDigits = exponent === 0 || value >= 100 ? 0 : 1;

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);

  return `${formatted} ${UNITS[exponent]}`;
}

/** Format a plain count, e.g. line numbers in the status bar. */
export function formatCount(value: number, locale?: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** Format a duration in milliseconds for the status bar / dev tooling. */
export function formatDuration(ms: number, locale?: string): string {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1) return '<1 ms';
  if (ms < 1000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(ms)} ms`;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(ms / 1000)} s`;
}

export function megabytesToBytes(mb: number): number {
  return Math.round(mb * 1024 * 1024);
}
