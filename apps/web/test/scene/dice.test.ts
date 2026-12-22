import { Quaternion, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { FACES, poseAt, topFace } from '../../src/scene/dice/throw.ts';

const pose = () => ({ position: new Vector3(), rotation: new Quaternion() });

test('kostka vždy zastaví s číslem, které určil engine, nahoře', () => {
  for (const index of [0, 1] as const) {
    for (let value = 1; value <= 6; value++) {
      const { position, rotation } = poseAt(index, value, 1, pose());
      expect(topFace(rotation)).toBe(value);
      expect(position.y).toBeCloseTo(0.5);
      const top = FACES[value]?.clone().applyQuaternion(rotation);
      expect(top?.y).toBeCloseTo(1);
    }
  }
});

test('protilehlé stěny dávají dohromady 7', () => {
  for (let value = 1; value <= 6; value++) {
    const opposite = FACES[7 - value];
    expect(opposite && FACES[value]?.clone().add(opposite).length()).toBeCloseTo(0);
  }
});

test('kostky se po celou dobu letu nepropadnou a skončí vedle sebe', () => {
  for (let t = 0; t <= 1; t += 0.02) {
    for (const index of [0, 1] as const) {
      expect(poseAt(index, 4, t, pose()).position.y).toBeGreaterThanOrEqual(0.499);
    }
  }
  const [a, b] = [poseAt(0, 1, 1, pose()), poseAt(1, 1, 1, pose())];
  expect(a.position.distanceTo(b.position)).toBeGreaterThan(1.45);
});
