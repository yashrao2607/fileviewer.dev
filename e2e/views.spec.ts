import { expect, type Page, test } from '@playwright/test';

const JSON_DOC = JSON.stringify(
  {
    store: {
      name: 'Corner Shop',
      books: [
        { title: 'Dune', price: 9.99 },
        { title: 'Neuromancer', price: 12.5 },
      ],
    },
  },
  null,
  2,
);

const CSV_DOC = 'name,city,age\nAda,London,36\nGrace,Leeds,45\nAlan,Manchester,41\n';

const MD_DOC = [
  '# Guide',
  '',
  'Some prose about the **API**.',
  '',
  '## Install',
  '',
  '```bash',
  'pnpm install',
  '```',
  '',
  '## Usage',
  '',
  '| key | value |',
  '| --- | ----- |',
  '| a   | 1     |',
  '',
  '- [x] done',
  '- [ ] todo',
].join('\n');

async function openFile(page: Page, name: string, content: string) {
  await page.setInputFiles('input[type="file"]', {
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from(content),
  });
  await expect(page.getByRole('tab', { name: new RegExp(name.replace('.', '\\.')) })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('view switcher', () => {
  test('offers the views each format supports', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);

    const group = page.getByRole('radiogroup', { name: 'View mode' });
    await expect(group.getByRole('radio', { name: 'Code' })).toBeVisible();
    await expect(group.getByRole('radio', { name: 'Tree' })).toBeVisible();
    await expect(group.getByRole('radio', { name: 'Table' })).toBeVisible();
    await expect(group.getByRole('radio', { name: 'Preview' })).toBeHidden();
  });

  // A CSV *is* a spreadsheet; opening it as text would be the wrong default.
  test('opens a CSV as a table', async ({ page }) => {
    await openFile(page, 'a.csv', CSV_DOC);

    await expect(page.getByRole('radio', { name: 'Table' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('columnheader', { name: /name/ })).toBeVisible();
  });

  test('opens Markdown as a preview', async ({ page }) => {
    await openFile(page, 'a.md', MD_DOC);

    await expect(page.getByRole('radio', { name: 'Preview' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('heading', { name: 'Guide' })).toBeVisible();
  });

  test('switches with the keyboard shortcut', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);

    await page.keyboard.press('ControlOrMeta+2');
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();

    await page.keyboard.press('ControlOrMeta+1');
    await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
  });

  test('keeps each tab on its own view', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();

    await openFile(page, 'b.csv', CSV_DOC);
    await expect(page.getByRole('radio', { name: 'Table' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await page.getByRole('tab', { name: /a\.json/ }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
  });
});

test.describe('tree view', () => {
  test.beforeEach(async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.getByRole('radio', { name: 'Tree' }).click();
    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
  });

  test('shows typed nodes with child counts', async ({ page }) => {
    await expect(page.getByRole('treeitem', { name: /store/ }).first()).toBeVisible();
    await expect(page.getByRole('treeitem').filter({ hasText: 'Corner Shop' })).toBeVisible();
  });

  test('expands and collapses a branch', async ({ page }) => {
    // The first two levels open on load, so `books` starts expanded.
    await expect(page.getByRole('treeitem').filter({ hasText: 'books' })).toBeVisible();

    await expect(page.getByRole('treeitem').filter({ hasText: '0' }).first()).toBeVisible();

    await page.getByRole('button', { name: /Collapse books/ }).click();
    await expect(page.getByRole('treeitem').filter({ hasText: 'title' })).toBeHidden();

    await page.getByRole('button', { name: /Expand books/ }).click();
    await page.getByRole('button', { name: 'Expand all' }).click();
    await expect(page.getByRole('treeitem').filter({ hasText: 'Dune' }).first()).toBeVisible();
  });

  test('expands and collapses everything from the toolbar', async ({ page }) => {
    await page.getByRole('button', { name: 'Collapse all' }).click();
    await expect(page.getByRole('treeitem')).toHaveCount(1);

    await page.getByRole('button', { name: 'Expand all' }).click();
    await expect(page.getByRole('treeitem').filter({ hasText: 'Dune' })).toBeVisible();
  });

  test('navigates with the arrow keys', async ({ page }) => {
    const tree = page.getByRole('tree', { name: /structure/ });
    await tree.click();
    await page.keyboard.press('ArrowDown');

    await expect(tree).toHaveAttribute('aria-activedescendant', /treeitem-/);
  });

  test('copies a path in the requested notation', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Expand all' }).click();

    const row = page.getByRole('treeitem').filter({ hasText: 'Dune' }).first();
    await row.hover();
    await row.getByRole('button', { name: /Copy path/ }).click();

    await page.getByRole('menuitem', { name: /JSONPath/ }).click();
    await expect(page.getByText(/Copied jsonpath/i)).toBeVisible();
  });
});

test.describe('table view', () => {
  test.beforeEach(async ({ page }) => {
    await openFile(page, 'a.csv', CSV_DOC);
    await expect(page.getByRole('columnheader', { name: /name/ })).toBeVisible();
  });

  test('detects column types', async ({ page }) => {
    // The header shows the inferred type beside the column name.
    await expect(page.getByRole('columnheader', { name: /age/ }).getByText('number')).toBeVisible();
    await expect(
      page.getByRole('columnheader', { name: /city/ }).getByText('string'),
    ).toBeVisible();
  });

  test('sorts on a column', async ({ page }) => {
    await page.getByRole('button', { name: 'Sort by name' }).click();

    const firstCell = page.getByRole('button', { name: /^Copy name:/ }).first();
    await expect(firstCell).toContainText('Ada');
  });

  test('filters rows with the global filter', async ({ page }) => {
    await page.getByLabel('Filter all columns').fill('Grace');
    await expect(page.getByText(/1 of 3 rows/)).toBeVisible();
  });

  test('filters a single column', async ({ page }) => {
    await page.getByLabel('Filter city').fill('Leeds');
    await expect(page.getByText(/1 of 3 rows/)).toBeVisible();
  });

  test('selects rows and reports the count', async ({ page }) => {
    await page.getByRole('checkbox', { name: 'Select row 1' }).check();
    await page.getByRole('checkbox', { name: 'Select row 2' }).check();

    await expect(page.getByText(/2 selected/)).toBeVisible();
  });

  test('copies a cell value', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    await page.getByRole('button', { name: /^Copy name: Ada/ }).click();
    await expect(page.getByText('Copied cell value.')).toBeVisible();
  });

  test('copies the rows as CSV', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    await page.getByRole('button', { name: /Copy all rows as CSV/ }).click();
    await expect(page.getByText(/Copied 3 rows as CSV/)).toBeVisible();
  });

  test('explains itself when the data is not tabular', async ({ page }) => {
    await openFile(page, 'nested.json', JSON_DOC);
    await page.getByRole('radio', { name: 'Table' }).click();

    await expect(page.getByText(/No table data/)).toBeVisible();
  });
});

test.describe('markdown preview', () => {
  test.beforeEach(async ({ page }) => {
    await openFile(page, 'a.md', MD_DOC);
    await expect(page.getByRole('heading', { name: 'Guide' })).toBeVisible();
  });

  test('renders GFM tables and task lists', async ({ page }) => {
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('checkbox').first()).toBeVisible();
  });

  test('highlights fenced code', async ({ page }) => {
    await expect(page.locator('pre code')).toBeVisible();
  });

  test('lists the headings in a table of contents', async ({ page }) => {
    const toc = page.getByRole('navigation', { name: 'Table of contents' });
    await expect(toc).toBeVisible();
    await expect(toc.getByRole('button', { name: 'Install' })).toBeVisible();
    await expect(toc.getByRole('button', { name: 'Usage' })).toBeVisible();
  });

  test('hides and shows the table of contents', async ({ page }) => {
    await page.getByRole('button', { name: 'Hide table of contents' }).click();
    await expect(page.getByRole('navigation', { name: 'Table of contents' })).toBeHidden();

    await page.getByRole('button', { name: 'Toggle table of contents' }).click();
    await expect(page.getByRole('navigation', { name: 'Table of contents' })).toBeVisible();
  });

  test('gives headings linkable ids', async ({ page }) => {
    await expect(page.locator('#install')).toBeVisible();
    await expect(page.locator('#usage')).toBeVisible();
  });

  // rehype-sanitize is the boundary; raw HTML must arrive inert.
  test('never executes script content', async ({ page }) => {
    let dialogOpened = false;
    page.on('dialog', async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });

    await openFile(
      page,
      'xss.md',
      '# Title\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>',
    );
    await expect(page.getByRole('heading', { name: 'Title' })).toBeVisible();

    await page.waitForTimeout(800);
    expect(dialogOpened).toBe(false);
    await expect(page.locator('.markdown-preview script')).toHaveCount(0);
  });
});

test.describe('split view', () => {
  test('shows two views at once', async ({ page }) => {
    await openFile(page, 'a.md', MD_DOC);
    await page.getByRole('button', { name: 'Toggle split view' }).click();

    await expect(page.getByRole('heading', { name: 'Guide' })).toBeVisible();
    await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('separator', { name: 'Resize split view' })).toBeVisible();
  });

  test('resizes from the keyboard', async ({ page }) => {
    await openFile(page, 'a.md', MD_DOC);
    await page.keyboard.press('ControlOrMeta+\\');

    const divider = page.getByRole('separator', { name: 'Resize split view' });
    await expect(divider).toBeVisible();
    await expect(divider).toHaveAttribute('aria-valuenow', '50');

    await divider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(divider).toHaveAttribute('aria-valuenow', '52');
  });

  test('closes on the second toggle', async ({ page }) => {
    await openFile(page, 'a.md', MD_DOC);
    await page.keyboard.press('ControlOrMeta+\\');
    await expect(page.getByRole('separator', { name: 'Resize split view' })).toBeVisible();

    await page.keyboard.press('ControlOrMeta+\\');
    await expect(page.getByRole('separator', { name: 'Resize split view' })).toBeHidden();
  });
});

test.describe('cross-view search', () => {
  test('finds matches in more than one view', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.keyboard.press('ControlOrMeta+Shift+f');

    const input = page.getByRole('searchbox');
    await expect(input).toBeFocused();
    await input.fill('Dune');

    const panel = page.getByRole('region', { name: 'Search results' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('option').first()).toBeVisible();
    await expect(panel.getByRole('button', { name: /Code \d/ })).toBeVisible();
    await expect(panel.getByRole('button', { name: /Tree \d/ })).toBeVisible();
  });

  test('jumps to the view a result lives in', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.keyboard.press('ControlOrMeta+Shift+f');
    await page.getByRole('searchbox').fill('Neuromancer');

    const panel = page.getByRole('region', { name: 'Search results' });
    await panel.getByRole('button', { name: /Tree \d/ }).click();
    await panel.getByRole('option').first().click();

    await expect(page.getByRole('tree', { name: /structure/ })).toBeVisible();
  });

  test('steps through matches and reports the position', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.keyboard.press('ControlOrMeta+Shift+f');
    await page.getByRole('searchbox').fill('title');

    await expect(page.getByText(/1 of \d+/)).toBeVisible();
    await page.getByRole('button', { name: 'Next match' }).click();
    await expect(page.getByText(/2 of \d+/)).toBeVisible();
  });

  test('reports an invalid regex instead of crashing', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.keyboard.press('ControlOrMeta+Shift+f');

    await page.getByRole('button', { name: 'Use a regular expression' }).click();
    await page.getByRole('searchbox').fill('[unclosed');

    // Scoped to each region rather than matched loosely: the count and the
    // result list both say "No results", and an unscoped match is a strict-mode
    // violation that only passes when one of the two has yet to render.
    await expect(page.getByRole('search').getByText('No results')).toBeVisible();
    await expect(page.getByLabel('Search result list').getByText('No results')).toBeVisible();
  });

  test('closes with Escape', async ({ page }) => {
    await openFile(page, 'a.json', JSON_DOC);
    await page.keyboard.press('ControlOrMeta+Shift+f');
    await expect(page.getByRole('searchbox')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('searchbox')).toBeHidden();
  });
});
