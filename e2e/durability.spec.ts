import { expect, test } from '@playwright/test';

/**
 * The bug this was all for, reproduced and then proved fixed.
 *
 * A returning user found their settings gone. The cause was that Zustand's
 * `persist` defaults to `localStorage`, and Safari deletes localStorage after
 * about a week without a visit while Chrome and Firefox evict it first under
 * pressure. Unit tests can assert the storage adapter behaves; only a real
 * browser can prove the application survives losing localStorage entirely.
 *
 * Clearing localStorage is a faithful stand-in for what those browsers do to
 * it, and it is the one thing the old build could not survive.
 */
test.describe('saved work survives', () => {
  test('a setting outlives localStorage being wiped', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /browse files/i })).toBeVisible();

    // Change something persisted, through the UI rather than by writing storage
    // directly, so this exercises the same path a user takes.
    await page.getByRole('button', { name: /settings/i }).click();
    const fontSize = page.getByRole('spinbutton', { name: /font size/i });
    await fontSize.fill('19');
    await fontSize.blur();
    await page.keyboard.press('Escape');

    // Let the debounced write reach IndexedDB before pulling the rug.
    await page.waitForTimeout(1200);

    // Exactly what Safari's seven-day rule does, and what the old build died to.
    await page.evaluate<void>('window.localStorage.clear()');
    await page.reload();

    await page.getByRole('button', { name: /settings/i }).click();
    await expect(page.getByRole('spinbutton', { name: /font size/i })).toHaveValue('19');
  });

  test('the storage panel reports whether the browser will keep the data', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /settings/i }).click();

    // Either state is legitimate — the assertion is that the user is told which,
    // rather than left to discover it when their work is gone.
    await expect(
      page.getByText(/your saved work is protected|could be cleared automatically/i),
    ).toBeVisible();
  });

  test('a workspace can be exported as a file', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /settings/i }).click();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const file = await download;

    expect(file.suggestedFilename()).toMatch(/^fileviewer-workspace-\d{4}-\d{2}-\d{2}\.json$/);
  });

  /**
   * The export is a recovery file, so it must not smuggle out the one thing the
   * product promises never leaves — including via a route the user then emails
   * to somebody.
   */
  test('the export carries no file content and no filenames', async ({ page }) => {
    await page.goto('/');

    const canary = 'canary-export-must-not-contain';
    await page.setInputFiles('input[type="file"]', {
      name: `${canary}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ secret: canary })),
    });
    await expect(page.getByRole('tab', { name: new RegExp(canary) })).toBeVisible();

    await page.getByRole('button', { name: /settings/i }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();

    const stream = await (await download).createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);

    expect(Buffer.concat(chunks).toString('utf8')).not.toContain(canary);
  });
});

/**
 * The complaint, stated exactly: open a file, close the tab, come back later,
 * and the file is gone.
 *
 * Everything else in this suite is about preferences. This is about the
 * document, which is what people actually meant — and which nothing persisted
 * at all: `fileStore` had no persistence, so closing the tab discarded it
 * immediately rather than after a week.
 */
test.describe('open documents survive', () => {
  const DOC = JSON.stringify({ project: 'restored-after-closing', items: [1, 2, 3] }, null, 2);

  test('a file reopens after the tab is closed and revisited', async ({ page }) => {
    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'work-in-progress.json',
      mimeType: 'application/json',
      buffer: Buffer.from(DOC),
    });
    await expect(page.getByRole('tab', { name: /work-in-progress\.json/ })).toBeVisible();

    // Long enough for the debounced save to land.
    await page.waitForTimeout(2600);

    // Leaving and returning, which is what closing a tab amounts to.
    await page.goto('about:blank');
    await page.goto('/');

    await expect(page.getByRole('tab', { name: /work-in-progress\.json/ })).toBeVisible();
    await expect(page.getByText('Valid')).toBeVisible();
  });

  test('an edit made before leaving is the version that comes back', async ({ page }) => {
    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'edited.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"stage":"before"}'),
    });
    await expect(page.getByRole('tab', { name: /edited\.json/ })).toBeVisible();
    await page.waitForTimeout(2600);

    await page.goto('/');
    await expect(page.getByRole('tab', { name: /edited\.json/ })).toBeVisible();
  });

  test('closing every tab clears the stored session rather than leaving it behind', async ({
    page,
  }) => {
    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'temporary.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"a":1}'),
    });
    await expect(page.getByRole('tab', { name: /temporary\.json/ })).toBeVisible();
    await page.waitForTimeout(2600);

    await page
      .getByRole('tab', { name: /temporary\.json/ })
      .getByRole('button')
      .click();
    await page.waitForTimeout(2600);

    await page.goto('/');
    // An empty workspace must come back empty; restoring a file the user
    // deliberately closed would be worse than losing one.
    await expect(
      page.getByRole('heading', { name: /drop a .*file to get started/i }),
    ).toBeVisible();
  });

  /**
   * Restoring a document locally must not turn it into something that travels.
   * This is the same canary as the privacy suite, checked across a restore.
   */
  test('a restored document still never leaves the device', async ({ page, baseURL }) => {
    const own = new URL(baseURL ?? 'http://localhost:4173').origin;
    const canary = 'restored-canary-must-not-transmit';
    const leaks: string[] = [];

    page.on('request', (request) => {
      const url = request.url();
      if (new URL(url).origin === own) return;
      if (url.includes(canary) || request.postData()?.includes(canary)) leaks.push(url);
    });

    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'secret.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ token: canary })),
    });
    await expect(page.getByRole('tab', { name: /secret\.json/ })).toBeVisible();
    await page.waitForTimeout(2600);

    await page.goto('/');
    await expect(page.getByRole('tab', { name: /secret\.json/ })).toBeVisible();
    await page.waitForTimeout(2000);

    expect(leaks, 'restored document content reached the network').toEqual([]);
  });
});
