import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_MAX_FILE_SIZE_MB as APP_MAX_FILE_SIZE_MB, VIEWS } from '@/lib/constants';
import { CONVERSION_MATRIX } from '@/lib/formats/conversionMatrix';
import { pageHasAds } from './ads';
import { renderLlmsFullTxt, renderLlmsTxt } from './llms';
import { SEO_PAGES, SITEMAP_ENTRIES } from './pages';
import { ARTICLES } from './pages/blog';
import { escapeHtml, renderPage, schemaFor } from './render';
import {
  absoluteUrl,
  CANONICAL_ORIGIN,
  CONVERSION_PAIR_COUNT,
  DEFAULT_MAX_FILE_SIZE_MB,
  resolveOrigin,
  SITE_ORIGIN,
  sameAsProfiles,
  VIEW_COUNT,
  verificationTokens,
} from './site';
import {
  indexNowKey,
  renderFeed,
  renderOpenSearch,
  renderRobots,
  renderSecurityTxt,
  renderSitemap,
  renderSitemapIndex,
  SITEMAP_GROUPS,
} from './sitemap';

/** Parse the JSON-LD blocks out of a rendered page. */
function jsonLdFrom(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse((match[1] as string).replace(/\\u003c/g, '<')),
  );
}

describe('facts stated on the pages', () => {
  it('matches the file-size ceiling the app enforces', () => {
    // A page promising a limit the app does not honour is the kind of claim
    // that costs trust the first time someone hits it.
    expect(DEFAULT_MAX_FILE_SIZE_MB).toBe(APP_MAX_FILE_SIZE_MB);
  });

  it('matches the number of conversion pairs the engine supports', () => {
    expect(CONVERSION_PAIR_COUNT).toBe(CONVERSION_MATRIX.length);
  });

  it('matches the number of views the app registers', () => {
    expect(VIEW_COUNT).toBe(Object.keys(VIEWS).length);
  });
});

describe('page registry', () => {
  it('gives every page a unique path', () => {
    const paths = SEO_PAGES.map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('uses absolute, lower-case, slash-prefixed paths with no trailing slash', () => {
    for (const page of SEO_PAGES) {
      // One level of nesting is allowed, for `/blog/<slug>`.
      expect(page.path, page.path).toMatch(/^\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
    }
  });

  it('keeps titles and descriptions within what a result page shows', () => {
    for (const page of SEO_PAGES) {
      expect(page.title.length, `${page.path} title`).toBeLessThanOrEqual(75);
      expect(page.description.length, `${page.path} description`).toBeLessThanOrEqual(165);
      expect(page.description.length, `${page.path} description`).toBeGreaterThan(50);
    }
  });

  it('gives every page a direct answer that stands on its own', () => {
    for (const page of SEO_PAGES) {
      // The passage an AI overview quotes has to make sense without the page
      // around it, which in practice means a real sentence of real length.
      expect(page.answer.length, `${page.path}`).toBeGreaterThan(80);
      expect(page.answer, page.path).toMatch(/[.!]$/);
    }
  });

  it('links only to pages that exist', () => {
    const known = new Set<string>([...SEO_PAGES.map((page) => page.path), '/']);

    for (const page of SEO_PAGES) {
      for (const link of page.related) {
        expect(known.has(link.path), `${page.path} → ${link.path}`).toBe(true);
      }
      for (const crumb of page.breadcrumb) {
        expect(known.has(crumb.path), `${page.path} breadcrumb → ${crumb.path}`).toBe(true);
      }
    }
  });

  it('never links a page to itself in its related list', () => {
    for (const page of SEO_PAGES) {
      expect(
        page.related.map((link) => link.path),
        page.path,
      ).not.toContain(page.path);
    }
  });

  it('ends every breadcrumb trail at the page itself', () => {
    for (const page of SEO_PAGES) {
      expect(page.breadcrumb.at(-1)?.path, page.path).toBe(page.path);
      expect(page.breadcrumb[0]?.path, page.path).toBe('/');
    }
  });

  it('points every call to action at the app or another page', () => {
    for (const page of SEO_PAGES) {
      for (const block of page.blocks) {
        if (block.kind !== 'cta') continue;
        expect(block.href, page.path).toMatch(/^\/(\?|$|[a-z])/);
      }
    }
  });

  it('covers all five formats and both directions of the common conversions', () => {
    const paths = new Set(SEO_PAGES.map((page) => page.path));

    for (const slug of [
      '/json-viewer',
      '/yaml-viewer',
      '/xml-viewer',
      '/csv-viewer',
      '/markdown-editor',
    ]) {
      expect(paths.has(slug), slug).toBe(true);
    }

    for (const pair of ['json-to-yaml', 'yaml-to-json', 'json-to-csv', 'csv-to-json']) {
      expect(paths.has(`/${pair}`), pair).toBe(true);
    }
  });
});

describe('structured data', () => {
  it('emits a breadcrumb on every page', () => {
    for (const page of SEO_PAGES) {
      const types = schemaFor(page).map((node) => node['@type']);
      expect(types, page.path).toContain('BreadcrumbList');
    }
  });

  it('emits FAQ markup only where the page shows the questions', () => {
    for (const page of SEO_PAGES) {
      const hasFaqSchema = schemaFor(page).some((node) => node['@type'] === 'FAQPage');
      // Marking up an answer that is not on the page is a structured-data
      // violation, and the penalty applies site-wide rather than per page.
      expect(hasFaqSchema, page.path).toBe((page.faq?.length ?? 0) > 0);
    }
  });

  it('emits HowTo markup only on pages with steps', () => {
    for (const page of SEO_PAGES) {
      const hasHowTo = schemaFor(page).some((node) => node['@type'] === 'HowTo');
      expect(hasHowTo, page.path).toBe(page.howTo !== undefined);
    }
  });

  it('numbers HowTo steps from one, in order', () => {
    for (const page of SEO_PAGES) {
      const howTo = schemaFor(page).find((node) => node['@type'] === 'HowTo');
      if (!howTo) continue;

      const steps = howTo.step as { position: number }[];
      expect(steps.map((step) => step.position)).toEqual(steps.map((_, index) => index + 1));
    }
  });

  it('states that the application is free wherever it describes it', () => {
    for (const page of SEO_PAGES) {
      const app = schemaFor(page).find((node) => node['@type'] === 'SoftwareApplication');
      if (!app) continue;

      expect(app.isAccessibleForFree).toBe(true);
      expect((app.offers as { price: string }).price).toBe('0');
    }
  });

  it('uses absolute URLs everywhere a URL appears', () => {
    for (const page of SEO_PAGES) {
      const json = JSON.stringify(schemaFor(page));
      for (const url of json.match(/"https?:\/\/[^"]+"/g) ?? []) {
        expect(url.startsWith(`"${SITE_ORIGIN}`) || url.startsWith('"https://schema.org')).toBe(
          true,
        );
      }
    }
  });

  it('answers each FAQ question with text the page also shows', () => {
    for (const page of SEO_PAGES) {
      if (!page.faq) continue;
      const html = renderPage(page);
      for (const entry of page.faq) {
        expect(html, `${page.path}: ${entry.question}`).toContain(escapeHtml(entry.question));
      }
    }
  });
});

describe('rendered HTML', () => {
  /**
   * With no advertising configured — which is every build until a publisher ID
   * is set — a content page still ships nothing executable. This is narrowed
   * rather than deleted: `ads.test.ts` asserts what an ad page may contain, and
   * between them the two cover every page in both states.
   */
  it('ships no script on a page that carries no advertising', () => {
    for (const page of SEO_PAGES) {
      if (pageHasAds(page)) continue;

      const html = renderPage(page);
      // JSON-LD blocks are `type="application/ld+json"` and are data, not code.
      expect(html, page.path).not.toMatch(/<script(?![^>]*application\/ld\+json)/);
    }
  });

  /**
   * The other half of the same claim: a page that does advertise loads the ad
   * network and nothing else. Together these two say that script on this site
   * is either absent or Google's, never anybody's else.
   */
  it('loads nothing but the ad network on a page that advertises', () => {
    for (const page of SEO_PAGES) {
      if (!pageHasAds(page)) continue;

      const html = renderPage(page);
      const sources = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(
        (match) => new URL(match[1] as string).origin,
      );

      expect(new Set(sources), page.path).toEqual(
        new Set(['https://pagead2.googlesyndication.com']),
      );
    }
  });

  it('gives every page exactly one h1', () => {
    for (const page of SEO_PAGES) {
      const html = renderPage(page);
      expect((html.match(/<h1>/g) ?? []).length, page.path).toBe(1);
    }
  });

  /**
   * An H4 directly under an H2 describes a section that does not exist. Parsers
   * building an outline from the document — search engines, screen readers, the
   * AI crawlers that read the page instead of rendering it — treat the gap as a
   * missing level rather than a style choice, which is why an audit flags it.
   *
   * Checked against the rendered HTML rather than the block list, because the
   * levels only become a hierarchy once `renderBlock` has emitted them.
   */
  it('never skips a heading level on any page', () => {
    for (const page of SEO_PAGES) {
      const levels = [...renderPage(page).matchAll(/<h([1-6])[\s>]/g)].map((match) =>
        Number(match[1]),
      );

      expect(levels[0], `${page.path} does not open with its h1`).toBe(1);

      for (let i = 1; i < levels.length; i += 1) {
        const previous = levels[i - 1] ?? 1;
        const current = levels[i] ?? 1;
        expect(
          current - previous,
          `${page.path} jumps from h${previous} to h${current}`,
        ).toBeLessThanOrEqual(1);
      }
    }
  });

  it('sets a canonical URL matching the page path', () => {
    for (const page of SEO_PAGES) {
      const html = renderPage(page);
      expect(html, page.path).toContain(`rel="canonical" href="${absoluteUrl(page.path)}"`);
    }
  });

  it('sets the title, description and Open Graph tags', () => {
    const html = renderPage(SEO_PAGES[0] as (typeof SEO_PAGES)[number]);

    expect(html).toContain('<title>');
    expect(html).toContain('name="description"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('name="twitter:card"');
  });

  it('escapes text that would otherwise become markup', () => {
    expect(escapeHtml('<script>alert("x")</script>')).not.toContain('<script>');
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('escapes the angle bracket in JSON-LD so a value cannot close the script', () => {
    const page = {
      ...(SEO_PAGES[0] as (typeof SEO_PAGES)[number]),
      description: 'Contains </script><img> markup',
    };

    const html = renderPage(page);
    const scripts = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) ?? [];

    // One closing tag per opening tag: an unescaped `</script>` inside a value
    // would produce more.
    expect(scripts.length).toBe(jsonLdFrom(html).length);
  });

  it('produces parseable JSON-LD', () => {
    for (const page of SEO_PAGES) {
      expect(() => jsonLdFrom(renderPage(page)), page.path).not.toThrow();
    }
  });

  it('declares a policy forbidding script on a page that has none', () => {
    const page = SEO_PAGES.find((candidate) => !pageHasAds(candidate));
    if (!page) throw new Error('expected at least one page without advertising');

    expect(renderPage(page), page.path).toContain("script-src 'none'");
  });

  it('includes a skip link and a language', () => {
    const html = renderPage(SEO_PAGES[0] as (typeof SEO_PAGES)[number]);
    expect(html).toContain('class="skip"');
    expect(html).toContain('<html lang="en"');
  });
});

describe('sitemaps', () => {
  it('lists the home page and every generated page exactly once', () => {
    const paths = SITEMAP_ENTRIES.map((entry) => entry.path);

    expect(paths).toContain('/');
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.length).toBe(SEO_PAGES.length + 1);
  });

  it('splits every entry into exactly one sub-sitemap', () => {
    const counted = SITEMAP_GROUPS.reduce((total, group) => {
      const xml = renderSitemap(group);
      return total + (xml.match(/<url>/g) ?? []).length;
    }, 0);

    expect(counted).toBe(SITEMAP_ENTRIES.length);
  });

  it('writes well-formed XML with absolute locations', () => {
    for (const group of SITEMAP_GROUPS) {
      const xml = renderSitemap(group);
      expect(xml, group).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml, group).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
      for (const loc of xml.match(/<loc>([^<]+)<\/loc>/g) ?? []) {
        expect(loc, group).toContain(SITE_ORIGIN);
      }
    }
  });

  it('gives priorities between 0 and 1', () => {
    for (const entry of SITEMAP_ENTRIES) {
      expect(entry.priority, entry.path).toBeGreaterThan(0);
      expect(entry.priority, entry.path).toBeLessThanOrEqual(1);
    }
  });

  it('points the index at every sub-sitemap', () => {
    const index = renderSitemapIndex();
    for (const group of SITEMAP_GROUPS) {
      expect(index, group).toContain(`sitemap-${group}.xml`);
    }
  });
});

describe('robots.txt', () => {
  const robots = renderRobots();

  it('allows crawling and names the sitemap index', () => {
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap-index.xml`);
  });

  it('keeps the embed frame out of the index', () => {
    expect(robots).toContain('Disallow: /embed');
  });

  it('does not disallow a page the sitemap advertises', () => {
    const disallowed = [...robots.matchAll(/^Disallow: (.+)$/gm)].map((match) => match[1]);

    for (const entry of SITEMAP_ENTRIES) {
      for (const rule of disallowed) {
        if (!rule || rule.includes('*')) continue;
        expect(entry.path.startsWith(rule), `${entry.path} vs ${rule}`).toBe(false);
      }
    }
  });
});

describe('feed', () => {
  it('is well-formed RSS with absolute, unique links', () => {
    const feed = renderFeed();

    expect(feed).toContain('<rss version="2.0"');
    expect(feed).toContain('<channel>');

    const links = [...feed.matchAll(/<link>([^<]+)<\/link>/g)].map((match) => match[1]);
    expect(links.length).toBeGreaterThan(1);
    for (const link of links) expect(link).toContain(SITE_ORIGIN);
  });
});

describe('IndexNow key', () => {
  const original = process.env.INDEXNOW_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.INDEXNOW_KEY;
    else process.env.INDEXNOW_KEY = original;
  });

  it('is absent when unconfigured, rather than invented', () => {
    delete process.env.INDEXNOW_KEY;
    expect(indexNowKey()).toBeNull();
  });

  it('accepts a well-formed key', () => {
    process.env.INDEXNOW_KEY = 'a1b2c3d4e5f6';
    expect(indexNowKey()).toBe('a1b2c3d4e5f6');
  });

  it('refuses a malformed key at build time rather than at submission time', () => {
    process.env.INDEXNOW_KEY = 'not a key';
    expect(() => indexNowKey()).toThrow(/hexadecimal/);
  });
});

describe('articles', () => {
  it('ships the full guide set behind a hub', () => {
    expect(ARTICLES.length).toBeGreaterThanOrEqual(6);
    expect(SEO_PAGES.some((page) => page.path === '/blog')).toBe(true);
  });

  it('gives every article a publication date and a reading estimate', () => {
    for (const article of ARTICLES) {
      expect(article.article?.published, article.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.readingMinutes, article.path).toBeGreaterThan(0);
    }
  });

  it('states who wrote each one and why they would know', () => {
    for (const article of ARTICLES) {
      // First-hand experience is only a signal, and only worth a reader's
      // trust, if it is actually stated.
      expect(article.article?.credentials?.length ?? 0, article.path).toBeGreaterThan(30);
    }
  });

  it('emits Article schema, and not SoftwareApplication', () => {
    for (const article of ARTICLES) {
      const types = schemaFor(article).map((node) => node['@type']);
      expect(types, article.path).toContain('Article');
      // An article describes a subject, not a program; marking it up as
      // software is the kind of mismatch that costs a site its rich results.
      expect(types, article.path).not.toContain('SoftwareApplication');
    }
  });

  it('dates the Article schema from the article, not from the build', () => {
    for (const article of ARTICLES) {
      const node = schemaFor(article).find((entry) => entry['@type'] === 'Article');
      expect(node?.datePublished, article.path).toBe(article.article?.published);
    }
  });

  it('is long enough to be worth ranking', () => {
    for (const article of ARTICLES) {
      const words = renderPage(article)
        .replace(/<[^>]+>/g, ' ')
        .split(/\s+/)
        .filter(Boolean).length;

      expect(words, `${article.path} word count`).toBeGreaterThan(700);
    }
  });

  it('uses subheadings to break up long articles', () => {
    for (const article of ARTICLES) {
      const headings = article.blocks.filter((block) => block.kind === 'heading');
      expect(headings.length, article.path).toBeGreaterThanOrEqual(4);
    }
  });

  it('renders heading levels as the matching element', () => {
    const html = renderPage({
      ...(ARTICLES[0] as (typeof ARTICLES)[number]),
      blocks: [
        { kind: 'heading', text: 'Section', level: 2 },
        { kind: 'heading', text: 'Subsection', level: 3 },
      ],
    });

    expect(html).toContain('<h2>Section</h2>');
    expect(html).toContain('<h3>Subsection</h3>');
  });

  it('shows the publication and review dates', () => {
    const html = renderPage(ARTICLES[0] as (typeof ARTICLES)[number]);

    expect(html).toContain('<time datetime=');
    expect(html).toContain('Published');
    expect(html).toContain('reviewed');
  });

  it('leaves no byline on a page that is not an article', () => {
    const product = SEO_PAGES.find((page) => page.path === '/json-viewer');
    expect(product?.article).toBeUndefined();
    expect(renderPage(product as (typeof SEO_PAGES)[number])).not.toContain('class="byline"');
  });
});

describe('inline link syntax', () => {
  const pageWith = (text: string) => ({
    ...(SEO_PAGES[0] as (typeof SEO_PAGES)[number]),
    blocks: [{ kind: 'paragraph' as const, text }],
  });

  it('turns a site-relative link into an anchor', () => {
    expect(renderPage(pageWith('See [the viewer](/json-viewer).'))).toContain(
      '<a href="/json-viewer">the viewer</a>',
    );
  });

  it('refuses an off-site or scripted target', () => {
    // Escaped first, so the bracket text survives as plain text and no anchor
    // with a foreign scheme can be produced from authored content.
    const html = renderPage(pageWith('[click](javascript:alert(1)) and [away](https://evil.test)'));

    expect(html).not.toContain('<a href="javascript:');
    expect(html).not.toContain('<a href="https://evil.test"');
  });
});

describe('conversion coverage', () => {
  it('has a page for every pair the engine supports', () => {
    const pages = new Set(SEO_PAGES.map((page) => page.path));

    for (const entry of CONVERSION_MATRIX) {
      expect(pages.has(`/${entry.from}-to-${entry.to}`), `${entry.from}->${entry.to}`).toBe(true);
    }
  });

  it('links each pair to its reverse, which now always exists', () => {
    for (const entry of CONVERSION_MATRIX) {
      const page = SEO_PAGES.find(
        (candidate) => candidate.path === `/${entry.from}-to-${entry.to}`,
      );
      const reverse = `/${entry.to}-to-${entry.from}`;

      expect(
        page?.related.map((link) => link.path),
        page?.path,
      ).toContain(reverse);
    }
  });
});

describe('internal linking', () => {
  /** Inbound links per page, counting `related` lists and breadcrumb trails. */
  function inboundCounts(): Map<string, number> {
    const counts = new Map(SEO_PAGES.map((page) => [page.path, 0]));

    const bump = (path: string) => {
      const current = counts.get(path);
      if (current !== undefined) counts.set(path, current + 1);
    };

    for (const page of SEO_PAGES) {
      for (const link of page.related) bump(link.path);
      for (const crumb of page.breadcrumb) if (crumb.path !== page.path) bump(crumb.path);
    }

    return counts;
  }

  /**
   * A page reachable only from the sitemap is a page a crawler will fetch and
   * then rank on nothing: internal links are how a site says which of its own
   * pages matter. Orphans here are almost always an oversight — a page added
   * without adding it to anything's `related` list — so this asserts rather
   * than reports.
   */
  it('leaves no page reachable only from the sitemap', () => {
    const orphans = [...inboundCounts()].filter(([, count]) => count === 0).map(([path]) => path);

    expect(orphans).toEqual([]);
  });

  it('points every related link at a page that exists', () => {
    const paths = new Set<string>(SEO_PAGES.map((page) => page.path));
    paths.add('/');

    for (const page of SEO_PAGES) {
      for (const link of page.related) {
        expect(paths.has(link.path), `${page.path} -> ${link.path}`).toBe(true);
      }
    }
  });

  it('never links a page to itself', () => {
    for (const page of SEO_PAGES) {
      expect(
        page.related.map((link) => link.path),
        page.path,
      ).not.toContain(page.path);
    }
  });
});

describe('answer surfaces for AI and voice results', () => {
  it('marks the direct answer and the questions with the selectors speakable names', () => {
    const page = SEO_PAGES.find((candidate) => (candidate.faq ?? []).length > 0);
    if (!page) throw new Error('expected at least one page with FAQ entries');

    const html = renderPage(page);
    const speakable = schemaFor(page).find((node) => node.speakable !== undefined);
    if (!speakable) throw new Error('expected a speakable node in the page schema');

    const selectors = (speakable.speakable as { cssSelector: string[] }).cssSelector;

    // A selector that matches nothing is a claim the page does not support, and
    // structured data that disagrees with the page is worse than none.
    for (const selector of selectors) {
      expect(html, selector).toContain(`class="${selector.replace('.', '')}"`);
    }
  });

  it('gives every page an answer short enough to be quoted whole', () => {
    for (const page of SEO_PAGES) {
      const words = page.answer.trim().split(/\s+/).length;
      expect(words, `${page.path} (${words} words)`).toBeLessThanOrEqual(80);
      expect(words, `${page.path} (${words} words)`).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('machine-readable summaries', () => {
  it('lists every page in llms.txt', () => {
    const text = renderLlmsTxt();

    for (const page of SEO_PAGES) {
      expect(text, page.path).toContain(`${SITE_ORIGIN}${page.path})`);
    }
  });

  /**
   * The whole value of this file is that a model quoting it says the same thing
   * the site does. If a number here were typed rather than imported it would
   * drift, and the file would become a source of confident wrong answers.
   */
  it('states the same numbers the pages state', () => {
    const text = renderLlmsTxt();

    expect(text).toContain(`${DEFAULT_MAX_FILE_SIZE_MB} MB`);
    expect(text).toContain(`${CONVERSION_PAIR_COUNT} ordered format pairs`);
    expect(text).toContain(`**Views:** ${VIEW_COUNT}`);
  });

  it('carries every page answer into llms-full.txt', () => {
    const text = renderLlmsFullTxt();

    for (const page of SEO_PAGES) {
      expect(text, page.path).toContain(page.answer);
    }
  });

  it('claims nothing in llms.txt that the site does not do', () => {
    const text = renderLlmsTxt().toLowerCase();

    // The corrections block exists to pre-empt these exact fabrications; if the
    // file ever asserted one as a feature, it would be teaching the mistake.
    expect(text).not.toContain('unlimited file size');
    expect(text).not.toContain('browser extension for');
    expect(text).toContain('lossy');
  });
});

describe('ownership and identity signals', () => {
  const ENV_KEYS = [
    'VITE_GOOGLE_VERIFICATION',
    'VITE_BING_VERIFICATION',
    'VITE_YANDEX_VERIFICATION',
    'VITE_REPOSITORY_URL',
  ] as const;

  const saved = new Map(ENV_KEYS.map((key) => [key, process.env[key]]));

  afterEach(() => {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('emits no meta tag for a console that was never configured', () => {
    for (const key of ENV_KEYS) delete process.env[key];

    expect(verificationTokens()).toEqual([]);
    expect(sameAsProfiles()).toEqual([]);
  });

  it('emits a tag per configured console, under the name that console looks for', () => {
    process.env.VITE_GOOGLE_VERIFICATION = 'g-token';
    process.env.VITE_BING_VERIFICATION = 'b-token';
    delete process.env.VITE_YANDEX_VERIFICATION;

    expect(verificationTokens()).toEqual([
      { name: 'google-site-verification', content: 'g-token' },
      { name: 'msvalidate.01', content: 'b-token' },
    ]);
  });

  it('treats a blank token as unset rather than emitting an empty tag', () => {
    process.env.VITE_BING_VERIFICATION = '   ';

    expect(verificationTokens().some((token) => token.name === 'msvalidate.01')).toBe(false);
  });
});

describe('documented counts', () => {
  /**
   * The docs quote a page count, and prose cannot import a constant. It went
   * stale within one commit of being written — hence this. Reading the files
   * is cheap and the alternative is a number nobody notices is wrong.
   */
  it.each(['README.md', 'CHANGELOG.md'])('states the real page count in %s', async (file) => {
    const { readFile } = await import('node:fs/promises');
    const { join } = await import('node:path');
    const text = await readFile(join(process.cwd(), file), 'utf8');

    const quoted = text.match(/\*\*(\d+) static content pages\*\*/);
    expect(quoted, `${file} should quote a page count`).not.toBeNull();
    expect(Number(quoted?.[1]), file).toBe(SEO_PAGES.length);
  });
});

describe('discovery files', () => {
  it('describes the site as a search provider in valid OpenSearch XML', () => {
    const xml = renderOpenSearch();

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns="http://a9.com/-/spec/opensearch/1.1/"');
    // A ShortName over 16 characters is rejected outright by the spec.
    const shortName = xml.match(/<ShortName>([^<]*)<\/ShortName>/)?.[1] ?? '';
    expect(shortName.length).toBeGreaterThan(0);
    expect(shortName.length).toBeLessThanOrEqual(16);
    expect(xml).toContain('{searchTerms}');
  });

  describe('security.txt', () => {
    const saved = process.env.SECURITY_CONTACT;

    afterEach(() => {
      if (saved === undefined) delete process.env.SECURITY_CONTACT;
      else process.env.SECURITY_CONTACT = saved;
    });

    it('emits nothing rather than a placeholder when no contact is configured', () => {
      delete process.env.SECURITY_CONTACT;

      expect(renderSecurityTxt('2027-01-01T00:00:00Z')).toBeNull();
    });

    it('adds the scheme a bare address is missing, because the spec requires a URI', () => {
      process.env.SECURITY_CONTACT = 'security@example.test';

      expect(renderSecurityTxt('2027-01-01T00:00:00Z')).toContain(
        'Contact: mailto:security@example.test',
      );
    });

    it('leaves an address that already has a scheme alone', () => {
      process.env.SECURITY_CONTACT = 'https://example.test/report';

      const text = renderSecurityTxt('2027-01-01T00:00:00Z');
      expect(text).toContain('Contact: https://example.test/report');
      expect(text).not.toContain('mailto:https');
    });

    it('carries the Expires field the RFC makes mandatory', () => {
      process.env.SECURITY_CONTACT = 'security@example.test';

      expect(renderSecurityTxt('2027-01-01T00:00:00Z')).toContain('Expires: 2027-01-01T00:00:00Z');
    });
  });

  /**
   * A social card is the one asset whose failure is invisible locally: the page
   * looks fine, and only a share preview shows the broken image. So the paths in
   * the markup are checked against what is on disk.
   */
  it('points og:image and the icons at files that exist', async () => {
    const { access } = await import('node:fs/promises');
    const { join } = await import('node:path');

    const html = renderPage(SEO_PAGES[0] as (typeof SEO_PAGES)[number]);
    // Only the assets that ship from `public/`. The XML files — sitemaps, the
    // feed, opensearch.xml — are emitted by the build and are not on disk here.
    const referenced = [
      ...html.matchAll(
        /(?:content|href)="(?:https:\/\/[^/]+)?(\/[^"]+\.(?:png|svg|webmanifest))"/g,
      ),
    ].map((match) => match[1] as string);

    expect(referenced.length).toBeGreaterThan(0);

    for (const path of new Set(referenced)) {
      await expect(
        access(join(process.cwd(), 'public', path)),
        `public${path} is referenced but missing`,
      ).resolves.toBeUndefined();
    }
  });
});

describe('page distinctiveness', () => {
  /** Visible text of a rendered page: no markup, no JSON-LD, no styles. */
  function visibleText(html: string): string {
    return html
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<style[\s\S]*?<\/style>/g, ' ')
      .replace(/<head[\s\S]*?<\/head>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z]+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Overlapping five-word windows — the standard shape for near-duplicate detection. */
  function shingles(text: string): Set<string> {
    const words = text.toLowerCase().split(/\s+/);
    const set = new Set<string>();
    for (let index = 0; index + 5 <= words.length; index++) {
      set.add(words.slice(index, index + 5).join(' '));
    }
    return set;
  }

  function similarity(a: Set<string>, b: Set<string>): number {
    let shared = 0;
    for (const shingle of a) if (b.has(shingle)) shared++;
    return shared / (a.size + b.size - shared || 1);
  }

  /**
   * Twenty pages generated from one template is a spam pattern, not a scale win.
   *
   * These pages are built from a matrix, which makes it very easy to end up with
   * twenty documents differing only in substituted nouns — and when that was
   * last measured, 99 of the 861 pairings were above 0.5 and the worst was
   * 0.695. Google's scaled-content-abuse policy describes exactly that shape,
   * and the exposure is the whole section rather than one page.
   *
   * 0.45 sits above where the set currently is with room for ordinary editing,
   * and well below where a templated page lands. A failure here means new copy
   * needs something specific to say, not that the threshold needs raising.
   */
  it('keeps every pair of pages meaningfully different', () => {
    const rendered = SEO_PAGES.map((page) => ({
      path: page.path,
      shingles: shingles(visibleText(renderPage(page))),
    }));

    const worst: { pair: string; score: number }[] = [];
    for (let i = 0; i < rendered.length; i++) {
      for (let j = i + 1; j < rendered.length; j++) {
        const a = rendered[i] as (typeof rendered)[number];
        const b = rendered[j] as (typeof rendered)[number];
        const score = similarity(a.shingles, b.shingles);
        if (score > 0.45) worst.push({ pair: `${a.path} vs ${b.path}`, score });
      }
    }

    expect(worst.sort((x, y) => y.score - x.score)).toEqual([]);
  });

  it('gives every page a unique title, description and h1', () => {
    for (const field of ['title', 'description', 'h1'] as const) {
      const values = SEO_PAGES.map((page) => page[field].trim());
      const duplicates = values.filter((value, index) => values.indexOf(value) !== index);

      expect(duplicates, `duplicate ${field}`).toEqual([]);
    }
  });

  /**
   * A page too thin to answer its own question competes with nothing. This is a
   * floor, not a target — padding to clear it would defeat the point — so it sits
   * well under where the shortest real page is.
   */
  it('gives every page enough substance to stand on', () => {
    for (const page of SEO_PAGES) {
      const words = visibleText(renderPage(page)).split(/\s+/).length;
      expect(words, `${page.path} has ${words} words`).toBeGreaterThan(300);
    }
  });
});

describe('the origin the build advertises', () => {
  const KEYS = ['SITE_ORIGIN', 'VERCEL_PROJECT_PRODUCTION_URL'] as const;
  const saved = new Map(KEYS.map((key) => [key, process.env[key]]));

  afterEach(() => {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const clear = () => {
    for (const key of KEYS) delete process.env[key];
  };

  it('falls back to the domain the site is meant to live at', () => {
    clear();
    expect(resolveOrigin()).toBe(CANONICAL_ORIGIN);
  });

  /**
   * The case this exists for: the site was live and being crawled on its
   * `*.vercel.app` address while `fileviewer.dev` had no DNS record at all. Every
   * canonical pointed at a host that did not resolve, which is worse than
   * pointing nowhere — it invites the crawler to drop the page it can read in
   * favour of one it cannot fetch.
   */
  it('follows the host Vercel is actually serving', () => {
    clear();
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'fileviewer.vercel.app';

    expect(resolveOrigin()).toBe('https://fileviewer.vercel.app');
  });

  it('does not double the scheme when the variable already carries one', () => {
    clear();
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'https://example.test';

    expect(resolveOrigin()).toBe('https://example.test');
  });

  it('lets an explicit origin win, for hosts that set neither', () => {
    clear();
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'ignored.vercel.app';
    process.env.SITE_ORIGIN = 'https://example.test/';

    // Trailing slash stripped: every caller appends a slash-prefixed path.
    expect(resolveOrigin()).toBe('https://example.test');
  });

  it('keeps the canonical, the sitemap and the schema on one host', () => {
    const host = new URL(SITE_ORIGIN).host;
    const page = SEO_PAGES[0] as (typeof SEO_PAGES)[number];

    for (const url of renderPage(page).match(/https:\/\/[^"< ]+/g) ?? []) {
      if (url.startsWith('https://schema.org')) continue;
      // The ad network is deliberately off-host, and its origins appear both
      // in the loader and in the content policy that permits it. This assertion
      // is about the URLs the page claims as its own — canonical, og:url,
      // sitemap entries, schema @id — not every string in the document.
      if (/google|doubleclick|adtrafficquality/.test(url)) {
        continue;
      }
      expect(new URL(url).host, url).toBe(host);
    }

    for (const loc of renderSitemap('core').match(/<loc>([^<]+)</g) ?? []) {
      expect(new URL(loc.replace(/<\/?loc>/g, '')).host).toBe(host);
    }
  });
});
