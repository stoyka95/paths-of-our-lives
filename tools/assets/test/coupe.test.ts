import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, test, vi } from 'vitest';
import { buildCoupe } from '../src/coupe.ts';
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
const file = buildCoupe();

describe('D 9 smlouva pro modely .glb', () => {
  test('kupé ji splňuje', () => {
    expect(inspect(file, CONTRACT).problems).toEqual([]);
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

describe('kupé z pohledu hráče', () => {
  test('karoserie je lícem ven: shora, zepředu, zezadu i z boku', async () => {
    const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '');
    scene.updateMatrixWorld(true);
    const views: [string, Vector3, Vector3][] = [
      ['shora', new Vector3(0.18, 2, -0.35), new Vector3(0, -1, 0)],
      ['zepředu', new Vector3(0.2, 0.2, -2), new Vector3(0, 0, 1)],
      ['zezadu', new Vector3(0.12, 0.25, 2), new Vector3(0, 0, -1)],
      ['zprava', new Vector3(2, 0.24, 0), new Vector3(-1, 0, 0)],
      ['zleva', new Vector3(-2, 0.24, 0), new Vector3(1, 0, 0)],
    ];
    for (const [name, from, direction] of views) {
      const [hit] = new Raycaster(from, direction).intersectObject(scene, true);
      const material = hit && 'material' in hit.object ? hit.object.material : undefined;
      expect(material, name).toMatchObject({ name: 'Body' });
    }
  });
});
