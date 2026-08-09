import { describe, expect, it } from 'vitest';
import { homeShellContent } from './home';
import { SEO_PAGES } from './pages';
import { CONVERSION_PAIR_COUNT, DEFAULT_MAX_FILE_SIZE_MB, VIEW_COUNT } from './site';

/**
 * The homepage, as an agent that does not run JavaScript sees it.
 *
 * `/` used to be `<div id="root"></div>`. An audit reported zero words, no H1
 * and no internal links, and it was right — the strongest URL on the site was
 * blank to every crawler that does not execute scripts, which is most of the AI
 * ones. These assertions are what stop it silently becoming blank again, which
 * is a single careless edit to `transformIndexHtml` away.
 */

const html = homeShellContent();

/** Text with tags removed, which is what a word count actually measures. */
const text = html
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const headingLevels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((match) => Number(match[1]));

describe('homepage shell content', () => {
  it('has exactly one H1', () => {
    expect(headingLevels.filter((level) => level === 1)).toHaveLength(1);
  });

  it('opens with the H1 and never skips a heading level', () => {
    expect(headingLevels[0]).toBe(1);

    // An H4 under an H2 reads to a parser as a missing section, and it was one
    // of the flagged problems. Descending by more than one level is the bug.
    for (let i = 1; i < headingLevels.length; i += 1) {
      const previous = headingLevels[i - 1] ?? 1;
      const current = headingLevels[i] ?? 1;
      expect(
        current - previous,
        `heading ${i} jumps from h${previous} to h${current}`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('carries enough content to describe the product', () => {
    const words = text.split(' ').filter(Boolean).length;
    // 500 is the threshold the audit applied. The generated pages clear it with
    // a median of 662; the homepage has no excuse to be the thin one.
    expect(words, `homepage shell is ${words} words`).toBeGreaterThanOrEqual(500);
  });

  /**
   * The audit's "very few internal links" finding. A page that links nowhere
   * passes no authority to the 43 pages that need it, which is most of the value
   * the homepage has.
   */
  it('links into the site rather than dead-ending', () => {
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');

    expect(hrefs.length).toBeGreaterThanOrEqual(15);
    expect(new Set(hrefs).size, 'the same link repeated is not a second link').toBe(hrefs.length);
  });

  /**
   * Every link must resolve. A shell link to a page that was later renamed is a
   * 404 on the most-crawled URL on the site, and nothing else would catch it —
   * the orphan test in `seo.test.ts` walks the generated pages, not this file.
   */
  it('links only to pages that exist', () => {
    const known = new Set(SEO_PAGES.map((page) => page.path));
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');

    for (const href of hrefs) {
      expect(href, 'the shell must not link off-site').toMatch(/^\//);
      expect(known.has(href), `${href} is not a registered page`).toBe(true);
    }
  });

  /** Copy may not assert a number the app does not enforce. */
  it('quotes the constants rather than restating them', () => {
    expect(text).toContain(`${DEFAULT_MAX_FILE_SIZE_MB} MB`);
    expect(text).toContain(`${VIEW_COUNT} views`);
    expect(text).toContain(`${CONVERSION_PAIR_COUNT} conversion pairs`);
  });

  /**
   * The regression that shipped: the content painted instantly and React wiped
   * it ~250 ms later, so every visit began with six hundred words appearing and
   * vanishing. The delay is what stops that, and removing it would look like a
   * harmless simplification.
   */
  it('waits before revealing itself, so a normal mount never paints it', () => {
    const delay = Number(/fv-shell-reveal[^;]*?\s(\d+)ms\s+forwards/.exec(html)?.[1]);

    expect(delay, 'no animation delay on the shell').toBeGreaterThan(500);
    expect(html).toContain('opacity: 0');
    // A fade that a reduced-motion reader cannot skip is the other half.
    expect(html).toContain('prefers-reduced-motion');
  });

  /**
   * The shell is inlined into `index.html`, whose policy forbids remote origins
   * and inline event handlers. A stray image or handler here would be blocked by
   * the CSP at runtime and invisible in a unit test that only checked the text.
   */
  it('introduces no remote origin and no script', () => {
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<script|on[a-z]+=/i);
  });
});
