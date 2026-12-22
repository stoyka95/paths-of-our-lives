import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { shared } from '../kit/materials.ts';
import { seeded } from '../kit/random.ts';
import { FOLIAGE } from '../palette.ts';
import { view } from '../stage/view.ts';

const COUNT = 110;
/** Kvádr kolem cíle kamery, ve kterém lístky krouží pořád dokola. */
const BOX = new Vector3(44, 11, 38);
/** Z přehledu mapy by lístky byly menší než pixel. */
const MAX_DISTANCE = 60;

function driftGeometry(): InstancedBufferGeometry {
  const random = seeded(41);
  const geometry = new InstancedBufferGeometry();
  const leaf = new PlaneGeometry(0.15, 0.1);
  geometry.index = leaf.index;
  geometry.setAttribute('position', leaf.getAttribute('position'));
  const seeds = new Float32Array(COUNT * 4).map(() => random());
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = COUNT;
  return geometry;
}

const geometry = driftGeometry();
const material = new ShaderMaterial({
  uniforms: {
    uTime: shared.uTime,
    uSeason: shared.uSeason,
    uCenter: { value: new Vector3() },
    uBox: { value: BOX },
    uBlossom: { value: new Color(FOLIAGE.blossom) },
    uGold: { value: new Color(FOLIAGE.gold) },
    uRed: { value: new Color(FOLIAGE.red) },
  },
  side: DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec2 uSeason;
    uniform vec3 uCenter;
    uniform vec3 uBox;
    uniform vec3 uBlossom;
    uniform vec3 uGold;
    uniform vec3 uRed;
    varying vec3 vTone;
    void main() {
      float t = uTime + aSeed.w * 40.0;
      vec3 way = vec3(1.1 + aSeed.x * 0.5, -0.55 - aSeed.y * 0.35, 0.35);
      vec3 spot = aSeed.xyz * uBox + way * uTime;
      spot.x += sin(t * 1.3) * 0.5;
      spot.z += cos(t * 0.9) * 0.5;
      vec3 inside = mod(spot - uCenter, uBox);
      // Lístek vznikne nad scénou a u země zmizí, nikdy neblikne uprostřed obrazu.
      float shown = smoothstep(0.0, 0.8, inside.y) * smoothstep(uBox.y, uBox.y - 1.5, inside.y);
      shown *= step(aSeed.w, max(uSeason.x * 0.8, uSeason.y));
      vec3 at = uCenter + inside - vec3(uBox.x * 0.5, 0.0, uBox.z * 0.5);
      float a = t * (1.2 + aSeed.y);
      float b = t * 1.7 + aSeed.x * 6.0;
      vec3 p = position * shown;
      p = vec3(p.x, p.y * cos(b), p.y * sin(b));
      p = vec3(p.x * cos(a) - p.z * sin(a), p.y, p.x * sin(a) + p.z * cos(a));
      vTone = uSeason.x > uSeason.y ? uBlossom : mix(uGold, uRed, aSeed.z);
      vTone *= 0.8 + 0.3 * abs(sin(b));
      gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vTone;
    void main() {
      gl_FragColor = vec4(vTone, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Na jaře poletují okvětní lístky, na podzim listí. */
export function Drift() {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const { x, y } = shared.uSeason.value;
    mesh.current.visible = view.distance < MAX_DISTANCE && Math.max(x, y) > 0.05;
    material.uniforms.uCenter?.value.copy(view.target);
  });
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} />;
}
