import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCoupe } from './coupe.ts';

/** Vyrobí modely, které mají předlohu v tomto balíčku. */
const OUTPUT = join(import.meta.dirname, '../../../apps/web/public/models/vehicles');

await mkdir(OUTPUT, { recursive: true });
const file = buildCoupe();
await writeFile(join(OUTPUT, 'coupe.glb'), file);
console.info(`coupe.glb: ${Math.round(file.length / 1024)} KB`);
