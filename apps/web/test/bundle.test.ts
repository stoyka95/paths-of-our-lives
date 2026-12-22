import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { afterEach, expect, test, vi } from 'vitest';

const LIMIT_KB = 200;

afterEach(() => vi.unstubAllEnvs());

// Telefon stahuje jen to, co opravdu potřebuje; 3D scéna do něj nepatří (ARCHITECTURE.md kap. 9).
test('mobilní ovladač se vejde do limitu a nestahuje Three.js', { timeout: 60_000 }, async () => {
  // Vitest nastavuje NODE_ENV=test, a s ním by se sestavila větší vývojová verze Reactu.
  vi.stubEnv('NODE_ENV', 'production');
  const root = join(import.meta.dirname, '..');
  const result = await build({ root, logLevel: 'silent', build: { write: false } });
  if (Array.isArray(result) || !('output' in result)) throw new Error('Nečekaný výstup sestavení.');
  const chunks = new Map(
    result.output.flatMap((file) => (file.type === 'chunk' ? [[file.fileName, file]] : [])),
  );
  const needed = new Set<string>();
  const visit = (name: string) => {
    const chunk = chunks.get(name);
    if (!chunk || needed.has(name)) return;
    needed.add(name);
    chunk.imports.forEach(visit);
  };
  const starts = [...chunks.values()].filter(
    (chunk) => chunk.isEntry || chunk.facadeModuleId?.endsWith('ControllerScreen.tsx'),
  );
  expect(starts).toHaveLength(2);
  for (const chunk of starts) visit(chunk.fileName);

  const code = [...needed].map((name) => chunks.get(name));
  const modules = code.flatMap((chunk) => chunk?.moduleIds ?? []);
  expect(modules.filter((id) => /node_modules\/(three|@react-three)\//.test(id))).toEqual([]);
  const size = code.reduce((sum, chunk) => sum + gzipSync(chunk?.code ?? '').length, 0) / 1024;
  console.info(`Mobilní ovladač: ${size.toFixed(0)} KB po kompresi.`);
  expect(size).toBeLessThan(LIMIT_KB);
});
