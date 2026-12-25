import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.e2e-spec.ts'],
    setupFiles: ['test/setup.ts'],
    // The test files share one database, so they run one after the other.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgresql://postgres:test@localhost:5433/cloudops_test',
      JWT_SECRET: process.env.JWT_SECRET ?? 'e2e-test-secret',
      // No random CPU and RAM samples while we test.
      METRICS_SIMULATION: 'false',
    },
  },
  // SWC keeps the decorator metadata that NestJS needs.
  plugins: [swc.vite({ module: { type: 'es6' } })],
});