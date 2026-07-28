import { expect, type Page, test } from '@playwright/test';

/** Open a file through the shell's hidden input and show it in the editor. */
async function openFile(page: Page, name: string, content: string) {
  await page.setInputFiles('input[type="file"]', {
    name,
    mimeType: 'text/plain',
    buffer: Buffer.from(content),
  });
  await expect(page.getByRole('tab', { name: new RegExp(name.replace('.', '\\.')) })).toBeVisible();

  // CSV and Markdown open in their structured view. These specs are about the
  // editor, so switch to Code whenever it is not already showing.
  const code = page.getByRole('radio', { name: 'Code' });
  if ((await code.count()) > 0 && (await code.getAttribute('aria-checked')) !== 'true') {
    await code.click();
  }

  await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('inline validation', () => {
  test('marks a syntax error with a squiggle and a gutter glyph', async ({ page }) => {
    await openFile(page, 'broken.json', '{\n  "a": 1,\n  "b":\n}\n');

    // Monaco renders marker squiggles as .squiggly-error spans.
    await expect(page.locator('.monaco-editor .squiggly-error').first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('.fileview-glyph-error').first()).toBeVisible();
  });

  test('flags a duplicate key as a warning, not an error', async ({ page }) => {
    await openFile(page, 'dupes.json', '{\n  "a": 1,\n  "a": 2\n}\n');

    const status = page.getByRole('contentinfo');
    await expect(status.getByText(/warning/)).toBeVisible();
    await expect(status.getByText(/error/)).toBeHidden();
  });

  test('reports a ragged CSV row', async ({ page }) => {
    await openFile(page, 'ragged.csv', 'a,b,c\n1,2,3\n4,5\n');
    await expect(page.getByRole('contentinfo').getByText(/error/)).toBeVisible();
  });

  test('clears diagnostics once the document is valid again', async ({ page }) => {
    await openFile(page, 'fixme.json', '{"a": 1,}');
    const status = page.getByRole('contentinfo');
    await expect(status.getByRole('button', { name: /problems panel/i })).toBeVisible();

    // Auto-repair rewrites the document; the status must follow.
    await page.keyboard.press('ControlOrMeta+Alt+r');
    await expect(status.getByText('Valid')).toBeVisible();
    await expect(status.getByRole('button', { name: /problems panel/i })).toBeHidden();
  });
});

test.describe('problems panel', () => {
  test('opens from the status bar and lists each problem', async ({ page }) => {
    await openFile(page, 'broken.json', '{\n  "a": 1,\n  "b":\n}\n');

    await page
      .getByRole('contentinfo')
      .getByRole('button', { name: /problems panel/i })
      .click();

    const panel = page.getByRole('region', { name: 'Problems' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('option').first()).toBeVisible();
  });

  test('navigates to a problem when its row is clicked', async ({ page }) => {
    await openFile(page, 'broken.json', '{\n  "a": 1,\n  "b":\n}\n');

    await page.keyboard.press('ControlOrMeta+Alt+p');
    const panel = page.getByRole('region', { name: 'Problems' });
    await expect(panel).toBeVisible();

    // Pick the row that points at the syntax error rather than assuming which
    // diagnostic sorts first — an auto-repair note also lands on line 1.
    const rows = panel.getByRole('option');
    const target = rows.last();
    const label = (await target.innerText()).trim();
    const line = Number(label.split(':')[0]);
    expect(line).toBeGreaterThan(0);

    await target.click();
    await expect(page.getByRole('contentinfo').getByText(`Ln ${line},`)).toBeVisible();
  });

  test('closes with its own button', async ({ page }) => {
    await openFile(page, 'broken.json', '{"a":}');

    await page.keyboard.press('ControlOrMeta+Alt+p');
    const panel = page.getByRole('region', { name: 'Problems' });
    await expect(panel).toBeVisible();

    await panel.getByRole('button', { name: /close problems/i }).click();
    await expect(panel).toBeHidden();
  });
});

test.describe('editor controls', () => {
  test('formats a document from the toolbar', async ({ page }) => {
    await openFile(page, 'ugly.json', '{"a":1,"b":[1,2]}');

    await page.getByRole('button', { name: /format document/i }).click();
    await expect(page.getByText('Formatted.')).toBeVisible();
    // The status bar line count reflects the reformatted document.
    await expect(page.getByRole('contentinfo').getByText(/lines/)).toBeVisible();
  });

  test('shows a read-only banner and toggles editing from it', async ({ page }) => {
    await openFile(page, 'a.json', '{"a":1}');

    const banner = page.getByText(/Read-only\./);
    await expect(banner).toBeVisible();

    await page
      .getByRole('button', { name: /enable editing/i })
      .first()
      .click();
    await expect(banner).toBeHidden();
    await expect(page.getByText('Editing enabled.')).toBeVisible();
  });

  test('minifies through the keyboard shortcut', async ({ page }) => {
    await openFile(page, 'pretty.json', '{\n  "a": 1\n}\n');

    await page.keyboard.press('ControlOrMeta+Alt+m');
    await expect(page.getByText(/Minified/)).toBeVisible();
  });

  test('repairs broken JSON and says what changed', async ({ page }) => {
    await openFile(page, 'broken.json', "{'a': 1,}");

    await page.keyboard.press('ControlOrMeta+Alt+r');
    await expect(page.getByText('Repaired.')).toBeVisible();
    await expect(page.getByText(/trailing comma|single-quoted/i)).toBeVisible();
  });

  test('offers auto-repair and minify from the More menu', async ({ page }) => {
    await openFile(page, 'a.json', '{"a": 1,}');

    await page.getByRole('button', { name: /more actions/i }).click();
    await expect(page.getByRole('menuitem', { name: /auto-repair/i })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /minify/i })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /generate json schema/i })).toBeVisible();
  });
});

test.describe('syntax highlighting', () => {
  test('tokenizes JSON keys and values distinctly', async ({ page }) => {
    await openFile(page, 'a.json', '{\n  "key": "value",\n  "n": 42\n}\n');

    // Distinct token colours mean distinct mtk classes in the rendered lines.
    const classes = await page
      .locator('.monaco-editor .view-line span span')
      .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.className))]);

    expect(classes.length).toBeGreaterThan(2);
  });

  test('applies the registered CSV language', async ({ page }) => {
    await openFile(page, 'data.csv', 'name,age\nAda,36\n');

    // A header row tokenized differently from the data proves the custom
    // tokenizer is active rather than plaintext.
    const classes = await page
      .locator('.monaco-editor .view-line span span')
      .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.className))]);

    expect(classes.length).toBeGreaterThan(1);
  });
});

test.describe('per-tab editor state', () => {
  test('keeps each file on its own model', async ({ page }) => {
    await openFile(page, 'first.json', '{"first": 1}');
    await openFile(page, 'second.json', '{"second": 2}');

    await page.getByRole('tab', { name: /first\.json/ }).click();
    await expect(page.locator('.monaco-editor').getByText('first')).toBeVisible();

    await page.getByRole('tab', { name: /second\.json/ }).click();
    await expect(page.locator('.monaco-editor').getByText('second')).toBeVisible();
  });
});
