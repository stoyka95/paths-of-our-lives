import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const packageRoot = join(import.meta.dirname, '..');

test('engine nemá žádné běhové závislosti', () => {
  const manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
  expect(manifest.dependencies ?? {}).toEqual({});
});

test('engine nepoužívá čas ani vestavěnou náhodu', () => {
  const forbidden = /\bMath\.random\b|\bDate\b|\bperformance\b|\bsetTimeout\b|\bsetInterval\b/;
  const files = globSync('src/**/*.ts', { cwd: packageRoot });
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.filter((file) =>
    forbidden.test(readFileSync(join(packageRoot, file), 'utf8')),
  );
  expect(offenders).toEqual([]);
});
