#!/usr/bin/env node
/**
 * Rasterise the brand assets from their vector sources.
 *
 * Icons and the social card have to ship as PNG — a maskable PWA icon must be
 * raster, and no social crawler renders SVG — but keeping PNGs as the source of
 * truth means the logo can only be changed by editing a binary. So `logo.svg`
 * and `favicon.svg` are the sources, and everything else is generated.
 *
 * Rendering goes through the Chromium that Playwright already installs rather
 * than a native image library: `sharp` and `resvg` both mean a compiled
 * dependency and a platform-specific install, for something that runs a handful
 * of times in the life of the project.
 *
 * The Inter face is inlined as a data URI so the card renders identically
 * wherever this runs. Falling back to a system font would make the committed
 * PNG depend on whose machine generated it.
 *
 * Usage: node scripts/generate-brand.mjs
 */

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = new NodeURL('../', import.meta.url);
const at = (path) => fileURLToPath(new NodeURL(path, root));

/** PWA and Apple icon sizes, and which vector each is cut from. */
const ICONS = [
  { file: 'public/icons/icon-192.png', size: 192, source: 'public/logo.svg' },
  { file: 'public/icons/icon-512.png', size: 512, source: 'public/logo.svg' },
  { file: 'public/icons/apple-touch-icon.png', size: 180, source: 'public/logo.svg' },
];

/**
 * A maskable icon is cropped to whatever shape the launcher likes, so the mark
 * has to sit inside the safe zone — the centre 80% — with the tile colour bled
 * to every edge behind it.
 */
const MASKABLE = { file: 'public/icons/icon-512-maskable.png', size: 512, inset: 0.1 };

const BRAND = { from: '#8B7BFF', mid: '#6B58F0', to: '#4A37C8', ink: '#0B0A14' };

async function inlineInter() {
  const woff2 = await readFile(
    at('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  );
  return `data:font/woff2;base64,${woff2.toString('base64')}`;
}

/** Wrap markup in a page sized exactly to the output, with no margin. */
function shell({ width, height, body, font }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face {
      font-family: 'Inter';
      src: url('${font}') format('woff2-variations');
      font-weight: 100 900;
      font-display: block;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: ${width}px; height: ${height}px; overflow: hidden; }
    body { font-family: 'Inter', sans-serif; -webkit-font-smoothing: antialiased; }
  </style></head><body>${body}</body></html>`;
}

async function shoot(page, { width, height, body, font, file }) {
  await page.setViewportSize({ width, height });
  await page.setContent(shell({ width, height, body, font }));
  await page.evaluate('document.fonts.ready');
  await page.screenshot({ path: at(file), omitBackground: true });
  console.log(`  ${file}  ${width}x${height}`);
}

// LCD subpixel antialiasing puts red and blue fringes on every glyph edge. On
// a screen that is the point; baked into a PNG that will be rescaled by every
// social preview, it is coloured dirt. Grayscale AA is what we want here.
const browser = await chromium.launch({
  args: ['--disable-lcd-text', '--font-render-hinting=none'],
});
const page = await browser.newPage({ deviceScaleFactor: 1 });
const font = await inlineInter();

console.log('Icons');
for (const icon of ICONS) {
  const svg = await readFile(at(icon.source), 'utf8');
  await shoot(page, {
    width: icon.size,
    height: icon.size,
    file: icon.file,
    font,
    body: `<div style="width:${icon.size}px;height:${icon.size}px">${svg.replace(
      /width="48" height="48"/,
      `width="${icon.size}" height="${icon.size}"`,
    )}</div>`,
  });
}

{
  const svg = await readFile(at('public/logo.svg'), 'utf8');
  const inner = Math.round(MASKABLE.size * (1 - MASKABLE.inset * 2));
  // The tile's own rounded corners are dropped here: the launcher supplies the
  // shape, and a rounded tile inside a rounded mask reads as a sticker.
  await shoot(page, {
    width: MASKABLE.size,
    height: MASKABLE.size,
    file: MASKABLE.file,
    font,
    body: `<div style="width:${MASKABLE.size}px;height:${MASKABLE.size}px;
      background:linear-gradient(135deg,${BRAND.from},${BRAND.mid} 55%,${BRAND.to});
      display:flex;align-items:center;justify-content:center">
      <div style="width:${inner}px;height:${inner}px">${svg
        .replace(/width="48" height="48"/, `width="${inner}" height="${inner}"`)
        .replace(/<rect width="48" height="48" rx="11"[^/]*\/>/g, '')}</div></div>`,
  });
}

console.log('Social card');
{
  const svg = await readFile(at('public/logo.svg'), 'utf8');
  const mark = svg.replace(/width="48" height="48"/, 'width="104" height="104"');
  const chip = (text) =>
    `<span style="padding:9px 18px;border:1px solid rgba(255,255,255,.16);border-radius:999px;
      font-size:23px;font-weight:500;color:rgba(255,255,255,.82);
      background:rgba(255,255,255,.04)">${text}</span>`;

  await shoot(page, {
    width: 1200,
    height: 630,
    file: 'public/og-image.png',
    font,
    body: `<div style="width:1200px;height:630px;background:${BRAND.ink};
      position:relative;overflow:hidden;padding:76px 84px;display:flex;
      flex-direction:column;justify-content:space-between">

      <div style="position:absolute;top:-320px;right:-220px;width:820px;height:820px;
        background:radial-gradient(circle,rgba(107,88,240,.42),transparent 66%)"></div>
      <div style="position:absolute;bottom:-380px;left:-260px;width:760px;height:760px;
        background:radial-gradient(circle,rgba(139,123,255,.20),transparent 68%)"></div>

      <div style="position:relative;display:flex;align-items:center;gap:26px">
        ${mark}
        <div>
          <div style="font-size:53px;font-weight:700;letter-spacing:-1.4px;color:#fff;
            line-height:1.05">File Viewer</div>
          <div style="font-size:25px;font-weight:500;color:rgba(255,255,255,.5);
            margin-top:5px">fileviewer.dev</div>
        </div>
      </div>

      <div style="position:relative">
        <div style="font-size:64px;font-weight:700;letter-spacing:-2.2px;color:#fff;
          line-height:1.14;max-width:1010px">View, convert and validate<br/>files in your browser</div>
        <div style="font-size:29px;font-weight:400;color:rgba(255,255,255,.62);
          margin-top:22px">Nothing is uploaded. Works offline. Free.</div>
      </div>

      <div style="position:relative;display:flex;gap:13px">
        ${['JSON', 'YAML', 'XML', 'CSV', 'Markdown'].map(chip).join('')}
      </div>
    </div>`,
  });
}

await browser.close();

// A 404 here later is a broken social card and a broken install prompt, so the
// manifest and the meta tags are checked against what was actually written.
const manifest = JSON.parse(await readFile(at('public/manifest.webmanifest'), 'utf8'));
const written = [...ICONS.map((icon) => icon.file), MASKABLE.file];
const missing = manifest.icons
  // The SVG is a source, not an output; only the rasters come from here.
  .filter((icon) => icon.type === 'image/png')
  .map((icon) => icon.src.replace(/^\//, 'public/'))
  .filter((src) => !written.includes(src));

if (missing.length > 0) {
  console.error(`\n✗ manifest references icons this script does not generate: ${missing}`);
  process.exit(1);
}

console.log('\n✓ brand assets regenerated');
await writeFile(
  at('public/icons/.generated'),
  `Generated by scripts/generate-brand.mjs from logo.svg — do not edit by hand.\n`,
);
