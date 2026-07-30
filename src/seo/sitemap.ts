import { execFileSync } from 'node:child_process';
import { SEO_PAGES, SITEMAP_ENTRIES, type SitemapEntry } from './pages';
import { absoluteUrl, buildDate, SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN } from './site';

/** Escape the five characters XML reserves. */
function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type SitemapGroup = SitemapEntry['group'];

export const SITEMAP_GROUPS: SitemapGroup[] = ['core', 'convert', 'guide', 'blog'];

export function sitemapFileName(group: SitemapGroup): string {
  return `sitemap-${group}.xml`;
}

/** Source files behind each group of pages, for dating them from git. */
const GROUP_SOURCES: Record<SitemapGroup, string[]> = {
  core: ['src/seo/pages/formats.ts', 'src/seo/pages/tools.ts', 'src/seo/pages/extraTools.ts'],
  convert: ['src/seo/pages/conversions.ts', 'src/seo/pages/conversionContent.ts'],
  guide: ['src/seo/pages/guides.ts'],
  blog: ['src/seo/pages/blog'],
};

/**
 * When a group's content last actually changed, according to git.
 *
 * Every page previously carried the build date, which means every `lastmod` in
 * the sitemap was identical and moved on every deploy. That is the pattern a
 * crawler learns to ignore — a timestamp that always says "everything changed"
 * carries no more information than no timestamp at all, and Google says as much
 * about inaccurate `lastmod`.
 *
 * Granularity is per source file rather than per page, which is honest about
 * what is knowable here: the twenty conversion pages genuinely do share a source
 * module, so they genuinely do change together.
 *
 * Falls back to the build date when git is unavailable or the history is too
 * shallow to answer — a common CI default, and a wrong-but-plausible date would
 * be worse than the one we can defend.
 */
const lastmodCache = new Map<SitemapGroup, string>();

function groupLastmod(group: SitemapGroup, fallback: string): string {
  // Memoised because this shells out, and `renderSitemap` is called repeatedly —
  // four times by the build, many more by the tests. Uncached, each call spawned
  // up to three `git log` processes, which under coverage instrumentation was
  // slow enough to time the suite out. A commit cannot land mid-build, so one
  // lookup per group per process is not just cheaper but strictly correct.
  const cached = lastmodCache.get(group);
  if (cached !== undefined) return cached;

  const resolved = readGroupLastmod(group, fallback);
  lastmodCache.set(group, resolved);
  return resolved;
}

function readGroupLastmod(group: SitemapGroup, fallback: string): string {
  try {
    const dates = GROUP_SOURCES[group].map((path) =>
      execFileSync('git', ['log', '-1', '--format=%cs', '--', path], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    );

    const newest = dates
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort()
      .at(-1);
    return newest ?? fallback;
  } catch {
    return fallback;
  }
}

/** One sub-sitemap. */
export function renderSitemap(group: SitemapGroup, lastmod = buildDate()): string {
  const entries = SITEMAP_ENTRIES.filter((entry) => entry.group === group);
  const groupDate = groupLastmod(group, lastmod);

  // An article carries its own publication date, which is a better floor for it
  // than the date its module was last touched by an unrelated edit.
  const dateFor = (path: string): string => {
    const published = SEO_PAGES.find((page) => page.path === path)?.article?.published;
    return published && published > groupDate ? published : groupDate;
  };

  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${xmlEscape(absoluteUrl(entry.path))}</loc>
    <lastmod>${dateFor(entry.path)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority.toFixed(1)}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

/**
 * The index that points at the sub-sitemaps.
 *
 * Split by kind rather than shipped as one file so a change to a conversion
 * page does not restamp every landing page's `lastmod` — a search engine that
 * sees everything change at once learns nothing from the timestamps.
 */
export function renderSitemapIndex(lastmod = buildDate()): string {
  const sitemaps = SITEMAP_GROUPS.map(
    (group) => `  <sitemap>
    <loc>${xmlEscape(absoluteUrl(`/${sitemapFileName(group)}`))}</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>`,
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps}
</sitemapindex>
`;
}

/**
 * Crawlers that build answers rather than link to them.
 *
 * Listed explicitly and allowed. The reasoning is specific to this site rather
 * than a general position: it has nothing to monetise through ad impressions,
 * so a visit that ends in a cited answer costs nothing and reaches someone the
 * site would otherwise never reach. A tool nobody can find helps nobody.
 *
 * They are named rather than left to the wildcard because several default to
 * *not* crawling without an explicit allow, and because being explicit means a
 * future decision to exclude one is a deliberate edit rather than a silent
 * consequence of a wildcard rule.
 */
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
  'Bingbot',
  'DuckAssistBot',
  'cohere-ai',
  'YouBot',
] as const;

/**
 * robots.txt.
 *
 * Deliberately permissive: an allow-list that names every page has to be
 * maintained in step with the sitemap, and drifts. `Allow: /` plus an accurate
 * sitemap says the same thing and cannot go stale. The disallows are for URLs
 * that would waste crawl budget without adding anything indexable.
 */
export function renderRobots(): string {
  const aiRules = AI_CRAWLERS.map((agent) => `User-agent: ${agent}\nAllow: /\n`).join('\n');

  return `# ${SITE_NAME} — ${SITE_DESCRIPTION}

User-agent: *
Allow: /

# The embedded viewer is a frame for other people's pages, not a destination.
Disallow: /embed
Disallow: /embed.html

# Query strings are deep links into the app; every one renders the same shell.
Disallow: /*?

# Assistants and answer engines are welcome. This site has no advertising to
# protect, and an accurate cited answer is worth more to it than a click.
# Machine-readable summaries live at /llms.txt and /llms-full.txt.
${aiRules}
Sitemap: ${SITE_ORIGIN}/sitemap-index.xml
`;
}

/**
 * An RSS feed of the content pages.
 *
 * Exists so an update can be pushed rather than waited for: a feed is what
 * WebSub hubs and aggregators poll, and it is the cheapest way to tell anything
 * subscribed that a page changed.
 */
export function renderFeed(lastmod = buildDate()): string {
  const pubDate = new Date(`${lastmod}T00:00:00Z`).toUTCString();

  // Articles and the format pages: the things worth telling a subscriber about.
  const items = SEO_PAGES.filter((page) => page.group === 'blog' || page.path.endsWith('-viewer'))
    .map(
      (page) => `    <item>
      <title>${xmlEscape(page.h1)}</title>
      <link>${xmlEscape(absoluteUrl(page.path))}</link>
      <guid isPermaLink="true">${xmlEscape(absoluteUrl(page.path))}</guid>
      <description>${xmlEscape(page.description)}</description>
      <pubDate>${pubDate}</pubDate>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(SITE_NAME)}</title>
    <link>${SITE_ORIGIN}</link>
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <atom:link href="${SITE_ORIGIN}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

/**
 * The key file IndexNow requires.
 *
 * IndexNow lets a site tell Bing, Yandex and others that a URL changed, instead
 * of waiting to be crawled. Ownership is proved by serving a file named after
 * the key whose only content is the key itself.
 *
 * The key comes from the environment because it belongs to a deployment, not to
 * the source: committing one would publish it, and anyone holding it could
 * submit URLs on this domain's behalf. Returns null when unset, and the build
 * simply emits no key file.
 */
export function indexNowKey(): string | null {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) return null;

  // The spec requires 8–128 hexadecimal characters; a malformed key would be
  // rejected at submission time, long after the build that produced it.
  if (!/^[a-f0-9]{8,128}$/i.test(key)) {
    throw new Error(
      'INDEXNOW_KEY must be 8 to 128 hexadecimal characters. Generate one at https://www.bing.com/indexnow',
    );
  }

  return key;
}

/**
 * An OpenSearch description, so a browser can offer the site as a search engine.
 *
 * Chrome and Firefox both read this and let someone type a keyword in the
 * address bar to jump straight into a view. It matters here for a reason
 * specific to this app: the thing it competes with is a bookmark, and a browser
 * that treats it as a search provider removes the step where someone has to
 * remember the domain at all.
 *
 * `Url` points at the app rather than a results page, because there is nothing
 * to search server-side — the template hands the term to the command palette.
 */
export function renderOpenSearch(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>${xmlEscape(SITE_NAME)}</ShortName>
  <Description>${xmlEscape(SITE_DESCRIPTION)}</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Image width="48" height="48" type="image/svg+xml">${SITE_ORIGIN}/favicon.svg</Image>
  <Url type="text/html" method="get" template="${SITE_ORIGIN}/?q={searchTerms}" />
  <moz:SearchForm xmlns:moz="http://www.mozilla.org/2006/browser/search/">${SITE_ORIGIN}/</moz:SearchForm>
</OpenSearchDescription>
`;
}

/**
 * `security.txt` — RFC 9116.
 *
 * Named in the RFC's own location, `/.well-known/`. It is a trust signal that
 * costs one file: a site that says where to report a problem is a site that
 * expects to be told. The expiry is required by the spec and deliberately
 * short — a stale contact address is worse than none, so it has to be renewed
 * rather than forgotten.
 *
 * `Contact` is read from the environment because it belongs to whoever runs the
 * deployment; the build emits nothing when it is unset, rather than shipping a
 * placeholder that bounces.
 */
export function renderSecurityTxt(expiresIso: string): string | null {
  const contact = process.env.SECURITY_CONTACT?.trim();
  if (!contact) return null;

  // A bare address is the common mistake; the spec requires a URI scheme.
  const uri = /^(mailto:|https:)/.test(contact) ? contact : `mailto:${contact}`;

  return `Contact: ${uri}
Expires: ${expiresIso}
Preferred-Languages: en
Canonical: ${SITE_ORIGIN}/.well-known/security.txt
Policy: ${SITE_ORIGIN}/privacy
`;
}
