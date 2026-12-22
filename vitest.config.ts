import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/visual/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules', 'dist', 'demo', 'tests'],
    },
    testTimeout: 30000,
    hookTimeout: 30000, // some beforeAll hooks build the CSS, beside the rest of bin/check
  },
});
