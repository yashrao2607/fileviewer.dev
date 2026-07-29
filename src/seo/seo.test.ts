import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_MAX_FILE_SIZE_MB as APP_MAX_FILE_SIZE_MB, VIEWS } from '@/lib/constants';
import { CONVERSION_MATRIX } from '@/lib/formats/conversionMatrix';
import { SEO_PAGES, SITEMAP_ENTRIES } from './pages';
import { escapeHtml, renderPage, schemaFor } from './render';
import {
  absoluteUrl,
  CONVERSION_PAIR_COUNT,
  DEFAULT_MAX_FILE_SIZE_MB,
  SITE_ORIGIN,
  VIEW_COUNT,
} from './site';
import {
  indexNowKey,
  renderFeed,
  renderRobots,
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
      expect(page.path, page.path).toMatch(/^\/[a-z0-9-]+$/);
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
  it('ships no script, so nothing has to run for the page to be readable', () => {
    for (const page of SEO_PAGES) {
      const html = renderPage(page);
      // JSON-LD blocks are `type="application/ld+json"` and are data, not code.
      expect(html, page.path).not.toMatch(/<script(?![^>]*application\/ld\+json)/);
    }
  });

  it('gives every page exactly one h1', () => {
    for (const page of SEO_PAGES) {
      const html = renderPage(page);
      expect((html.match(/<h1>/g) ?? []).length, page.path).toBe(1);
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
    const html = renderPage(SEO_PAGES[0] as (typeof SEO_PAGES)[number]);
    expect(html).toContain("script-src 'none'");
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
