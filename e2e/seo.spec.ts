import { expect, type Page, test } from '@playwright/test';

/**
 * The generated content pages, as they are actually served.
 *
 * The unit tests check what the renderer produces; these check what the host
 * returns for a real request — that the clean URL resolves, that the page needs
 * no JavaScript, and that a crawler reading it finds what it needs.
 */

const PAGES = [
  '/json-viewer',
  '/yaml-viewer',
  '/xml-viewer',
  '/csv-viewer',
  '/markdown-editor',
  '/json-to-yaml',
  '/yaml-to-json',
  '/json-to-csv',
  '/csv-to-json',
  '/json-validate',
  '/json-compare',
  '/json-graph',
  '/jsonpath',
  '/best-json-viewer',
  '/about',
  '/privacy',
];

/** JSON-LD blocks parsed out of the served document. */
async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((block) => JSON.parse(block));
}

test.describe('landing pages', () => {
  for (const path of PAGES) {
    test(`${path} serves a complete page`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status(), `${path} status`).toBe(200);

      // Exactly one h1, and it is not empty.
      const headings = page.locator('h1');
      await expect(headings).toHaveCount(1);
      await expect(headings).not.toBeEmpty();

      await expect(page.locator('title')).not.toBeEmpty();
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,}/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        new RegExp(`${path.replace(/\//g, '\\/')}$`),
      );
    });
  }

  test('renders with JavaScript disabled', async ({ browser }) => {
    // The whole point of these pages: a crawler, or a person on a bad
    // connection, sees the content without executing anything.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto('/json-viewer');

    await expect(page.getByRole('heading', { name: 'Online JSON viewer', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /open the json viewer/i }).first()).toBeVisible();
    await expect(page.getByText(/never uploaded anywhere/i).first()).toBeVisible();

    await context.close();
  });

  test('carries no executable script at all', async ({ page }) => {
    await page.goto('/json-to-yaml');

    // Read the attribute through Playwright rather than a browser-side
    // callback: the E2E project compiles without the DOM lib, because these
    // files run in Node.
    const scripts = page.locator('script');
    const count = await scripts.count();

    for (let index = 0; index < count; index++) {
      await expect(scripts.nth(index)).toHaveAttribute('type', 'application/ld+json');
    }

    // And nothing is loaded from elsewhere.
    await expect(page.locator('script[src]')).toHaveCount(0);
  });

  test('describes itself with valid structured data', async ({ page }) => {
    await page.goto('/json-to-yaml');
    const nodes = await jsonLd(page);
    const types = nodes.map((node) => node['@type']);

    expect(types).toContain('BreadcrumbList');
    expect(types).toContain('FAQPage');
    expect(types).toContain('HowTo');
    expect(types).toContain('SoftwareApplication');

    const howTo = nodes.find((node) => node['@type'] === 'HowTo') as {
      step: { position: number; name: string }[];
    };
    expect(howTo.step.length).toBeGreaterThanOrEqual(3);
    expect(howTo.step[0]?.position).toBe(1);
  });

  test('shows every question its FAQ markup claims', async ({ page }) => {
    await page.goto('/json-viewer');

    const nodes = await jsonLd(page);
    const faq = nodes.find((node) => node['@type'] === 'FAQPage') as {
      mainEntity: { name: string }[];
    };

    for (const question of faq.mainEntity) {
      // Marking up an answer the page does not show is a structured-data
      // violation with a site-wide penalty.
      await expect(page.getByRole('heading', { name: question.name })).toBeVisible();
    }
  });

  test('links into the app, and the app honours the intent', async ({ page }) => {
    await page.goto('/csv-viewer');
    await page
      .getByRole('link', { name: /open the csv viewer/i })
      .first()
      .click();

    await expect(page).toHaveURL(/\/$/);
    // The landing page said CSV, so a CSV sample opens rather than an empty
    // workspace the visitor has to figure out.
    await expect(page.getByRole('tab', { name: /\.csv/ })).toBeVisible({ timeout: 20_000 });
  });

  test('navigates between related pages', async ({ page }) => {
    await page.goto('/json-viewer');

    await page
      .getByRole('navigation', { name: 'Related' })
      .getByRole('link', { name: 'Validate JSON' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Online JSON validator', level: 1 }),
    ).toBeVisible();
  });

  test('offers the formats from every page header', async ({ page }) => {
    await page.goto('/privacy');

    const nav = page.getByRole('navigation', { name: 'Formats' });
    await expect(nav.getByRole('link', { name: 'JSON' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Markdown' })).toBeVisible();
  });

  test('does not scroll sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    await page.goto('/best-json-viewer');

    const overflow = await page.evaluate<number>(
      'document.documentElement.scrollWidth - window.innerWidth',
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('indexing files', () => {
  test('robots.txt allows crawling and names the sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt');

    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('Allow: /');
    expect(body).toContain('sitemap-index.xml');
  });

  test('the sitemap index points at sub-sitemaps that exist', async ({ request }) => {
    const index = await request.get('/sitemap-index.xml');
    expect(index.status()).toBe(200);

    const body = await index.text();
    const locations = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] as string);
    expect(locations.length).toBeGreaterThanOrEqual(3);

    for (const location of locations) {
      const path = new URL(location).pathname;
      const sub = await request.get(path);
      expect(sub.status(), path).toBe(200);
      expect(await sub.text(), path).toContain('<urlset');
    }
  });

  test('every sitemap URL resolves', async ({ request }) => {
    const core = await request.get('/sitemap-core.xml');
    const body = await core.text();
    const locations = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] as string);

    for (const location of locations) {
      const path = new URL(location).pathname;
      const response = await request.get(path);
      // A sitemap advertising a URL that 404s is the fastest way to lose trust
      // with a crawler.
      expect(response.status(), path).toBe(200);
    }
  });

  test('the feed is well-formed RSS', async ({ request }) => {
    const response = await request.get('/feed.xml');

    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('<rss version="2.0"');
    expect(body).toContain('<channel>');
    expect(body).toContain('<item>');
  });

  test('the app page carries its own structured data', async ({ page }) => {
    await page.goto('/');

    const types = (await jsonLd(page)).map((node) => node['@type']);
    expect(types).toContain('Organization');
    expect(types).toContain('WebSite');
    expect(types).toContain('SoftwareApplication');
  });

  test('an unknown path is a real 404, not the app shell', async ({ request }) => {
    // A soft 404 — 200 plus an empty app — gets indexed as a thin page.
    const response = await request.get('/no-such-page');
    expect(response.status()).toBe(404);
  });
});
