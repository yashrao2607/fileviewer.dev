import { expect, type Page, test } from '@playwright/test';

const JSON_DOC = JSON.stringify(
  {
    service: 'checkout',
    port: 8080,
    users: [
      { name: 'Ada', age: 36, status: 'active' },
      { name: 'Grace', age: 45, status: 'active' },
      { name: 'Alan', age: 17, status: 'inactive' },
    ],
  },
  null,
  2,
);

/** The same document with one value changed, for the diff view. */
const JSON_DOC_V2 = JSON_DOC.replace('8080', '9090');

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

test.describe('graph view', () => {
  test('renders the document as a graph with controls and a legend', async ({ page }) => {
    await openFile(page, 'graph.json', JSON_DOC);
    await switchTo(page, 'Graph');

    await expect(page.getByRole('img', { name: /Graph of \d+ nodes/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(page.getByLabel('Filter graph nodes')).toBeVisible();
    await expect(page.getByText('Object', { exact: true })).toBeVisible();
  });

  test('zooms in and out from the controls', async ({ page }) => {
    await openFile(page, 'graph.json', JSON_DOC);
    await switchTo(page, 'Graph');

    const zoomLabel = page.locator('span.tabular-nums').filter({ hasText: '%' }).first();
    const before = await zoomLabel.textContent();

    await page.getByRole('button', { name: 'Zoom in' }).click();
    // Assert the change rather than reading a value that may not have committed.
    await expect(zoomLabel).not.toHaveText(before ?? '');
  });

  test('switches layout mode', async ({ page }) => {
    await openFile(page, 'graph.json', JSON_DOC);
    await switchTo(page, 'Graph');

    await page.getByLabel('Layout').selectOption('tree');
    await expect(page.getByLabel('Layout')).toHaveValue('tree');
    await expect(page.getByRole('img', { name: /Graph of \d+ nodes/ })).toBeVisible();
  });

  test('filters the graph down to matching nodes', async ({ page }) => {
    await openFile(page, 'graph.json', JSON_DOC);
    await switchTo(page, 'Graph');

    const canvas = page.getByRole('img', { name: /Graph of \d+ nodes/ });
    const before = await canvas.getAttribute('aria-label');

    await page.getByLabel('Filter graph nodes').fill('Ada');
    await expect(canvas).not.toHaveAttribute('aria-label', before ?? '');
  });
});

test.describe('diff view', () => {
  test('explains that a second file is needed', async ({ page }) => {
    await openFile(page, 'only.json', JSON_DOC);
    await switchTo(page, 'Diff');

    await expect(page.getByText(/open a second file to compare/i)).toBeVisible();
  });

  test('compares two open files and summarises the changes', async ({ page }) => {
    await openFile(page, 'before.json', JSON_DOC);
    await openFile(page, 'after.json', JSON_DOC_V2);
    await switchTo(page, 'Diff');

    await page.getByLabel('Compare against').selectOption({ label: 'before.json' });
    await expect(page.getByTestId('monaco-diff')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Next change' })).toBeEnabled();
  });

  test('shows word-level changes in the unified view', async ({ page }) => {
    await openFile(page, 'before.json', JSON_DOC);
    await openFile(page, 'after.json', JSON_DOC_V2);
    await switchTo(page, 'Diff');

    await page.getByLabel('Compare against').selectOption({ label: 'before.json' });
    await page.getByRole('radio', { name: 'Unified' }).click();

    await expect(page.getByText('9090', { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/unchanged lines/).first()).toBeVisible();
  });

  test('reports that reformatting changed no data in the structural view', async ({ page }) => {
    await openFile(page, 'spaced.json', JSON_DOC);
    await openFile(page, 'compact.json', JSON.stringify(JSON.parse(JSON_DOC)));
    await switchTo(page, 'Diff');

    await page.getByLabel('Compare against').selectOption({ label: 'spaced.json' });
    await page.getByRole('radio', { name: 'Structural' }).click();

    await expect(page.getByText(/hold the same data/i)).toBeVisible();
  });
});

test.describe('schema view', () => {
  test('generates a schema from the document and validates against it', async ({ page }) => {
    await openFile(page, 'config.json', JSON_DOC);
    await switchTo(page, 'Schema');

    await page.getByRole('button', { name: 'Auto-generate' }).click();
    await page.getByRole('button', { name: 'Validate against schema' }).click();

    await expect(page.getByText(/matches the schema/i)).toBeVisible({ timeout: 20_000 });
  });

  test('lists errors when the document does not match an uploaded schema', async ({ page }) => {
    await openFile(page, 'config.json', '{\n  "port": "not a number"\n}');
    await switchTo(page, 'Schema');

    // Upload rather than type: it exercises the real input path, and driving
    // Monaco from a test is flakier than it is informative.
    await page.locator('input[accept=".json,.schema.json"]').setInputFiles({
      name: 'port.schema.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          type: 'object',
          properties: { port: { type: 'number' } },
          required: ['port'],
        }),
      ),
    });

    await page.getByRole('button', { name: 'Validate against schema' }).click();

    await expect(page.getByText(/1 error/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('type', { exact: false }).first()).toBeVisible();
  });
});

test.describe('query view', () => {
  test('runs a JSONPath query and reports the match count', async ({ page }) => {
    await openFile(page, 'data.json', JSON_DOC);
    await switchTo(page, 'Query');

    await page.getByLabel('Source', { exact: true }).fill('$.users[*]');
    await page.getByRole('button', { name: 'Run' }).click();

    await expect(page.getByText(/Results\s*3\s*of\s*3/)).toBeVisible();
  });

  test('narrows results with a visual filter', async ({ page }) => {
    await openFile(page, 'data.json', JSON_DOC);
    await switchTo(page, 'Query');

    await page.getByLabel('Source', { exact: true }).fill('$.users[*]');
    await page.getByRole('button', { name: 'Add filter' }).click();
    await page.getByLabel('Filter field').fill('status');
    await page.getByLabel('Filter value').fill('active');
    await page.getByRole('button', { name: 'Run' }).click();

    await expect(page.getByText(/Results\s*2\s*of\s*3/)).toBeVisible();
  });

  test('evaluates expressions live in the explorer', async ({ page }) => {
    await openFile(page, 'data.json', JSON_DOC);
    await switchTo(page, 'Query');

    await page.getByRole('tab', { name: 'explorer' }).click();
    await page.getByLabel('JSONPath expression').fill('$.users[?(@.age > 18)]');

    await expect(page.getByText(/2 matches/)).toBeVisible();
  });

  test('reports an invalid expression instead of failing silently', async ({ page }) => {
    await openFile(page, 'data.json', JSON_DOC);
    await switchTo(page, 'Query');

    await page.getByRole('tab', { name: 'explorer' }).click();
    await page.getByLabel('JSONPath expression').fill('$.users[?(');

    await expect(page.locator('p.text-error')).toBeVisible();
  });
});

test.describe('format conversion', () => {
  test('converts JSON to YAML and offers to open the result', async ({ page }) => {
    await openFile(page, 'convert.json', JSON_DOC);

    await page.keyboard.press('Control+Shift+K');
    await expect(page.getByRole('dialog', { name: /convert format/i })).toBeVisible();

    await page.getByLabel('Target format').selectOption('yaml');
    await page.getByRole('button', { name: 'Convert', exact: true }).click();

    await expect(page.getByText(/Lossless|Lossy/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: /open in new tab/i })).toBeEnabled();
  });

  test('warns that a lossy conversion loses structure', async ({ page }) => {
    await openFile(page, 'convert.json', JSON_DOC);

    await page.keyboard.press('Control+Shift+K');
    await page.getByLabel('Target format').selectOption('csv');
    await page.getByRole('button', { name: 'Convert', exact: true }).click();

    // A document whose root is an object cannot become a table of rows.
    await expect(page.getByText(/list of records|conversion warning/i).first()).toBeVisible({
      timeout: 20_000,
    });
  });
});
