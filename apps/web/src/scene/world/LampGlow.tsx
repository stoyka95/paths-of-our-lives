import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { shared } from '../kit/materials.ts';
import type { Plant } from './city.ts';

const SIZE = 6.4;
/** Nad asfaltem, ale pod deskami políček. */
const HEIGHT = 0.15;
/** Svítidlo visí na rameni kousek před sloupkem. */
const REACH = 0.42;

const geometry = new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
const material = new ShaderMaterial({
  uniforms: { uNight: shared.uNight, uGlow: shared.uGlow },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vSpot;
    uniform float uNight;
    void main() {
      vSpot = uv * 2.0 - 1.0;
      // Ve dne se plocha smrští do bodu a nestojí žádné pixely.
      float isOn = step(0.02, uNight);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * isOn, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vSpot;
    uniform float uNight;
    uniform vec3 uGlow;
    void main() {
      float near = max(0.0, 1.0 - length(vSpot));
      gl_FragColor = vec4(uGlow * near * near * uNight * 0.95, 1.0);
    }`,
});
const helper = new Object3D();

/** Teplé louže světla pod lampami; opravdová světla by byla příliš drahá. */
export function LampGlow({ lamps }: { lamps: readonly Plant[] }) {
  const mesh = useRef<InstancedMesh>(null);
  const spots = useMemo(
    () =>
      lamps.map(({ x, z, rotation }) => ({
        x: x + Math.sin(rotation) * REACH,
        z: z + Math.cos(rotation) * REACH,
      })),
    [lamps],
  );
  useLayoutEffect(() => {
    if (!mesh.current) return;
    for (const [i, { x, z }] of spots.entries()) {
      helper.position.set(x, HEIGHT, z);
      helper.updateMatrix();
      mesh.current.setMatrixAt(i, helper.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={mesh} args={[geometry, material, spots.length]} />;
}
