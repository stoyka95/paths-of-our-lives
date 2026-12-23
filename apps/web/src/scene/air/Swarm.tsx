import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  type BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
  type ShaderMaterial,
  Vector3,
} from 'three';
import { seeded } from '../kit/random.ts';
import { view } from '../stage/view.ts';

/** Z přehledu mapy by drobnosti ve vzduchu byly menší než pixel. */
const MAX_DISTANCE = 60;

/** Mnoho kopií jednoho tvaru; každá má čtyři náhodná čísla `aSeed`. */
export function swarmGeometry(
  shape: BufferGeometry,
  count: number,
  seed: number,
): InstancedBufferGeometry {
  const random = seeded(seed);
  const geometry = new InstancedBufferGeometry();
  geometry.index = shape.index;
  geometry.setAttribute('position', shape.getAttribute('position'));
  geometry.setAttribute('uv', shape.getAttribute('uv'));
  const seeds = new Float32Array(count * 4).map(() => random());
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  return geometry;
}

/** Kvádr kolem cíle kamery, ve kterém částice obíhají pořád dokola. */
export const swarmBox = (x: number, y: number, z: number) => ({
  uCenter: { value: new Vector3() },
  uBox: { value: new Vector3(x, y, z) },
});

/** `wrapped(p)` vrátí místo uvnitř kvádru; výš než na zemi začíná vždy `y` od nuly. */
export const WRAP = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec3 uBox;
  vec3 wrapped(vec3 spot) {
    return uCenter + mod(spot - uCenter, uBox) - vec3(uBox.x * 0.5, 0.0, uBox.z * 0.5);
  }`;

interface SwarmProps {
  geometry: InstancedBufferGeometry;
  material: ShaderMaterial;
  /** Mimo svůj čas se hejno vůbec nekreslí. */
  isOut: () => boolean;
  renderOrder?: number;
}

export function Swarm({ geometry, material, isOut, renderOrder = 0 }: SwarmProps) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = view.distance < MAX_DISTANCE && isOut();
    material.uniforms.uCenter?.value.copy(view.target);
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={renderOrder}
    />
  );
}
