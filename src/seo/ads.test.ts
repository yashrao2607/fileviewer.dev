import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adCsp, pageHasAds, renderAdScript, renderAdSlot, STRICT_CSP, slotPositions } from './ads';
import { SEO_PAGES } from './pages';
import { renderPage } from './render';
import { adsenseClient } from './site';

/** A syntactically valid publisher ID. Not a real account. */
const CLIENT = 'ca-pub-1234567890123456';

/**
 * Advertising, and the boundary that keeps it off the application.
 *
 * The product's one differentiator is that a file never leaves the tab, and the
 * privacy page invites readers to verify that in their own network panel. Ads
 * are how the site earns, so both have to be true at once — which means the
 * boundary between them has to be a tested property rather than a convention
 * somebody remembers.
 */
describe('advertising', () => {
  const saved = process.env.ADSENSE_CLIENT;

  afterEach(() => {
    if (saved === undefined) delete process.env.ADSENSE_CLIENT;
    else process.env.ADSENSE_CLIENT = saved;
  });

  describe('when advertising is switched off', () => {
    // An empty string, not an unset variable: the publisher ID is committed, so
    // "off" has to be stated rather than implied by absence. A deployment that
    // wants no advertising sets ADSENSE_CLIENT to nothing.
    beforeEach(() => {
      process.env.ADSENSE_CLIENT = '';
    });

    /**
     * The default state, and the one the site ships in until AdSense has
     * reviewed it. Slots rendered before approval are exactly what gets an
     * application declined.
     */
    it('renders nothing at all', () => {
      expect(adsenseClient()).toBeNull();
      expect(renderAdSlot()).toBe('');
      expect(renderAdScript()).toBe('');
    });

    it('leaves every page on the strict policy', () => {
      for (const page of SEO_PAGES) {
        const html = renderPage(page);
        expect(html, page.path).toContain(STRICT_CSP);
        expect(html, page.path).not.toContain('adsbygoogle" style');
      }
    });
  });

  describe('when a publisher ID is configured', () => {
    beforeEach(() => {
      process.env.ADSENSE_CLIENT = CLIENT;
    });

    it('rejects a malformed publisher ID rather than shipping it', () => {
      process.env.ADSENSE_CLIENT = 'pub-123';
      expect(() => adsenseClient()).toThrow(/ca-pub-/);
    });

    it('carries ads only on pages that opted in', () => {
      for (const page of SEO_PAGES) {
        const html = renderPage(page);
        const hasSlot = html.includes('<ins class="adsbygoogle"');

        expect(hasSlot, page.path).toBe(pageHasAds(page));
      }
    });

    /**
     * A page whose whole argument is a policy the reader can check should not
     * be the page that relaxes it.
     */
    it('never advertises on the privacy or about pages', () => {
      for (const path of ['/privacy', '/about']) {
        const page = SEO_PAGES.find((candidate) => candidate.path === path);
        if (!page) throw new Error(`${path} is missing from the registry`);

        expect(pageHasAds(page), path).toBe(false);
        expect(renderPage(page), path).toContain(STRICT_CSP);
      }
    });

    it('loosens the policy only where a slot actually exists', () => {
      for (const page of SEO_PAGES) {
        const html = renderPage(page);
        expect(html, page.path).toContain(pageHasAds(page) ? adCsp() : STRICT_CSP);
      }
    });

    /**
     * The reason for a per-page policy at all: the ad policy is meaningfully
     * weaker, and it must not become the site's default by accident.
     */
    it('keeps the ad policy narrower than a blanket allow', () => {
      const policy = adCsp();

      expect(policy).toContain("object-src 'none'");
      expect(policy).toContain("form-action 'none'");
      expect(policy).toContain("base-uri 'self'");
      // A wildcard script source would let any origin execute here.
      expect(policy).not.toMatch(/script-src[^;]*\*/);
    });

    it('loads the ad script from Google and nowhere else', () => {
      const script = renderAdScript();
      const sources = [...script.matchAll(/src="(https:\/\/[^"]+)"/g)].map(
        (match) => new URL(match[1] as string).origin,
      );

      expect(sources).toEqual(['https://pagead2.googlesyndication.com']);
    });

    it('emits the loader once per page, not once per slot', () => {
      const page = SEO_PAGES.find((candidate) => pageHasAds(candidate));
      if (!page) throw new Error('expected at least one page with ads');

      const html = renderPage(page);
      const loaders = html.match(/pagead\/js\/adsbygoogle\.js/g) ?? [];

      expect(loaders).toHaveLength(1);
    });

    /**
     * `answer` and `qa` carry `speakable` structured data. An advert inside
     * markup that claims to be the page's answer risks the rich-result
     * eligibility the whole SEO layer is built on.
     */
    it('never places a slot inside the answer or a question', () => {
      for (const page of SEO_PAGES) {
        if (!pageHasAds(page)) continue;

        const html = renderPage(page);
        for (const region of ['answer', 'qa']) {
          const pattern = new RegExp(`class="${region}"[^>]*>[\\s\\S]{0,600}?adsbygoogle`);
          expect(html, `${page.path}: ad inside .${region}`).not.toMatch(pattern);
        }
      }
    });

    /**
     * "Ads exceeding content" is an enforceable AdSense policy, not a matter of
     * taste, and a page that reads as a content farm loses the reader anyway.
     */
    it('keeps ad density under the per-length budget', () => {
      for (const page of SEO_PAGES) {
        if (!pageHasAds(page)) continue;

        const slots = (renderPage(page).match(/<ins class="adsbygoogle"/g) ?? []).length;
        expect(slots, `${page.path} has ${slots} slots`).toBeLessThanOrEqual(3);
        expect(slots, page.path).toBeGreaterThan(0);
      }
    });

    it('reserves height on every slot, so nothing shifts when a creative lands', () => {
      const page = SEO_PAGES.find((candidate) => pageHasAds(candidate));
      if (!page) throw new Error('expected at least one page with ads');

      // The rule lives in the inlined stylesheet, which ships with the page.
      expect(renderPage(page)).toMatch(/\.ad\s*\{[^}]*min-height/);
    });

    it('labels every slot, so an advert is never mistaken for the article', () => {
      const page = SEO_PAGES.find((candidate) => pageHasAds(candidate));
      if (!page) throw new Error('expected at least one page with ads');

      const html = renderPage(page);
      const slots = (html.match(/<ins class="adsbygoogle"/g) ?? []).length;
      const labels = (html.match(/class="ad-label"/g) ?? []).length;

      expect(labels).toBe(slots);
    });
  });

  describe('slot placement', () => {
    it('places nothing on a page with no headings to break at', () => {
      expect(
        slotPositions([
          { kind: 'lead', text: 'one' },
          { kind: 'paragraph', text: 'two' },
        ]),
      ).toEqual([]);
    });

    it('never places a slot before the reader reaches the content', () => {
      const positions = slotPositions([
        { kind: 'lead', text: 'lead' },
        { kind: 'heading', text: 'Immediately after the lead' },
        { kind: 'paragraph', text: 'body '.repeat(400) },
        { kind: 'heading', text: 'Later' },
        { kind: 'paragraph', text: 'more' },
      ]);

      expect(positions).not.toContain(1);
    });
  });
});
