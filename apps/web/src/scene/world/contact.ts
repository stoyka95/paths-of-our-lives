import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from 'three';
import type { Placement } from './city.ts';
import { heightAt } from './terrain.ts';

/** Jak daleko od zdi sahá stín kouta a jak je u zdi tmavý. */
const REACH = 1.5;
const DARKNESS = 0.42;
const LIFT = 0.035;

/**
 * Měkký tmavší lem kolem pat staveb. Nahrazuje zastínění koutů, které integrovaná grafika
 * počítat nestíhá, a domy díky němu nestojí na trávě jako nalepené.
 */
export function contactGeometry(placements: readonly Placement[]): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (const { x, z, w, d, h, rotation } of placements) {
    if (h === 0) continue;
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    const base = positions.length / 3;
    // Vnitřní obdélník kousek pod zdí, vnější s uříznutými rohy.
    const [a, b] = [w / 2 - 0.1, d / 2 - 0.1];
    const [c, e] = [w / 2 + REACH, d / 2 + REACH];
    const cut = REACH * 0.62;
    const inner = [
      [a, b],
      [a, b],
      [a, -b],
      [a, -b],
      [-a, -b],
      [-a, -b],
      [-a, b],
      [-a, b],
    ] as const;
    const outer = [
      [c - cut, e],
      [c, e - cut],
      [c, -e + cut],
      [c - cut, -e],
      [-c + cut, -e],
      [-c, -e + cut],
      [-c, e - cut],
      [-c + cut, e],
    ] as const;
    for (const [ring, alpha] of [
      [inner, DARKNESS],
      [outer, 0],
    ] as const) {
      for (const [px, pz] of ring) {
        const [wx, wz] = [x + px * cos + pz * sin, z - px * sin + pz * cos];
        positions.push(wx, heightAt(wx, wz) + LIFT, wz);
        colors.push(0.1, 0.16, 0.2, alpha);
      }
    }
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      index.push(base + i, base + 8 + i, base + 8 + next, base + i, base + 8 + next, base + next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(index);
  return geometry;
}

export const contactMaterial = new MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
