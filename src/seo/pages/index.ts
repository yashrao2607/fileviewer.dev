import type { SeoPage } from '../types';
import { CONVERSION_PAGES } from './conversions';
import { FORMAT_PAGES } from './formats';
import { GUIDE_PAGES } from './guides';
import { TOOL_PAGES } from './tools';

/**
 * Every static page the build emits.
 *
 * The home page is not here: it is the application itself, served from
 * `index.html`, and appears in the sitemap through `SITEMAP_ENTRIES` below.
 */
export const SEO_PAGES: SeoPage[] = [
  ...FORMAT_PAGES,
  ...CONVERSION_PAGES,
  ...TOOL_PAGES,
  ...GUIDE_PAGES,
];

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

export { CONVERSION_PAGES, FORMAT_PAGES, GUIDE_PAGES, TOOL_PAGES };
