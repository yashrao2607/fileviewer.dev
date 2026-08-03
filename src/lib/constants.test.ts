import { describe, expect, it } from 'vitest';
import { CONTENT_LINKS } from '@/lib/constants';
import { SEO_PAGES } from '@/seo/pages';

/**
 * The app's links into the written content, checked against what the build
 * actually emits.
 *
 * These paths are hardcoded in the app because `src/seo/` is build-time only —
 * it reads `process.env` and cannot be imported into the client bundle. That
 * makes drift possible in exactly one direction: a page gets renamed or dropped
 * from the registry and the app keeps pointing at it. Since the build is
 * `appType: 'mpa'` with no catch-all rewrite, the result is a real 404 rather
 * than a soft one, which is better behaviour and a worse surprise.
 */
describe('links from the app into the content', () => {
  it('points every link at a page the build emits', () => {
    const paths = new Set(SEO_PAGES.map((page) => page.path));

    for (const link of CONTENT_LINKS) {
      expect(paths.has(link.path), `${link.path} is linked from the app but not generated`).toBe(
        true,
      );
    }
  });

  it('links each destination once', () => {
    const paths = CONTENT_LINKS.map((link) => link.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  /**
   * A long list here would read as a link farm on what is meant to be a tool's
   * first screen, and would dilute the equity each link passes.
   */
  it('keeps the list short enough to read as navigation', () => {
    expect(CONTENT_LINKS.length).toBeGreaterThan(0);
    expect(CONTENT_LINKS.length).toBeLessThanOrEqual(8);
  });
});
