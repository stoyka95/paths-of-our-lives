import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/engine',
      'packages/content',
      'packages/protocol',
      'apps/server',
      'apps/web',
      'tools/assets',
    ].map((root) => ({
      test: {
        name: root,
        root,
        include: ['test/**/*.test.ts'],
        environment: 'node',
        // Některé testy odehrají stovky partií; na vytíženém počítači nestačí výchozích 5 s.
        testTimeout: 30_000,
      },
    })),
  },
});
