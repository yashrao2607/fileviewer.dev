import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SEO_PAGES } from '@/seo/pages';

/**
 * The app's links into the written content, checked against what the build
 * actually emits.
 *
 * These paths are written into the component because `src/seo/` is build-time
 * only — it reads `process.env` and cannot be imported into the client bundle.
 * That makes drift possible in exactly one direction: a page gets renamed or
 * dropped from the registry and the app keeps pointing at it. Since the build is
 * `appType: 'mpa'` with no catch-all rewrite, the result is a real 404 rather
 * than a soft one, which is better behaviour and a worse surprise.
 *
 * Read from the source rather than rendered, because what is being checked is
 * the set of literal hrefs, and parsing them needs neither a DOM nor a render.
 */

const SOURCE = join(process.cwd(), 'src/components/layout/EmptyStateContent.tsx');

async function contentLinks(): Promise<string[]> {
  const source = await readFile(SOURCE, 'utf8');
  return [...source.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1] ?? '');
}

describe('links from the app into the content', () => {
  it('points every link at a page the build emits', async () => {
    const paths = new Set(SEO_PAGES.map((page) => page.path));

    for (const href of await contentLinks()) {
      expect(paths.has(href), `${href} is linked from the app but not generated`).toBe(true);
    }
  });

  it('links each destination once', async () => {
    const paths = await contentLinks();
    expect(new Set(paths).size, 'a destination is linked twice').toBe(paths.length);
  });

  /**
   * This used to cap the list at eight, because it was a strip of tiny links
   * under the drop zone and a long one would have read as a link farm. It is now
   * a content section with headed groups and a sentence about each destination,
   * which is ordinary site navigation rather than a pile of anchors — so the
   * cap is looser and exists only to catch someone pasting the whole sitemap in.
   */
  it('stays a readable section rather than a link dump', async () => {
    const paths = await contentLinks();

    expect(paths.length).toBeGreaterThan(0);
    expect(paths.length, 'the home page should not link most of the site').toBeLessThanOrEqual(30);
  });

  /**
   * The guides are the reason the section exists — a home page that links only
   * to other tool pages says nothing about whether the site has anything to
   * read, which is the judgement being made about it.
   */
  it('links to the written guides, not only to other tools', async () => {
    const guides = (await contentLinks()).filter((href) => href.startsWith('/blog'));

    expect(guides.length, 'no guide is linked from the home page').toBeGreaterThanOrEqual(4);
  });
});
