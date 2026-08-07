import { expect, test } from '@playwright/test';

/**
 * The privacy claim, as a test.
 *
 * Every landing page tells visitors their files never leave the device. That is
 * an architectural property — there is no server to receive them — but nothing
 * stopped a future change from adding a `fetch` that quietly makes it false.
 *
 * These tests watch the network rather than the code, so they fail on the
 * behaviour regardless of how it was introduced: a new dependency phoning home,
 * an analytics call carrying document text, a font pulled from a CDN.
 */

/** Distinctive enough that finding it in a request body cannot be coincidence. */
const SECRET = 'e2e-canary-8f3a91c4-do-not-transmit';

const SENSITIVE_DOC = JSON.stringify(
  { apiKey: SECRET, nested: { note: `contains ${SECRET} inside` } },
  null,
  2,
);

async function openDocument(page: import('@playwright/test').Page): Promise<void> {
  await page.setInputFiles('input[type="file"]', {
    name: 'secrets.json',
    mimeType: 'application/json',
    buffer: Buffer.from(SENSITIVE_DOC),
  });
  await expect(page.getByRole('tab', { name: /secrets\.json/ })).toBeVisible();
}

/**
 * Wait until a service worker is not just active but *controlling* this page.
 *
 * `ready` resolves once a registration is active, which is a weaker condition:
 * until `clients.claim()` has taken effect the page's own navigations still go
 * straight to the network. Reloading in that window fails offline for a reason
 * that has nothing to do with what is cached.
 */
async function waitForServiceWorkerControl(page: import('@playwright/test').Page): Promise<void> {
  const controlled = await page.evaluate<boolean>(
    `navigator.serviceWorker
      ? navigator.serviceWorker.ready
          .then(() =>
            navigator.serviceWorker.controller
              ? true
              : new Promise((resolve) => {
                  navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), {
                    once: true,
                  });
                  setTimeout(() => resolve(Boolean(navigator.serviceWorker.controller)), 10000);
                }),
          )
          .catch(() => false)
      : false`,
  );

  expect(controlled, 'no service worker took control of the page').toBe(true);
}

test.describe('privacy', () => {
  test('sends no request carrying file content', async ({ page }) => {
    const leaks: string[] = [];

    page.on('request', (request) => {
      const url = request.url();
      if (url.includes(SECRET)) leaks.push(`URL: ${url}`);

      // postData() is null for GETs and for bodies Playwright cannot decode;
      // both are fine here — neither can carry the canary undetected.
      const body = request.postData();
      if (body?.includes(SECRET)) leaks.push(`body: ${request.method()} ${url}`);
    });

    await page.goto('/');
    await openDocument(page);

    // Exercise the paths most likely to serialise the document: switching views
    // and converting, both of which hand it to a worker.
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
    await page.getByRole('radio', { name: 'Code' }).click();

    expect(leaks, `file content appeared in ${leaks.length} request(s)`).toEqual([]);
  });

  test('contacts no third-party origin', async ({ page, baseURL }) => {
    const ownOrigin = new URL(baseURL ?? 'http://localhost:4173').origin;
    const foreign = new Set<string>();

    page.on('request', (request) => {
      const url = new URL(request.url());
      // data:, blob: and the app's own origin are all local by definition.
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (url.origin !== ownOrigin) foreign.add(url.origin);
    });

    await page.goto('/');
    await openDocument(page);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();

    // A CDN for fonts or Monaco would show up here. Everything must be bundled:
    // a third-party origin is a third party who learns when the app is used.
    expect([...foreign], 'requests went to origins outside the app').toEqual([]);
  });

  /**
   * The product claim, stripped to its core: processing a file needs no network.
   *
   * Deliberately does not reload, so it does not depend on the service worker.
   * Parsing, validating and rendering happen in already-loaded code, and if any
   * of them ever needed a round trip this fails regardless of what is cached.
   */
  test('parses and renders a file with the network switched off', async ({ page, context }) => {
    await page.goto('/');
    // Monaco is a lazy chunk; let it arrive before cutting the network, or this
    // tests chunk loading rather than the claim.
    await expect(page.getByRole('button', { name: /browse files/i })).toBeVisible();

    await context.setOffline(true);

    await openDocument(page);

    // 'Valid' in the status bar means the document was read, format-detected and
    // parsed — all locally, with nowhere to send anything even if it wanted to.
    //
    // Monaco is deliberately not asserted here: it is a dynamic import that the
    // empty state has no reason to have fetched yet, so requiring it would test
    // chunk caching rather than the claim. The two tests below cover that.
    await expect(page.getByText('Valid')).toBeVisible();
  });

  /**
   * The offline claim proper: a full reload with no network at all.
   *
   * This one does need the service worker, which registers for any built bundle
   * but never under the dev server. If this fails while the test above passes,
   * the precache is the thing that broke.
   */
  test('survives a reload with no network', async ({ page, context }) => {
    await page.goto('/');
    await waitForServiceWorkerControl(page);

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('button', { name: /browse files/i })).toBeVisible();
    await openDocument(page);
    await expect(page.getByText('Valid')).toBeVisible();
  });

  /**
   * A view whose chunk was fetched once stays available offline.
   *
   * Per-view chunks are deliberately not precached — installing the worker must
   * not download Monaco for someone who only opens the tree — so this is the
   * runtime handler's job, and it is the half of the offline story the reload
   * test above does not cover.
   */
  test('keeps a view usable offline once its chunk has been fetched', async ({ page, context }) => {
    await page.goto('/');

    // Control has to come first: a chunk fetched before the worker is
    // controlling the page goes straight to the network and is never cached,
    // which is the first visit, not the returning one this test is about.
    await waitForServiceWorkerControl(page);

    await openDocument(page);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();

    await context.setOffline(true);
    await page.reload();

    await openDocument(page);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
  });
});

/**
 * The advertising boundary, checked in a real browser.
 *
 * `ads.test.ts` asserts what the renderer emits; this asserts what a browser
 * then does with it. The two halves matter separately: markup can be correct
 * and still pull in an origin nobody intended, because an ad script's whole job
 * is to load more script.
 *
 * These run against whatever the build was configured with. With no publisher
 * ID — the default, and the state the site ships in until AdSense approves it —
 * they assert the stricter thing, which is exactly right.
 */
test.describe('advertising boundary', () => {
  /**
   * The invariant the entire monetisation plan rests on. If this ever fails,
   * the product's one differentiator has been traded for ad inventory on the
   * page where it mattered most.
   */
  test('the application itself carries no advertising', async ({ page }) => {
    await page.goto('/');
    await openDocument(page);

    const markup = await page.content();
    expect(markup, 'an ad slot reached the workspace').not.toContain('<ins class="adsbygoogle"');

    const scripts = await page.evaluate<string[]>(
      `[...document.querySelectorAll('script[src]')].map((s) => s.src)`,
    );
    for (const src of scripts) {
      expect(new URL(src).origin, `the app loaded script from ${src}`).toBe(
        new URL(page.url()).origin,
      );
    }
  });

  /**
   * A content page may contact Google and nothing else. An ad tag that pulls in
   * a fourth-party tracker is the failure mode this catches — and the reason the
   * assertion is an allow-list rather than a count.
   */
  test('a content page contacts nobody except the ad network', async ({ page, baseURL }) => {
    const ownOrigin = new URL(baseURL ?? 'http://localhost:4173').origin;
    // Includes adtrafficquality.google, which the ad script loads for invalid
    // traffic detection and which appears in no AdSense snippet.
    const permitted =
      /^https:\/\/([a-z0-9-]+\.)*(googlesyndication|googleadservices|doubleclick|adtrafficquality|google)\.(com|net|google)$/;

    const foreign = new Set<string>();
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (url.origin === ownOrigin) return;
      if (permitted.test(url.origin)) return;
      foreign.add(url.origin);
    });

    await page.goto('/json-viewer');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(2500);

    expect([...foreign], 'a content page reached an origin outside the allow-list').toEqual([]);
  });

  /** The page that explains the advertising must not carry any. */
  test('the privacy page runs no script at all', async ({ page }) => {
    await page.goto('/privacy');

    const markup = await page.content();

    // The element and the loader, not the bare string: the shared stylesheet
    // carries an `.adsbygoogle` rule on every page, which is dead CSS here
    // rather than an advert.
    expect(markup, 'an ad slot reached the privacy page').not.toContain('<ins class="adsbygoogle"');
    expect(markup, 'the ad loader reached the privacy page').not.toContain('adsbygoogle.js');
    expect(markup).toContain("script-src 'none'");
  });
});

/**
 * Sync, and the guarantee that survives it.
 *
 * The whole design rests on one claim staying true for the default case: a user
 * who never opts in is not merely promised privacy, they are structurally
 * incapable of contacting anything. These run against the shipped build, which
 * has no sync configured, and so assert the stronger thing.
 */
test.describe('sync boundary', () => {
  /**
   * The guarantee, now that sync is wired in and the build is configured.
   *
   * This used to assert the sync code was absent from the bundle, which was
   * true only while nothing imported it. That is a weaker property than the one
   * worth keeping, and it stopped being true the moment the feature was
   * connected. What matters is not whether the code is present but whether it
   * acts: a visitor who has never opted in must generate no request, so the
   * network panel on a fresh visit looks exactly as it did before sync existed.
   */
  test('makes no sync request until the user opts in', async ({ page }) => {
    const reached: string[] = [];
    page.on('request', (request) => {
      const host = new URL(request.url()).host;
      if (/supabase/.test(host)) reached.push(request.url());
    });

    await page.goto('/');
    await openDocument(page);

    // Change a synced setting. With sync off this must still go nowhere.
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
    await page.waitForTimeout(3000);

    expect(reached, 'a sync request was made by someone who never enabled it').toEqual([]);
  });

  test('offers sync as an explicit choice that starts switched off', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /settings/i }).click();

    const toggle = page.getByRole('checkbox', { name: /sync across my devices/i });
    await expect(toggle).toBeVisible();
    // Off by default is the whole basis of the privacy claim.
    await expect(toggle).not.toBeChecked();
  });

  /**
   * The same canary the file-content test uses, checked across the paths that
   * would serialise a document. If sync is ever wired in, this is what catches
   * it sending more than the allow-list permits.
   */
  test('nothing carrying document content leaves, with or without sync', async ({ page }) => {
    const bodies: string[] = [];
    page.on('request', (request) => {
      const body = request.postData();
      if (body) bodies.push(body);
    });

    await page.goto('/');
    await openDocument(page);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();

    expect(bodies.join('\n'), 'a request body carried document content').not.toContain(SECRET);
  });

  test('the privacy page states what syncs and what never does', async ({ page }) => {
    await page.goto('/privacy');

    // The claim and its limits have to be on the page, not only in the code.
    await expect(
      page.getByRole('heading', { name: /syncing between your devices/i }),
    ).toBeVisible();
    await expect(page.getByText(/file contents and filenames/i)).toBeVisible();
  });
});
