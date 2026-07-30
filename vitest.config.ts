import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'e2e'],
    restoreMocks: true,

    /**
     * Per-test budget.
     *
     * The 5s default fits a pure function and not much else here: a React
     * component in jsdom, or a schema test that dynamically imports Ajv and
     * compiles, runs several times slower under V8 coverage instrumentation.
     * Twenty seconds still fails a genuinely hung test — it only stops
     * instrumentation overhead from being reported as a defect.
     */
    testTimeout: 20_000,
    // Hooks default to 10s, which is tight for a `beforeAll` that parses a large
    // fixture while coverage instrumentation is active — it timed out on a
    // loaded machine while the test bodies themselves were fine.
    hookTimeout: 30_000,

    /**
     * Cap the worker pool.
     *
     * Vitest defaults to roughly one worker per core. Under V8 coverage
     * instrumentation each worker costs several times the memory and CPU of a
     * plain run, and on a loaded machine the pool starves: workers fail to
     * start, their files are dropped, and the run still reports success — a
     * silent partial pass, which is the worst possible failure mode for a test
     * suite. Four workers is enough to keep the wall clock reasonable and few
     * enough to finish every file.
     */
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: './coverage',
      // Thresholds are enforced on the logic layers: pure functions, stores
      // and the page generator. Components are covered by the end-to-end
      // suite, where a rendered view is what is actually worth asserting.
      include: ['src/lib/**/*.ts', 'src/stores/**/*.ts', 'src/seo/**/*.ts'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.worker.ts',
        'src/lib/i18n/**',
        'src/lib/monitoring/**',
        'src/lib/formats/wasmLoader.ts',
        // Page content, not logic: asserting on prose would test the copy.
        'src/seo/pages/**',
        'src/seo/styles.ts',
      ],
      thresholds: {
        statements: 80,
        branches: 75,
        functions: 80,
        lines: 80,
      },
    },
  },
});
