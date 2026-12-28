import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['shared/src/**/*.test.ts', 'api/test/**/*.test.ts', 'web/src/**/*.test.ts'], testTimeout: 20_000 },
});
