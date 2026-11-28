import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    // scripts/size.mjs reads the manifest to group chunks for the budgets in SPEC §3.3.
    manifest: true,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
});
