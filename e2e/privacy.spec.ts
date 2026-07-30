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
   * This one does need the service worker, which only registers when the build
   * sets `VITE_ENV=production` — the Playwright web server does. If this fails
   * while the test above passes, the precache is the thing that broke.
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
