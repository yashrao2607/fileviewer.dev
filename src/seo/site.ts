/**
 * Facts about the site, stated once.
 *
 * Every landing page, schema block and sitemap entry reads from here, so the
 * origin and the product claims cannot drift apart between them — and so a
 * claim can be corrected in one place when the product changes.
 */

export const SITE_ORIGIN = 'https://fileview.dev';
export const SITE_NAME = 'fileview.dev';

export const SITE_TAGLINE = 'One viewer for JSON, YAML, XML, CSV and Markdown';

export const SITE_DESCRIPTION =
  'A fast, privacy-first file viewer for JSON, YAML, XML, CSV and Markdown. ' +
  'Everything runs in your browser — your files never leave your device.';

/** Shown as the author/publisher in Article and SoftwareApplication schema. */
export const PUBLISHER = {
  name: SITE_NAME,
  url: SITE_ORIGIN,
  logo: `${SITE_ORIGIN}/icons/icon-512.png`,
} as const;

/**
 * The default file-size ceiling, in megabytes.
 *
 * Mirrors `DEFAULT_MAX_FILE_SIZE_MB` in `lib/constants.ts`. Stated plainly
 * rather than claimed as "unlimited": a page that promises no limit and then
 * refuses a file is worse for trust — and, since the March 2026 update, worse
 * for rankings — than one that says 50 MB and means it.
 */
export const DEFAULT_MAX_FILE_SIZE_MB = 50;

/** Ordered format pairs the converter handles. Mirrors `CONVERSION_MATRIX`. */
export const CONVERSION_PAIR_COUNT = 20;

/** Views a document can be read in. Mirrors `VIEWS` in `lib/constants.ts`. */
export const VIEW_COUNT = 9;

/** Browsers the app is built and tested against. */
export const BROWSER_REQUIREMENTS = 'Chrome 111+, Edge 111+, Firefox 128+, Safari 16.4+';

/**
 * Claims that appear across pages, written once so they stay true everywhere.
 *
 * Each is something the code actually does; `seo.test.ts` cross-checks the
 * numbers against the source of truth they mirror.
 */
export const PROMISES = {
  privacy:
    'Your file is read, parsed and rendered by your own browser. There is no upload, ' +
    'no server-side processing and no account — the app works with the network switched off.',
  offline:
    'Installs as a progressive web app and keeps working offline once loaded, because ' +
    'nothing it does needs a server.',
  free: 'Free, with no signup, no watermark and no usage limit.',
} as const;

/** Absolute URL for a site-relative path. */
export function absoluteUrl(path: string): string {
  if (path.startsWith('http')) return path;
  return `${SITE_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Date the current content was last reviewed, as `YYYY-MM-DD`.
 *
 * Set from `SOURCE_DATE_EPOCH` when present so a rebuild of an unchanged commit
 * produces byte-identical output; otherwise the build date, which is when the
 * content genuinely last shipped.
 */
export function buildDate(): string {
  const epoch = process.env.SOURCE_DATE_EPOCH;
  const date = epoch ? new Date(Number(epoch) * 1000) : new Date();
  return date.toISOString().slice(0, 10);
}
