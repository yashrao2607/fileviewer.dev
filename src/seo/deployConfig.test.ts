import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `vercel.json`, checked before a deploy has to reject it.
 *
 * This exists because of a real outage: a `"_comment_rewrites"` key was added to
 * explain a decision, and every production deploy failed for two days. The file
 * is validated against https://openapi.vercel.sh/vercel.json, which sets
 * `"additionalProperties": false` at the root — so an unknown key is not an
 * ignored annotation, it invalidates the whole document, and the deploy dies
 * before the build starts. Nothing local catches it: the app builds, the tests
 * pass, and only the host complains.
 *
 * JSON has no comments. Anything that needs explaining belongs in README.md or
 * CLAUDE.md, not smuggled into a config file as a fake key.
 */
describe('vercel.json', () => {
  const raw = readFileSync(join(process.cwd(), 'vercel.json'), 'utf8');

  /** Root properties Vercel accepts. Anything else fails validation. */
  const ALLOWED = new Set([
    '$schema',
    'buildCommand',
    'cleanUrls',
    'crons',
    'devCommand',
    'framework',
    'functions',
    'git',
    'headers',
    'ignoreCommand',
    'images',
    'installCommand',
    'outputDirectory',
    'public',
    'redirects',
    'regions',
    'rewrites',
    'trailingSlash',
  ]);

  it('is valid JSON', () => {
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  it('uses only root properties Vercel accepts', () => {
    const config = JSON.parse(raw) as Record<string, unknown>;
    const unknown = Object.keys(config).filter((key) => !ALLOWED.has(key));

    expect(unknown, 'unknown keys make the whole file invalid, not just ignored').toEqual([]);
  });

  it('has no comment-shaped keys, which JSON cannot express', () => {
    const config = JSON.parse(raw) as Record<string, unknown>;
    const commentish = Object.keys(config).filter((key) => /^(_|\/\/|#)/.test(key));

    expect(commentish).toEqual([]);
  });

  /**
   * The build is `appType: 'mpa'` and every content path is a real file, so a
   * catch-all rewrite would return the app shell with a 200 for any typo and get
   * it indexed as a thin page. This is the assertion that decision needs.
   */
  it('adds no catch-all rewrite', () => {
    const config = JSON.parse(raw) as { rewrites?: { source: string }[] };

    for (const rewrite of config.rewrites ?? []) {
      expect(rewrite.source, 'a catch-all rewrite turns every 404 into a soft 200').not.toMatch(
        /^\/(\(\.\*\)|:path\*|\*)?$/,
      );
    }
  });
});

/**
 * The domain, asserted in one place.
 *
 * The project shipped with `fileview.dev` baked into 74 places across 30 files
 * while the actual domain was `fileviewer.dev` — one letter, and every canonical,
 * sitemap entry, JSON-LD `@id` and piece of on-page copy named a host that did
 * not exist. Nothing failed: the build was clean, the tests were green, and the
 * only symptom was that search engines were told to prefer a URL they could not
 * fetch.
 */
describe('the domain', () => {
  const EXPECTED = 'fileviewer.dev';

  it('is the one the app and the SEO layer agree on', async () => {
    const { CANONICAL_ORIGIN } = await import('./site');
    const { APP_DOMAIN } = await import('@/lib/constants');

    expect(new URL(CANONICAL_ORIGIN).host.replace(/^www\./, '')).toBe(EXPECTED);
    expect(APP_DOMAIN).toBe(EXPECTED);
  });

  /**
   * The apex 308-redirects to www, so a canonical on the apex is a canonical to
   * a redirect. Crawlers follow it, but a redirecting canonical is a weaker
   * signal than one that resolves directly.
   */
  it('names the host that answers, not the one that redirects', async () => {
    const { CANONICAL_ORIGIN } = await import('./site');

    expect(CANONICAL_ORIGIN).toBe('https://www.fileviewer.dev');
  });

  it('leaves no page copy naming the old domain', async () => {
    const { SEO_PAGES } = await import('./pages');

    for (const page of SEO_PAGES) {
      const text = JSON.stringify(page);
      // `fileview.dev` without the "er" — the domain that never existed.
      expect(text, `${page.path} names a non-existent domain`).not.toMatch(/[^r]fileview\.dev/);
    }
  });
});
