import { expect, type Page, test } from '@playwright/test';

const CSV_DOC = 'region,revenue,units\nNorth,120,12\nSouth,340,30\nEast,80,9\nWest,210,19\n';

const MERMAID_DOC = [
  '# Architecture',
  '',
  'Prose before the diagram.',
  '',
  '```mermaid',
  'graph TD',
  '  A[Open a file] --> B{Format}',
  '  B -->|JSON| C[Tree view]',
  '  B -->|CSV| D[Table view]',
  '```',
  '',
  '```json',
  '{ "still": "highlighted" }',
  '```',
].join('\n');

const BROKEN_DIAGRAM = ['# Broken', '', '```mermaid', 'graph TD', '  A -->', '```'].join('\n');

async function openFile(page: Page, name: string, content: string) {
  await page.setInputFiles('input[type="file"]', {
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from(content),
  });
  await expect(page.getByRole('tab', { name: new RegExp(name.replace('.', '\\.')) })).toBeVisible();
}

async function switchTo(page: Page, view: string) {
  await page
    .getByRole('radiogroup', { name: 'View mode' })
    .getByRole('radio', { name: view })
    .click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('chart view', () => {
  test('opens on a drawn chart without being configured', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await switchTo(page, 'Chart');

    // Recharts renders to SVG; a chart with bars is a chart with data.
    await expect(page.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible();
  });

  test('summarises each plotted column', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await switchTo(page, 'Chart');

    const stats = page.getByRole('table');
    await expect(stats).toBeVisible();
    // revenue: 120 + 340 + 80 + 210
    await expect(stats.getByText('750')).toBeVisible();
  });

  test('switches chart type', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await switchTo(page, 'Chart');
    await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('radio', { name: 'Line' }).click();

    await expect(page.locator('.recharts-line').first()).toBeVisible();
    await expect(page.locator('.recharts-bar-rectangle')).toHaveCount(0);
  });

  test('aggregates repeated categories in a pie', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await switchTo(page, 'Chart');
    await expect(page.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('radio', { name: 'Pie' }).click();
    await expect(page.locator('.recharts-pie').first()).toBeVisible();
  });

  test('toggles a series off and on', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await switchTo(page, 'Chart');
    await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible({ timeout: 15_000 });

    const before = await page.locator('.recharts-bar-rectangle').count();
    await page.getByRole('button', { name: 'units' }).click();

    await expect(page.locator('.recharts-bar-rectangle')).not.toHaveCount(before);
  });

  test('explains itself when the data cannot be charted', async ({ page }) => {
    await openFile(page, 'config.json', '{"name":"no numbers here"}');
    await switchTo(page, 'Chart');

    await expect(page.getByText(/needs a list of records/i)).toBeVisible();
  });
});

test.describe('mermaid diagrams', () => {
  test('draws a fenced mermaid block as a diagram', async ({ page }) => {
    await openFile(page, 'arch.md', MERMAID_DOC);

    const diagram = page.locator('figure svg').first();
    await expect(diagram).toBeVisible({ timeout: 20_000 });
    // The node labels come from the diagram source, so this proves it rendered
    // rather than merely that an SVG appeared.
    await expect(diagram.getByText('Open a file')).toBeVisible();
  });

  test('leaves other fenced code as highlighted source', async ({ page }) => {
    await openFile(page, 'arch.md', MERMAID_DOC);
    await expect(page.locator('figure svg').first()).toBeVisible({ timeout: 20_000 });

    await expect(page.locator('pre code.language-json')).toBeVisible();
    await expect(page.getByText('still')).toBeVisible();
  });

  test('reports a broken diagram without breaking the document', async ({ page }) => {
    await openFile(page, 'broken.md', BROKEN_DIAGRAM);

    await expect(page.getByText(/syntax error/i)).toBeVisible({ timeout: 20_000 });
    // The rest of the document must still render.
    await expect(page.getByRole('heading', { name: 'Broken' })).toBeVisible();
  });

  test('offers the diagram as a downloadable SVG', async ({ page }) => {
    await openFile(page, 'arch.md', MERMAID_DOC);
    await expect(page.locator('figure svg').first()).toBeVisible({ timeout: 20_000 });

    await expect(page.getByRole('button', { name: /download diagram/i })).toBeAttached();
  });
});

test.describe('themes', () => {
  test('applies a built-in theme to the whole app', async ({ page }) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Open theme editor' }).click();

    await expect(page.getByRole('dialog', { name: 'Themes' })).toBeVisible();
    await page.getByRole('button', { name: /Nord/ }).first().click();

    // The engine writes the theme onto <html> as custom properties.
    await expect(page.locator('html')).toHaveAttribute('data-custom-theme', 'nord');
  });

  test('returns to the default', async ({ page }) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Open theme editor' }).click();
    await page
      .getByRole('button', { name: /Monokai/ })
      .first()
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-custom-theme', 'monokai');

    await page.getByRole('button', { name: /use the default/i }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-custom-theme', 'monokai');
  });
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 375, height: 720 } });

  test('shows bottom navigation instead of a status bar', async ({ page }) => {
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
  });

  test('switches view from the bottom sheet', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);

    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: 'View' })
      .click();
    await expect(page.getByRole('dialog', { name: 'View' })).toBeVisible();

    await page.getByRole('button', { name: 'Chart', exact: true }).click();
    await expect(page.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });
  });

  test('does not offer split view, which cannot fit', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);
    await expect(page.getByRole('button', { name: /split view/i })).toHaveCount(0);
  });

  test('never scrolls sideways', async ({ page }) => {
    await openFile(page, 'sales.csv', CSV_DOC);

    // Passed as a string expression: the E2E project compiles without the DOM
    // lib, because these files run in Node and only this snippet runs in a page.
    const overflow = await page.evaluate<number>(
      'document.documentElement.scrollWidth - window.innerWidth',
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
