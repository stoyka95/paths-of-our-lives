import { Quaternion, Vector3 } from 'three';

/** Směr stěny s daným počtem ok; protilehlé stěny dávají součet 7 jako u skutečné kostky. */
export const FACES: Readonly<Record<number, Vector3>> = {
  1: new Vector3(0, 1, 0),
  2: new Vector3(0, 0, 1),
  3: new Vector3(1, 0, 0),
  4: new Vector3(-1, 0, 0),
  5: new Vector3(0, 0, -1),
  6: new Vector3(0, -1, 0),
};

const UP = new Vector3(0, 1, 0);
/** Osa kutálení leží napříč směrem letu, takže se kostka valí, a ne klouže. */
const ROLL_AXIS = new Vector3(0.35, 0.15, -1).normalize();

export interface DiePose {
  position: Vector3;
  rotation: Quaternion;
}

/** Místo, kde kostka dojede: vlevo a vpravo vedle sebe, každá trochu jinak natočená. */
const RESTS = [
  { x: -0.78, z: 0.12, yaw: 0.34 },
  { x: 0.8, z: -0.16, yaw: -0.42 },
] as const;

/** Hod začíná vlevo za okrajem obrazu. */
const START = { x: -9, z: 3.2 };
const BOUNCES = [0, 0.34, 0.6, 0.79, 0.9] as const;
const HEIGHTS = [2.6, 1.5, 0.7, 0.22] as const;

/**
 * Poloha kostky v čase `t` (0 až 1). Výsledek určil engine, let je jen přehrání:
 * kostka se odvíjí pozpátku od stěny, na které má zastavit.
 */
export function poseAt(index: 0 | 1, value: number, t: number, into: DiePose): DiePose {
  const rest = RESTS[index];
  const own = Math.min(1, Math.max(0, t * 1.08 - index * 0.08));
  const slide = 1 - (1 - own) ** 2.2;
  into.position.set(
    START.x + (rest.x - START.x) * slide,
    0.5 + heightAt(own),
    START.z * (index === 0 ? 1 : 0.4) + (rest.z - START.z * (index === 0 ? 1 : 0.4)) * slide,
  );
  const spin = (1 - slide) * Math.PI * (index === 0 ? 5.2 : 6.1);
  into.rotation
    .setFromUnitVectors(FACES[value] ?? UP, UP)
    .premultiply(new Quaternion().setFromAxisAngle(UP, rest.yaw))
    .premultiply(new Quaternion().setFromAxisAngle(ROLL_AXIS, spin));
  return into;
}

function heightAt(t: number): number {
  for (let i = 0; i < HEIGHTS.length; i++) {
    const from = BOUNCES[i] ?? 0;
    const to = BOUNCES[i + 1] ?? 1;
    if (t < to) {
      const u = (t - from) / (to - from);
      return (HEIGHTS[i] ?? 0) * 4 * u * (1 - u);
    }
  }
  return 0;
}

/** Která stěna je nahoře; pro kontrolu, že kostka ukazuje to, co padlo. */
export function topFace(rotation: Quaternion): number {
  const up = new Vector3();
  let best = 0;
  let highest = -1;
  for (const [value, normal] of Object.entries(FACES)) {
    const { y } = up.copy(normal).applyQuaternion(rotation);
    if (y > highest) {
      highest = y;
      best = Number(value);
    }
  }
  return best;
}
