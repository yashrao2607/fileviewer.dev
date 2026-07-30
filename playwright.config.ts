import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Generous, because every spec that opens a file downloads the Monaco chunk;
  // on a loaded CI runner the default 30s is marginal.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // A stray `test.only` must never silently narrow a CI run.
  forbidOnly: Boolean(process.env.CI),
  // One local retry. Every observed local failure has been a different spec
  // timing out under machine load and passing in isolation; a retry absorbs
  // that without hiding a real failure, which would fail both attempts.
  retries: process.env.CI ? 2 : 1,
  // Each worker loads the production bundle and, for most specs, Monaco. On a
  // machine with fewer free cores than Playwright assumes, eight of those at
  // once starves every one of them and turns real passes into timeouts.
  workers: process.env.CI ? 1 : 4,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // E2E runs against the production build: dev-only warnings and unminified
  // timing differences make dev-server runs a poor proxy for what ships.
  //
  // `vite preview` is invoked directly rather than through `pnpm preview` so the
  // flags reach Vite instead of the package manager, and the host is pinned so
  // the bound address matches BASE_URL on every platform (on Windows,
  // `localhost` can resolve to ::1 while Playwright polls 127.0.0.1).
  webServer: {
    // VITE_ENV=production, because the app gates real production behaviour on it
    // — the service worker only registers when IS_PRODUCTION. Without this the
    // suite tested a build with the offline layer switched off and every
    // assertion about it silently passed for the wrong reason.
    command:
      `cross-env VITE_ENV=production pnpm build && ` +
      `pnpm exec vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    // The build alone takes ~25s; on a loaded machine two minutes is not
    // enough headroom, and a timeout here reads as a broken app.
    timeout: 240_000,
  },
});
