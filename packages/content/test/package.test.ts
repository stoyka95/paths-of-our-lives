import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('obsah závisí jen na enginu', () => {
  const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
  expect(Object.keys(manifest.dependencies)).toEqual(['@paths/engine']);
});
