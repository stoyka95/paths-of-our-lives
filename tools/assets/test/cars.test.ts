import { Mesh, type Object3D, Raycaster, Triangle, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, test, vi } from 'vitest';
import { manifest } from '../../../apps/web/src/assets3d/manifest.ts';
import { HEAD } from '../../../apps/web/src/scene/vehicles/figures.ts';
import { VEHICLES } from '../../../apps/web/src/scene/vehicles/vehicles.ts';
import { buildCar } from '../src/car.ts';
import { FLEET } from '../src/fleet.ts';
import { readGlb, writeGlb } from '../src/glb.ts';
import { type Contract, inspect } from '../src/inspect.ts';

// Načítání souborů v Three.js hlásí postup třídou, kterou má jen prohlížeč.
vi.stubGlobal('ProgressEvent', class extends Event {});

const CONTRACT: Contract = {
  size: [0.76, 0.5, 1.32],
  anchors: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  tintMaterial: 'Body',
  maxTriangles: 3000,
};
const file = buildCar(FLEET.coupe);

describe('D 9 smlouva pro modely .glb', () => {
  test.each(Object.values(FLEET))('$kind ji splňuje', (spec) => {
    const { size } = manifest[`vehicle.${spec.kind}`];
    expect(inspect(buildCar(spec), { ...CONTRACT, size }).problems).toEqual([]);
  });

  test.each([
    ['špatný rozměr', { size: [0.76, 0.5, 1.6] }, /Rozměr z/],
    ['chybějící kotva', { anchors: ['Wheel_F'] }, /Chybí kotva Wheel_F/],
    ['chybějící materiál', { tintMaterial: 'Lak' }, /Chybí materiál Lak/],
    ['překročený limit', { maxTriangles: 500 }, /limit je 500/],
    ['posunutý model', { yOffset: 0.2 }, /nestojí na zemi/],
  ] satisfies [string, Partial<Contract>, RegExp][])('odhalí: %s', (_, change, message) => {
    const { problems } = inspect(file, { ...CONTRACT, ...change });
    expect(problems.join('\n')).toMatch(message);
  });

  test('odhalí textury, které hra neumí načíst', () => {
    const { gltf, binary } = readGlb(file);
    const broken = writeGlb(
      { ...gltf, images: [{ mimeType: 'image/png', bufferView: 0 }] },
      binary,
    );
    expect(inspect(broken, CONTRACT).problems.join()).toMatch(/textury/);
  });

  test('odmítne soubor, který není GLB', () => {
    expect(() => inspect(Buffer.from('nic, co by šlo přečíst'), CONTRACT)).toThrow(/není GLB/);
  });
});

describe('auta z pohledu hráče', () => {
  test.each(Object.values(FLEET))('$kind je lícem ven ze všech stran', async (spec) => {
    const model = new Uint8Array(buildCar(spec)).buffer;
    const { scene } = await new GLTFLoader().parseAsync(model, '');
    scene.updateMatrixWorld(true);
    // Místa, kde má každé auto lak; jinde bývá pruh, dřevo nebo kabina.
    const views: [string, Vector3, Vector3][] = [
      ['shora', new Vector3(0.18, 2, -0.58), new Vector3(0, -1, 0)],
      ['zepředu', new Vector3(0.2, 0.2, -2), new Vector3(0, 0, 1)],
      ['zezadu', new Vector3(0.12, 0.25, 2), new Vector3(0, 0, -1)],
      ['zprava', new Vector3(2, 0.3, 0.42), new Vector3(-1, 0, 0)],
      ['zleva', new Vector3(-2, 0.3, 0.42), new Vector3(1, 0, 0)],
    ];
    for (const [name, from, direction] of views) {
      const [hit] = new Raycaster(from, direction).intersectObject(scene, true);
      const material = hit && 'material' in hit.object ? hit.object.material : undefined;
      expect(material, name).toMatchObject({ name: 'Body' });
    }
  });
});

/** Nejmenší vzdálenost bodu od povrchu modelu. */
function clearance(model: Object3D, point: Vector3): number {
  const triangle = new Triangle();
  const closest = new Vector3();
  let nearest = Number.POSITIVE_INFINITY;
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { index } = part.geometry;
    const position = part.geometry.getAttribute('position');
    if (!index) throw new Error('Díl nemá indexy.');
    for (let i = 0; i < index.count; i += 3) {
      triangle.setFromAttributeAndIndices(
        position,
        index.getX(i),
        index.getX(i + 1),
        index.getX(i + 2),
      );
      for (const corner of [triangle.a, triangle.b, triangle.c])
        corner.applyMatrix4(part.matrixWorld);
      triangle.closestPointToPoint(point, closest);
      nearest = Math.min(nearest, closest.distanceTo(point));
    }
  });
  return nearest;
}

describe('posádka v autě', () => {
  // Velikosti postav z `crewGeometry`: vpředu dospělí, za nimi děti.
  const [ADULT, CHILD] = [1.28, 0.95];

  test.each(Object.values(FLEET))('$kind má osm míst a hlavám nic nepřekáží', async (spec) => {
    const { seats } = VEHICLES[spec.kind];
    expect(seats).toHaveLength(8);
    const model = new Uint8Array(buildCar(spec)).buffer;
    const { scene } = await new GLTFLoader().parseAsync(model, '');
    scene.updateMatrixWorld(true);
    for (const [i, [x, y, z]] of seats.entries()) {
      const size = i < 2 ? ADULT : CHILD;
      const head = new Vector3(x, y + HEAD.y * size, z);
      expect(clearance(scene, head), `místo ${i}`).toBeGreaterThan(HEAD.r * size);
    }
  });
});
