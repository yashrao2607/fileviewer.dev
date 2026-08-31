import { expect, test } from '@playwright/test';

/**
 * The homepage shell, which exists for two audiences at once.
 *
 * `/` is a mount point, so anything that reads HTML without executing it — most
 * AI crawlers, link previews, SEO auditors — used to see an empty document. The
 * build now inlines a description of the tool into it.
 *
 * The first version of that painted immediately and React wiped it a quarter of
 * a second later, so every visit began with six hundred words appearing and
 * vanishing. These two tests hold both ends of the fix: it must never be seen by
 * someone whose app starts normally, and it must still be seen by someone whose
 * app cannot start at all. Losing either one is a silent regression — the first
 * looks like a broken page, the second empties the homepage for crawlers.
 */

/**
 * Watches the shell's opacity every frame, so a flash cannot happen unobserved,
 * and records when the app replaced it.
 *
 * Both numbers are needed: opacity alone cannot distinguish the bug from correct
 * behaviour. A mount slower than the reveal delay is exactly the case the shell
 * exists to cover, and on a loaded CI machine that happens legitimately.
 */
const RECORD_SHELL = `
  window.__shellPeak = 0;
  window.__shellGoneAt = null;
  const sample = () => {
    const shell = document.getElementById('fv-shell');
    if (!shell) {
      if (window.__shellGoneAt === null) window.__shellGoneAt = performance.now();
      return;
    }
    const opacity = Number(getComputedStyle(shell).opacity) || 0;
    if (opacity > window.__shellPeak) window.__shellPeak = opacity;
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
`;

test.describe('homepage shell', () => {
  test('never paints when the app mounts normally', async ({ page }) => {
    await page.addInitScript(RECORD_SHELL);
    await page.goto('/');

    // The app is up once its empty state is on screen; by then the shell has
    // been replaced and the sampler has stopped.
    await expect(
      page.getByRole('heading', { name: /drop a .*file to get started/i }),
    ).toBeVisible();

    const { peak, goneAt } = await page.evaluate<{ peak: number; goneAt: number | null }>(
      `({ peak: window.__shellPeak ?? 0, goneAt: window.__shellGoneAt })`,
    );

    // The bug is painting *despite* a mount that beat the delay. A slower mount
    // than that — a cold cache, a loaded machine, a real phone — is the case the
    // shell is for, and showing it then is the intended behaviour, so asserting
    // a flat zero would fail on the very scenario the content serves.
    if (goneAt !== null && goneAt < 900) {
      expect(peak, `the shell painted at opacity ${peak} despite mounting in ${goneAt}ms`).toBe(0);
    }

    await expect(page.locator('#fv-shell')).toHaveCount(0);
  });

  /**
   * The other half. If the delay were ever raised past the point of usefulness,
   * or the animation dropped for something that never resolves, this content
   * would be invisible to a reader on a slow connection while still sitting in
   * the HTML — which is the one shape of this that would deserve to be called
   * hidden text.
   */
  test('reveals itself when the app cannot start', async ({ page }) => {
    // Nothing to mount React, so the shell is all there is — the same position a
    // visitor with scripts blocked is in.
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/');

    const heading = page.getByRole('heading', {
      name: /view, convert and validate json/i,
    });

    await expect(heading).toBeVisible({ timeout: 5000 });

    // Polled, not read once: Playwright treats a fully transparent element as
    // visible, so the heading assertion above passes long before the reveal has
    // run. What matters is that the opacity actually arrives at 1 on its own,
    // with nothing clicked and no interaction of any kind.
    //
    // String form, like the other specs: these files are type-checked without
    // the DOM lib, so a browser global referenced directly fails the build.
    await expect
      .poll(
        () =>
          page.evaluate<number>(
            `Number(getComputedStyle(document.getElementById('fv-shell')).opacity)`,
          ),
        { message: 'the shell never became readable', timeout: 5000 },
      )
      .toBeGreaterThan(0.9);

    // The links are the point: this is the only path a non-rendering crawler has
    // from the homepage into the 43 pages that carry the site's content.
    await expect(page.locator('#fv-shell a[href^="/"]')).not.toHaveCount(0);
  });
});

/**
 * The home page as an ad-network reviewer and a rendering crawler see it.
 *
 * AdSense declined the site for "low value content". The written material was
 * never the problem — forty-five pages of it exist — but the home page was a
 * drop target linking to six of them in eleven-pixel grey, and that is the page
 * a reviewer lands on. What follows is the fix stated as a test, so a later
 * tidy-up of the empty state cannot quietly restore the thing that was judged.
 */
test.describe('home page content', () => {
  test('shows real content, not only a drop target', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: /a viewer, converter and validator/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /why it runs here instead of on a server/i }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: /^guides$/i })).toBeVisible();

    // Measured through Playwright's own innerText rather than an expression in
    // the page. `textContent` runs adjacent blocks together — "machineDrop in a
    // JSON export" — so splitting it on whitespace under-counts by a factor of
    // four, and in-page `innerText` reports only what has been laid out.
    const words = (await page.locator('body').innerText()).trim().split(/\s+/).filter(Boolean);

    expect(words.length, `the home page rendered ${words.length} words`).toBeGreaterThan(250);
  });

  test('links into the written guides from the home page', async ({ page }) => {
    await page.goto('/');

    const guideLinks = page.locator('a[href^="/blog"]');
    expect(await guideLinks.count()).toBeGreaterThanOrEqual(4);

    // The link has to actually go somewhere: this build has no catch-all
    // rewrite, so a renamed page is a hard 404 on the site's busiest page.
    await page.getByRole('link', { name: /yaml, from the syntax up/i }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/YAML/i);
  });

  /**
   * The content is for the person still deciding, not the person working. If it
   * survived a file being opened it would be clutter in the workspace, which is
   * the trade this design exists to avoid.
   */
  test('gets out of the way once a file is open', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /^guides$/i })).toBeVisible();

    await page.setInputFiles('input[type="file"]', {
      name: 'sample.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"a":1}'),
    });

    await expect(page.getByRole('tab', { name: /sample\.json/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^guides$/i })).toBeHidden();
  });
});
