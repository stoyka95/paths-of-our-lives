import { BufferGeometry, Color, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { modelOrFallback } from '../../src/assets3d/Model.tsx';
import { type AssetSpec, manifest } from '../../src/assets3d/manifest.ts';
import { Kit, splitByCell, surfaceCode } from '../../src/scene/kit/Kit.ts';
import { solidMaterial } from '../../src/scene/kit/materials.ts';

// Načítání souborů v Three.js hlásí postup třídou, kterou má jen prohlížeč.
vi.stubGlobal('ProgressEvent', class extends Event {});

const TINT = '#c81e2b';

/** Nejmenší platný soubor glTF: jeden trojúhelník s materiálem `Body`. */
function gltfUrl(): string {
  const positions = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Hull' }],
    materials: [{ name: 'Body' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [
      {
        byteLength: 36,
        uri: `data:application/octet-stream;base64,${positions.toString('base64')}`,
      },
    ],
  };
  return `data:application/json;base64,${Buffer.from(JSON.stringify(gltf)).toString('base64')}`;
}

const withUrl = (url: string): AssetSpec => ({
  ...manifest['vehicle.ev'],
  source: { kind: 'glb', url },
});

function meshNamed(model: Object3D, name: string): Mesh {
  const found = model.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`Model nemá díl ${name}`);
  return found;
}

describe('D 9 načítání modelů', () => {
  test('neexistující soubor nahradí procedurální model a zapíše varování', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const model = await modelOrFallback(withUrl('data:text/plain,nic'), TINT);
    expect(meshNamed(model, 'Body').geometry).toBeInstanceOf(BufferGeometry);
    expect(model.getObjectByName('Wheel_FL')).toBeDefined();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  test('záměna jednoho záznamu vymění model a obarví ho barvou hráče', async () => {
    const model = await modelOrFallback(withUrl(gltfUrl()), TINT);
    // Barva hráče je ve vrcholech, model totiž sdílí materiál se zbytkem světa.
    const { geometry, material } = meshNamed(model, 'Hull');
    expect(material).toBe(solidMaterial);
    const [color, effect] = [geometry.getAttribute('color'), geometry.getAttribute('aEffect')];
    expect(color.count).toBe(3);
    for (let i = 0; i < color.count; i++) {
      const seen = new Color(color.getX(i), color.getY(i), color.getZ(i));
      expect(seen.getHexString()).toBe(new Color(TINT).getHexString());
      expect(effect.getZ(i)).toBe(surfaceCode('gloss'));
    }
    expect(model.getObjectByName('Wheel_FL')).toBeUndefined();
  });
});

test('rozdělení na čtverce neztratí trojúhelník ani jeho zařazení', () => {
  const kit = new Kit();
  for (const x of [10, 40, 90]) {
    kit.box(x, 0, 10, 2, 2, 2, '#ffffff', { bevel: 0 });
    kit.flat(() => kit.quad([x, 3, 11], [x + 1, 3, 11], [x + 1, 3, 10], [x, 3, 10], '#ffffff'));
  }
  const whole = kit.build({ isStill: true });
  const cells = splitByCell(whole, 64);
  expect(cells).toHaveLength(2);
  const sum = (value: (geometry: BufferGeometry) => number) =>
    cells.reduce((total, geometry) => total + value(geometry), 0);
  expect(sum((geometry) => geometry.index?.count ?? 0)).toBe(whole.index?.count);
  for (const key of ['casters', 'southStart', 'southCount']) {
    expect(sum((geometry) => Number(geometry.userData[key]))).toBe(whole.userData[key]);
  }
});
