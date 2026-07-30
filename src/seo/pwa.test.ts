import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The manifest, against what a browser actually requires to offer an install.
 *
 * Installability has three preconditions: a secure origin, a registered service
 * worker, and a manifest with a specific minimum shape. The first two are
 * covered elsewhere — `e2e/privacy.spec.ts` only passes if a worker takes
 * control — and this covers the third.
 *
 * Worth asserting because the failure is silent in the worst way: a manifest
 * missing one icon size, or with a `start_url` outside `scope`, produces no
 * error anywhere. The install button simply never appears, and
 * `beforeinstallprompt` never fires, so the UI has nothing to render and no way
 * to report why.
 */
describe('web app manifest', () => {
  const manifest = JSON.parse(
    readFileSync(join(process.cwd(), 'public', 'manifest.webmanifest'), 'utf8'),
  ) as {
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    icons: { src: string; sizes: string; type: string; purpose?: string }[];
  };

  it('names the app', () => {
    expect(manifest.name.length).toBeGreaterThan(0);
    // Chrome truncates a long short_name on the home screen rather than wrapping.
    expect(manifest.short_name.length).toBeGreaterThan(0);
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  });

  it('uses a display mode that counts as installable', () => {
    expect(['standalone', 'fullscreen', 'minimal-ui']).toContain(manifest.display);
  });

  it('starts inside its own scope', () => {
    // A start_url outside scope disqualifies the app with no error shown.
    expect(manifest.start_url.startsWith(manifest.scope)).toBe(true);
  });

  it('provides the two PNG sizes an install needs', () => {
    const png = manifest.icons.filter((icon) => icon.type === 'image/png');
    const sizes = png.map((icon) => icon.sizes);

    expect(sizes, 'Chrome requires a 192px and a 512px PNG').toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
  });

  it('provides a maskable icon, so a launcher does not letterbox the mark', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });

  it('references only icons that exist on disk', async () => {
    const { access } = await import('node:fs/promises');

    for (const icon of manifest.icons) {
      await expect(
        access(join(process.cwd(), 'public', icon.src.replace(/^\//, ''))),
        `${icon.src} is in the manifest but missing`,
      ).resolves.toBeUndefined();
    }
  });
});
