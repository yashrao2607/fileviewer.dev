import { expect, test } from '@playwright/test';

const SAMPLE_JSON = JSON.stringify({ name: 'e2e', values: [1, 2, 3] }, null, 2);

test.describe('fileviewer.dev shell', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows the empty state with the supported formats', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /drop a .*file to get started/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /browse files/i })).toBeVisible();
    await expect(page.getByText(/never leave your device/i)).toBeVisible();
  });

  test('opens a sample and renders it in the editor', async ({ page }) => {
    await page.getByRole('button', { name: /package\.json/ }).click();

    await expect(page.getByRole('tab', { name: /package\.json/ })).toBeVisible();
    // The status bar proves the file parsed, not just that a tab appeared.
    await expect(page.getByText('Valid')).toBeVisible();
    await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  });

  test('loads a dropped file through the file input', async ({ page }) => {
    await page.setInputFiles('input[type="file"]', {
      name: 'dropped.json',
      mimeType: 'application/json',
      buffer: Buffer.from(SAMPLE_JSON),
    });

    await expect(page.getByRole('tab', { name: /dropped\.json/ })).toBeVisible();
    // Scope to the status bar: the filename appears in the sidebar and tab too.
    await expect(page.getByRole('contentinfo').getByText('JSON', { exact: true })).toBeVisible();
  });

  test('reports invalid JSON in the status bar', async ({ page }) => {
    await page.setInputFiles('input[type="file"]', {
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ "unclosed": '),
    });

    await expect(page.getByText(/1 error/)).toBeVisible();
  });

  test('closes a tab and returns to the empty state', async ({ page }) => {
    await page.getByRole('button', { name: /package\.json/ }).click();
    await expect(page.getByRole('tab', { name: /package\.json/ })).toBeVisible();

    await page.getByRole('button', { name: /close package\.json/i }).click();
    await expect(page.getByRole('heading', { name: /drop a .*file/i })).toBeVisible();
  });
});

test.describe('command palette', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens with the keyboard shortcut and filters as you type', async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+k');

    const input = page.getByRole('combobox', { name: /search files and actions/i });
    await expect(input).toBeFocused();

    await input.fill('theme');
    await expect(page.getByRole('option', { name: /toggle dark mode/i })).toBeVisible();
  });

  test('runs an action with Enter', async ({ page }) => {
    const html = page.locator('html');
    const before = await html.getAttribute('class');

    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('combobox').fill('toggle dark mode');
    await expect(page.getByRole('option', { name: /toggle dark mode/i }).first()).toBeVisible();
    await page.keyboard.press('Enter');

    await expect(html).not.toHaveClass(before ?? '');
  });

  test('closes with Escape', async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('combobox')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox')).toBeHidden();
  });

  test('reports when nothing matches', async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('combobox').fill('zzzzqqqqxxxx');
    await expect(page.getByText(/no results for/i)).toBeVisible();
  });

  test('navigates results with the arrow keys', async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+k');

    // Wait for the list to settle before asserting on positions — the palette
    // animates in and the option set is built after the dialog mounts.
    const options = page.getByRole('option');
    await expect(options.first()).toBeVisible();
    expect(await options.count()).toBeGreaterThan(1);
    await expect(options.first()).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('ArrowDown');
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(options.first()).toHaveAttribute('aria-selected', 'false');
  });
});

test.describe('theming and persistence', () => {
  test('remembers the theme across a reload', async ({ page }) => {
    await page.goto('/');

    const html = page.locator('html');
    const initial = await html.getAttribute('class');

    await page.keyboard.press('ControlOrMeta+Shift+l');
    // The class is applied in an effect, so wait for the change before reading
    // it — sampling immediately after the keypress races with React.
    await expect(html).not.toHaveClass(initial ?? '');
    const chosen = await html.getAttribute('class');

    await page.reload();
    // theme-bootstrap.js applies the stored theme before first paint.
    await expect(html).toHaveClass(chosen ?? '');
  });

  test('remembers sidebar state across a reload', async ({ page }) => {
    await page.goto('/');

    const toggle = page.getByRole('button', { name: /hide sidebar/i });
    await toggle.click();
    await expect(page.getByRole('button', { name: /show sidebar/i })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: /show sidebar/i })).toBeVisible();
  });
});

test.describe('security', () => {
  test('never executes script content from a Markdown file', async ({ page }) => {
    let dialogOpened = false;
    page.on('dialog', async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });

    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'xss.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Title\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>'),
    });

    await expect(page.getByRole('tab', { name: /xss\.md/ })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(dialogOpened).toBe(false);
  });

  test('refuses a file with an executable extension', async ({ page }) => {
    await page.goto('/');
    await page.setInputFiles('input[type="file"]', {
      name: 'payload.html',
      mimeType: 'text/html',
      buffer: Buffer.from('<html><body>hi</body></html>'),
    });

    await expect(page.getByText(/not a supported data file/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /drop a .*file/i })).toBeVisible();
  });
});

test.describe('page contract', () => {
  test('ships a restrictive CSP with no third-party script origin', async ({ page }) => {
    await page.goto('/');

    const csp = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content');

    expect(csp).toBeTruthy();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-src 'none'");
    // 'unsafe-inline' in script-src would defeat the whole policy.
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    // Directives a <meta> cannot carry belong in vercel.json, not here.
    expect(csp).not.toContain('frame-ancestors');
    expect(csp).not.toContain('report-uri');
  });

  test('loads with no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/');
    await page.getByRole('button', { name: /package\.json/ }).click();
    await expect(page.locator('.monaco-editor')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('exposes a working skip link', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const skipLink = page.getByRole('link', { name: /skip to content/i });
    await expect(skipLink).toBeFocused();
  });
});
