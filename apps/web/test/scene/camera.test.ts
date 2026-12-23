import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { layoutOf } from '../../src/scene/road/layout.ts';
import { stallPose } from '../../src/scene/road/planMoves.ts';
import { lowAngle } from '../../src/scene/stage/CameraDirector.tsx';
import { clearPitch, obstaclesOf, openPitch } from '../../src/scene/stage/sight.ts';
import { buildCity } from '../../src/scene/world/city.ts';
import { TURBINES } from '../../src/scene/world/countryside.ts';

/** Dál za autem už kamera jízdy nestojí. */
const CAMERA_REACH = 34;
const house = { x: 0, z: 10, w: 6, d: 4, h: 5, rotation: 0 };

describe('výhled na auto', () => {
  test('volným místem vidí kamera z libovolně nízkého úhlu', () => {
    expect(clearPitch([], 0, 0, 0)).toBe(0);
    expect(clearPitch([{ ...house, z: -10 }], 0, 0, 0)).toBe(0);
    expect(clearPitch([{ ...house, x: 9 }], 0, 0, 0)).toBe(0);
  });

  test('dům před autem kameru zvedne, a čím je blíž, tím víc', () => {
    const far = clearPitch([house], 0, 0, 0);
    const near = clearPitch([{ ...house, z: 6 }], 0, 0, 0);
    expect(far).toBeGreaterThan(25);
    expect(near).toBeGreaterThan(far);
  });

  test('střecha těsně před autem se do popředí nevejde, ale kameru nezvedne až k plánu', () => {
    const low = { ...house, h: 1.8 };
    expect(openPitch([low], 0, 0, 0)).toBeGreaterThan(clearPitch([low], 0, 0, 0));
    expect(openPitch([{ ...house, z: 5, h: 20 }], 0, 0, 0)).toBeLessThan(40);
    expect(openPitch([{ ...low, isTree: true }], 0, 0, 0)).toBe(0);
  });

  test('počítá s natočením kamery i domu', () => {
    expect(clearPitch([{ ...house, x: 9 }], 0, 0, 40)).toBeGreaterThan(0);
    const long = { ...house, x: 6, w: 14, d: 1 };
    expect(clearPitch([long], 0, 0, 0)).toBeGreaterThan(0);
    expect(clearPitch([{ ...long, rotation: Math.PI / 2 }], 0, 0, 0)).toBe(0);
  });

  test('nízký úhel hledí k obzoru, vysoký na cíl', () => {
    expect(lowAngle(0).tilt).toBeGreaterThan(5);
    expect(lowAngle(80)).toMatchObject({ pitch: 60, tilt: 0 });
  });

  test('na žádném políčku nezakryje auto dům ani strom', () => {
    const obstacles = obstaclesOf(buildCity());
    const layout = layoutOf(boardFor(content));
    const hidden = Object.keys(layout).flatMap((id) => {
      const node = id as keyof typeof layout;
      return Array.from({ length: 8 }, (_, seat) => {
        const pose = stallPose(layout, node, seat);
        const clear = clearPitch(obstacles, pose.x, pose.z, 0);
        return clear > lowAngle(clear).pitch ? `${id}/${seat} ${clear.toFixed(0)}°` : '';
      }).filter(Boolean);
    });
    expect(hidden).toEqual([]);
  });

  test('stožár větrné turbíny nestojí mezi kamerou a středem políčka', () => {
    const nodes = Object.values(layoutOf(boardFor(content)));
    for (const [x, z] of TURBINES) {
      const inFront = nodes.filter((node) => z > node.z && z - node.z < CAMERA_REACH);
      for (const node of inFront) {
        expect(Math.abs(node.x - x), `${node.id} × ${x}, ${z}`).toBeGreaterThan(3);
      }
    }
  });
});
