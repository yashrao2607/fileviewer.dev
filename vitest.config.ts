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
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: './coverage',
      // Phase 1 enforces thresholds on the logic layers that are fully covered
      // today (pure functions + stores). Component/view coverage is folded in
      // as Phases 2-3 land their test suites.
      include: ['src/lib/**/*.ts', 'src/stores/**/*.ts'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.worker.ts',
        'src/lib/i18n/**',
        'src/lib/monitoring/**',
        'src/lib/formats/wasmLoader.ts',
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
