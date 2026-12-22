import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/engine', 'packages/content', 'apps/server', 'apps/web'].map((root) => ({
      test: { name: root, root, include: ['test/**/*.test.ts'], environment: 'node' },
    })),
  },
});
