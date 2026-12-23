import { Color, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry } from 'three';
import { seeded } from '../kit/random.ts';

/** Obdélníčky pro všechny částice; pohyb počítá grafická karta ze stáří efektu. */
export function pieces(
  count: number,
  colors: readonly string[],
  seed: number,
): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.instanceCount = count;
  const random = seeded(seed);
  const seeds = new Float32Array(count * 4).map(() => random());
  const tints = new Float32Array(count * 3);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    color.set(colors[i % colors.length] ?? '#ffffff').toArray(tints, i * 3);
  }
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('aTint', new InstancedBufferAttribute(tints, 3));
  return geometry;
}

/** Srdce jako vzorec; `vSpot` jde od -1 do 1 přes celý obdélníček. */
export const HEART_SHAPE = /* glsl */ `
  vec2 p = vSpot * vec2(1.25, 1.2) + vec2(0.0, 0.18);
  float a = p.x * p.x + p.y * p.y - 0.62;
  float heart = a * a * a - p.x * p.x * p.y * p.y * p.y;
  float shape = 1.0 - smoothstep(-0.015, 0.015, heart);`;
