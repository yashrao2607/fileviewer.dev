import type { SeoPage } from '../types';
import { BLOG_PAGES } from './blog';
import { CONVERSION_PAGES } from './conversions';
import { EXTRA_TOOL_PAGES } from './extraTools';
import { FORMAT_PAGES } from './formats';
import { GUIDE_PAGES } from './guides';
import { TOOL_PAGES } from './tools';

/**
 * Every static page the build emits.
 *
 * The home page is not here: it is the application itself, served from
 * `index.html`, and appears in the sitemap through `SITEMAP_ENTRIES` below.
 */
/**
 * Pages that never carry advertising, whatever the rest of the site does.
 *
 * `/privacy` because a page explaining the advertising should not also be
 * selling it, and because its whole argument is a policy a reader can verify —
 * an ad script on it would contradict the `script-src 'none'` it demonstrates.
 * `/about` for the same reason in weaker form: it is where someone goes to
 * decide whether to trust the project.
 */
const NEVER_ADS = new Set(['/privacy', '/about']);

/**
 * Every static page the build emits.
 *
 * Advertising is opted in here rather than in each of the forty-two page files.
 * That keeps the decision reviewable in one place and makes the exclusions
 * explicit, instead of depending on nobody ever setting a flag by accident.
 * Nothing renders until `ADSENSE_CLIENT` is configured; see `seo/ads.ts`.
 */
export const SEO_PAGES: SeoPage[] = [
  ...FORMAT_PAGES,
  ...CONVERSION_PAGES,
  ...TOOL_PAGES,
  ...EXTRA_TOOL_PAGES,
  ...GUIDE_PAGES,
  ...BLOG_PAGES,
].map((page) => ({ ...page, ads: !NEVER_ADS.has(page.path) }));

export interface SitemapEntry {
  path: string;
  priority: number;
  changefreq: SeoPage['changefreq'];
  group: SeoPage['group'];
}

/** Sitemap entries: the application's home page, plus every static page. */
export const SITEMAP_ENTRIES: SitemapEntry[] = [
  { path: '/', priority: 1, changefreq: 'weekly', group: 'core' },
  ...SEO_PAGES.map((page) => ({
    path: page.path,
    priority: page.priority,
    changefreq: page.changefreq,
    group: page.group,
  })),
];

export { BLOG_PAGES, CONVERSION_PAGES, EXTRA_TOOL_PAGES, FORMAT_PAGES, GUIDE_PAGES, TOOL_PAGES };
