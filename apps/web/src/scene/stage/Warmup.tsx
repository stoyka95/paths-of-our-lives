import { useMemo } from 'react';
import { InstancedMesh, Mesh } from 'three';
import { Kit } from '../kit/Kit.ts';
import { groundMaterial, leafMaterial, roadMaterial, solidMaterial } from '../kit/materials.ts';
import { waterMaterial } from '../world/water.ts';

/**
 * Vzorky nejdražších materiálů. Shadery se podle nich přeloží, zatímco se skládá mapa;
 * bez nich by se na překlad čekalo až potom. Nikdy se nenakreslí.
 */
export function Warmup() {
  const samples = useMemo(() => {
    const kit = new Kit();
    kit.box(0, 0, 0, 1, 1, 1, '#ffffff', { bevel: 0 });
    const geometry = kit.build();
    const plain = new InstancedMesh(geometry, solidMaterial, 1);
    const tinted = new InstancedMesh(geometry, solidMaterial, 1);
    tinted.setColorAt(0, solidMaterial.color);
    const leafy = new InstancedMesh(geometry, leafMaterial, 1);
    leafy.setColorAt(0, leafMaterial.color);
    const still = [solidMaterial, groundMaterial, roadMaterial, waterMaterial].map(
      (material) => new Mesh(geometry, material),
    );
    return [plain, tinted, leafy, ...still];
  }, []);
  return samples.map((sample) => <primitive key={sample.uuid} object={sample} />);
}
