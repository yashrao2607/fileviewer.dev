/**
 * Facts about the site, stated once.
 *
 * Every landing page, schema block and sitemap entry reads from here, so the
 * origin and the product claims cannot drift apart between them — and so a
 * claim can be corrected in one place when the product changes.
 */

/** The domain this site is meant to live at, once DNS points there. */
export const CANONICAL_ORIGIN = 'https://www.fileviewer.dev';

/**
 * The origin this build will actually be served from.
 *
 * Hardcoding the intended domain is wrong whenever the build is reachable
 * somewhere else, and that is not hypothetical: `fileviewer.dev` had no DNS
 * record at all while the site was live and being crawled on its
 * `*.vercel.app` address. Every page served there carried a canonical, a
 * sitemap entry and a JSON-LD `@id` pointing at a host that did not resolve —
 * which is worse than pointing at nothing, because a canonical to an
 * unreachable URL invites the crawler to drop the page it can actually read.
 *
 * `VERCEL_PROJECT_PRODUCTION_URL` is the production hostname Vercel resolves
 * for the project: the custom domain once one is attached, and the
 * `*.vercel.app` address until then. So the canonical follows reality without
 * anyone remembering to change it. `SITE_ORIGIN` overrides both, for hosts
 * that set neither.
 */
export function resolveOrigin(): string {
  const explicit = process.env.SITE_ORIGIN?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  return CANONICAL_ORIGIN;
}

export const SITE_ORIGIN = resolveOrigin();
export const SITE_NAME = 'File Viewer';

/** The host, for copy that refers to the address rather than the product. */
export const SITE_DOMAIN = 'fileviewer.dev';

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

/**
 * Profiles that are demonstrably the same entity.
 *
 * `sameAs` is how a search engine connects this domain to a project it has
 * seen elsewhere, which is what turns a set of pages into a recognised entity
 * rather than an unattributed site. Read from the environment because the
 * repository URL belongs to a deployment, and a wrong one is worse than none:
 * an unverifiable claim of identity is exactly what the trust signals exist to
 * filter out.
 */
export function sameAsProfiles(): string[] {
  const repository = process.env.VITE_REPOSITORY_URL?.trim();
  return repository ? [repository] : [];
}

/**
 * Ownership tokens for search consoles.
 *
 * Each is a value the console gives you and expects to find in a meta tag.
 * They are not secrets — they are public by design — but they are per-property,
 * so they come from the environment rather than the source.
 */
export function verificationTokens(): { name: string; content: string }[] {
  const tokens: { name: string; content: string }[] = [
    { name: 'google-site-verification', content: process.env.VITE_GOOGLE_VERIFICATION ?? '' },
    { name: 'msvalidate.01', content: process.env.VITE_BING_VERIFICATION ?? '' },
    { name: 'yandex-verification', content: process.env.VITE_YANDEX_VERIFICATION ?? '' },
  ];

  return tokens.filter((token) => token.content.trim().length > 0);
}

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

/**
 * The AdSense publisher ID, when one has been configured.
 *
 * Read from the environment rather than committed, so the whole advertising
 * layer is inert until a deployment sets it: no script tag, no slot markup, and
 * the strict `script-src 'none'` policy stays on every page. That matters
 * because the site has to be reviewed by AdSense *before* it can carry ads —
 * shipping empty slots to a reviewer is a good way to be declined.
 *
 * Validated because a malformed ID fails silently at serve time, months after
 * the build that introduced it.
 */
export const ADSENSE_PUBLISHER = 'ca-pub-6907663594784500';

export function adsenseClient(): string | null {
  // Committed rather than environment-only, because a publisher ID is public by
  // construction — it appears in the page source of every AdSense site — and
  // because AdSense verifies ownership by fetching the live page. A deployment
  // that forgot an environment variable would fail review for no reason.
  // `ADSENSE_CLIENT` still overrides, and setting it to an empty string turns
  // the whole layer off.
  const override = process.env.ADSENSE_CLIENT;
  const client = (override === undefined ? ADSENSE_PUBLISHER : override).trim();
  if (!client) return null;

  if (!/^ca-pub-\d{16}$/.test(client)) {
    throw new Error(
      `ADSENSE_CLIENT must look like "ca-pub-" followed by 16 digits; got "${client}".`,
    );
  }

  return client;
}
