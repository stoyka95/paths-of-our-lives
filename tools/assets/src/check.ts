import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { manifest } from '../../../apps/web/src/assets3d/manifest.ts';
import { VEHICLES } from '../../../apps/web/src/scene/vehicles/vehicles.ts';
import { inspect } from './inspect.ts';

/** Ověří všechny modely `.glb`, na které odkazuje manifest. */
const PUBLIC = join(import.meta.dirname, '../../../apps/web/public');
const MAX_TRIANGLES = 3000;

const licences = await readFile(join(PUBLIC, 'models/LICENSES.md'), 'utf8').catch(() => '');
let count = 0;
let failed = 0;

for (const [kind, vehicle] of Object.entries(VEHICLES)) {
  const spec = Object.entries(manifest).find(([id]) => id === `vehicle.${kind}`)?.[1];
  if (spec?.source.kind !== 'glb') continue;
  count += 1;
  const { url, scale, rotationY, yOffset } = spec.source;
  const problems: string[] = [];
  let summary = '';
  try {
    const result = inspect(await readFile(join(PUBLIC, url)), {
      size: spec.size,
      anchors: vehicle.wheels.map(({ name }) => name),
      tintMaterial: spec.tintMaterial,
      maxTriangles: MAX_TRIANGLES,
      scale,
      rotationY,
      yOffset,
    });
    problems.push(...result.problems);
    summary = `${result.size.join(' × ')}, ${result.triangles} trojúhelníků, ${Math.round(result.bytes / 1024)} KB`;
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
  }
  if (!licences.includes(url)) problems.push('V public/models/LICENSES.md chybí původ a licence.');
  console.info(`${problems.length === 0 ? 'OK   ' : 'CHYBA'} ${url} ${summary}`);
  for (const problem of problems) console.error(`      ${problem}`);
  failed += problems.length === 0 ? 0 : 1;
}

console.info(`Zkontrolováno modelů: ${count}, s chybou: ${failed}.`);
process.exit(failed > 0 ? 1 : 0);
