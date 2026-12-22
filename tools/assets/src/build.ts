import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCar } from './car.ts';
import { FLEET } from './fleet.ts';

/** Vyrobí modely, které mají předlohu v tomto balíčku. */
const OUTPUT = join(import.meta.dirname, '../../../apps/web/public/models/vehicles');

await mkdir(OUTPUT, { recursive: true });
for (const [name, spec] of Object.entries(FLEET)) {
  const file = buildCar(spec);
  await writeFile(join(OUTPUT, `${name}.glb`), file);
  console.info(`${name}.glb: ${Math.round(file.length / 1024)} KB`);
}
