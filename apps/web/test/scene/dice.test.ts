import { Quaternion, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { TRAY } from '../../src/scene/dice/physics.ts';
import { type DiePose, FACES, poseAt, recordingOf, topFace } from '../../src/scene/dice/throw.ts';
import { forceOfThrow, THROW_COUNT, THROW_SECONDS, throwFor } from '../../src/scene/dice/timing.ts';

const pose = (): DiePose => ({ position: new Vector3(), rotation: new Quaternion() });
const throws = Array.from({ length: THROW_COUNT }, (_, seed) => seed);

/** Nejhlubší průnik rohů a středů hran jedné kostky do druhé. */
function overlap(a: DiePose, b: DiePose): number {
  const back = b.rotation.clone().invert();
  let deepest = 0;
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        const inner = new Vector3(x, y, z).multiplyScalar(0.35);
        // Povrch zaoblené kostky leží 0,15 od jádra ve směru od středu.
        const out = new Vector3(x, y, z).normalize().multiplyScalar(0.15);
        const local = inner.add(out).applyQuaternion(a.rotation).add(a.position);
        local.sub(b.position).applyQuaternion(back);
        const depth = 0.5 - Math.max(Math.abs(local.x), Math.abs(local.y), Math.abs(local.z));
        deepest = Math.max(deepest, depth);
      }
    }
  }
  return deepest;
}

describe('hod kostkami', () => {
  test('každý hod skončí naplocho a s číslem, které určil engine', () => {
    for (const seed of throws) {
      for (const index of [0, 1] as const) {
        for (let value = 1; value <= 6; value++) {
          const { position, rotation } = poseAt(seed, index, value, THROW_SECONDS, pose());
          expect(topFace(rotation)).toBe(value);
          const top = FACES[value]?.clone().applyQuaternion(rotation);
          expect(top?.y).toBeGreaterThan(0.999);
          expect(position.y).toBeCloseTo(0.5, 1);
        }
      }
    }
  });

  test('kostky se nepropadnou dnem ani do sebe a zůstanou v podnosu', () => {
    for (const seed of throws) {
      const { frames } = recordingOf(seed);
      const [first, second] = frames;
      for (const [i, a] of first.entries()) {
        const b = second[i] as DiePose;
        expect(Math.min(a.position.y, b.position.y), `hod ${seed}`).toBeGreaterThan(0.44);
        expect(Math.max(overlap(a, b), overlap(b, a)), `hod ${seed}`).toBeLessThan(0.09);
      }
      for (const track of frames) {
        const { x, z } = (track.at(-1) as DiePose).position;
        expect(Math.abs(x)).toBeLessThan(TRAY.halfWidth);
        expect(Math.abs(z)).toBeLessThan(TRAY.halfDepth);
      }
    }
  });

  test('hody se liší a výsledek jde vždy přečíst', () => {
    const ends = throws.map((seed) => {
      const [a, b] = [
        poseAt(seed, 0, 1, THROW_SECONDS, pose()),
        poseAt(seed, 1, 1, THROW_SECONDS, pose()),
      ];
      expect(a.position.distanceTo(b.position)).toBeGreaterThan(1.1);
      return a.position.x.toFixed(2);
    });
    expect(new Set(ends).size).toBeGreaterThan(THROW_COUNT * 0.6);
  });

  test('zvuk má pro každý hod aspoň dva dopady a všechny před koncem', () => {
    for (const seed of throws) {
      const { hits } = recordingOf(seed);
      expect(hits.length).toBeGreaterThanOrEqual(2);
      expect(hits.at(-1)?.at).toBeLessThan(THROW_SECONDS);
    }
  });

  test('síla vybere hod, který jí odpovídá, a naplno urazí kostky delší dráhu', () => {
    const travelled = (variant: number) =>
      recordingOf(variant).frames.reduce((total, track) => {
        const steps = track
          .slice(1)
          .map((next, i) => next.position.distanceTo((track[i] as DiePose).position));
        return total + steps.reduce((sum, step) => sum + step, 0);
      }, 0);
    const average = (['SOFT', 'NORMAL', 'HARD'] as const).map((force) => {
      const variants = new Set(throws.map((id) => throwFor(id, force)));
      expect([...variants].every((variant) => forceOfThrow(variant) === force)).toBe(true);
      expect(variants.size).toBe(force === 'NORMAL' ? THROW_COUNT / 2 : THROW_COUNT / 4);
      return [...variants].reduce((sum, variant) => sum + travelled(variant), 0) / variants.size;
    });
    const [soft = 0, normal = 0, hard = 0] = average;
    expect(normal).toBeGreaterThan(soft * 1.15);
    expect(hard).toBeGreaterThan(normal * 1.15);
  });

  test('protilehlé stěny dávají dohromady 7', () => {
    for (let value = 1; value <= 6; value++) {
      const opposite = FACES[7 - value];
      expect(opposite && FACES[value]?.clone().add(opposite).length()).toBeCloseTo(0);
    }
  });
});
