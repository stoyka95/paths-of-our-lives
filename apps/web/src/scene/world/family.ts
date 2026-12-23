import type { PetId } from '@paths/engine';
import { ExtrudeGeometry, Shape } from 'three';
import type { Kit, Paint } from '../kit/Kit.ts';
import { FAMILY_LOOK } from '../palette.ts';
import { drawPet } from '../vehicles/pets.ts';
import { type Building, door, hedge, onSide, pane } from './buildings.ts';

// Porodnice a útulek: jediná místa na mapě, kde přibývá rodina. Hráč je musí poznat
// už z pohledu za autem, proto mají nad střechou velký svítící znak.

const { coral, coralGlow, teal, tealGlow, white, paving, wood, darkWood, rail } = FAMILY_LOOK;
const GLASS: Paint = { color: '#8fb0c0', glow: 0.8 };
const LAWN = '#86ad5e';
/** Zvíře v autě je vysoké asi 0,2; ve výběhu stojí vedle lidí a plotu. */
const YARD_SCALE = 4.2;
const SIGN_DEPTH = 0.16;

const extruded = (shape: Shape) =>
  new ExtrudeGeometry(shape, { depth: SIGN_DEPTH, bevelEnabled: false, curveSegments: 7 });

function heart(size: number): Shape {
  const u = (value: number) => value * size;
  return new Shape()
    .moveTo(0, u(-0.9))
    .bezierCurveTo(u(-0.5), u(-0.5), u(-1), u(-0.1), u(-1), u(0.38))
    .bezierCurveTo(u(-1), u(1), u(-0.2), u(1.05), 0, u(0.45))
    .bezierCurveTo(u(0.2), u(1.05), u(1), u(1), u(1), u(0.38))
    .bezierCurveTo(u(1), u(-0.1), u(0.5), u(-0.5), 0, u(-0.9));
}

const circle = (x: number, y: number, r: number) => new Shape().absarc(x, y, r, 0, Math.PI * 2);

const paw = (size: number): Shape[] => [
  circle(0, -0.32 * size, 0.52 * size),
  circle(-0.78 * size, 0.14 * size, 0.24 * size),
  circle(-0.29 * size, 0.6 * size, 0.27 * size),
  circle(0.29 * size, 0.6 * size, 0.27 * size),
  circle(0.78 * size, 0.14 * size, 0.24 * size),
];

/** Kulatý štít na dvou sloupcích; znak je z obou stran, aby ho bylo vidět i ze silnice za ním. */
function roofSign(kit: Kit, y: number, shapes: readonly Shape[], board: string, mark: Paint): void {
  for (const x of [-0.6, 0.6]) kit.box(x, y, 0, 0.12, 0.7, 0.12, rail, { bevel: 0 });
  kit.at(0, y + 1.75, 0, 0, () => {
    kit.tilt(0, 0, 0, 'x', Math.PI / 2, () => kit.cylinder(0, -0.14, 0, 1.5, 1.5, 0.28, 28, board));
    for (const turn of [0, Math.PI]) {
      kit.at(0, 0, 0, turn, () => {
        for (const shape of shapes) {
          const solid = extruded(shape);
          solid.translate(0, 0, 0.1);
          kit.shape(solid, mark);
        }
      });
    }
  });
}

/** Tři patra světlé omítky s korálovým pruhem, prosklený vchod a zahrada s kočárky. */
export const clinic: Building = {
  w: 13,
  d: 9,
  h: 7.4,
  draw: (kit) => {
    kit.box(0, 0, 0, 12.6, 0.07, 8.6, paving, { bevel: 0 });
    kit.box(-1.4, 0.07, -1.7, 8.4, 3.1, 3.8, { color: white, surface: 'plaster' }, { bevel: 0.1 });
    kit.box(-1.4, 3.17, -1.7, 8.7, 0.16, 4.1, coral, { bevel: 0.04 });
    kit.box(4.3, 0.07, -1.5, 3.2, 2.1, 4.2, { color: white, surface: 'plaster' }, { bevel: 0.1 });
    kit.box(4.3, 2.17, -1.5, 3.5, 0.14, 4.5, coral, { bevel: 0.04 });
    kit.at(-1.4, 0.07, -1.7, 0, () => {
      for (const side of [0, 1, 2, 3] as const) {
        onSide(kit, side, 8.4, 3.8, (length) => {
          const count = Math.floor((length - 0.5) / 0.82);
          for (let floor = 0; floor < 3; floor++) {
            for (let i = 0; i < count; i++) {
              const x = (i - (count - 1) / 2) * 0.82;
              // V přízemí uprostřed průčelí je vchod.
              if (side === 0 && floor === 0 && Math.abs(x) < 1.4) continue;
              pane(kit, x, 0.3 + floor, 0.56, 0.62, GLASS);
            }
          }
        });
      }
    });
    kit.box(-1.4, 0.07, 0.7, 2.6, 1.05, 1.1, { color: '#a9c4d0', glow: 0.9 }, { bevel: 0.03 });
    kit.box(-1.4, 1.12, 0.95, 3.4, 0.16, 1.9, coral, { bevel: 0.05 });
    for (const x of [-2.9, 0.1]) kit.box(x, 0.07, 1.75, 0.1, 1.05, 0.1, white, { bevel: 0 });
    kit.at(-1.4, 3.33, -0.4, 0, () =>
      roofSign(kit, 0, [heart(1.02)], white, { color: coralGlow, surface: 'lamp' }),
    );
    kit.box(4.2, 0.07, 2.4, 3.6, 0.06, 2.8, LAWN, { bevel: 0 });
    hedge(kit, 4.2, 3.85, 3.7, 0.3);
    hedge(kit, 6, 2.4, 0.3, 2.8);
    for (const [x, z, color] of [
      [3.3, 2.1, coral],
      [4.6, 2.9, '#5f8fb8'],
    ] as const) {
      kit.at(x, 0.13, z, 0.5, () => pram(kit, color));
    }
    for (const [x, color] of [
      [-3.3, coral],
      [-3.05, '#f3c14b'],
      [-3.5, '#6fa8d6'],
    ] as const) {
      const height = 1.7 + (x + 3.5) * 0.9;
      kit.cylinder(-3.2, 0.07, 1.9, 0.012, 0.012, height, 3, rail);
      kit.ball(x, height, 1.9, 0.2, color, { segments: 8, rings: 6 });
    }
  },
};

function pram(kit: Kit, color: string): void {
  kit.box(0, 0.24, 0, 0.36, 0.22, 0.62, color, { bevel: 0.05 });
  kit.ball(0, 0.44, 0.13, 0.2, color, { segments: 8, rings: 4, from: 0.5 });
  kit.tilt(0, 0.5, -0.42, 'x', 0.5, () => kit.box(0, 0, 0, 0.32, 0.04, 0.2, rail, { bevel: 0 }));
  for (const x of [-0.18, 0.18]) {
    for (const z of [-0.22, 0.22]) {
      kit.tilt(x, 0.12, z, 'z', Math.PI / 2, () =>
        kit.cylinder(0, 0, 0, 0.12, 0.12, 0.03, 8, rail),
      );
    }
  }
}

const YARD: readonly (readonly [PetId, x: number, z: number, turn: number, look: number])[] = [
  ['dog', -4.4, 2.4, 0.6, 0],
  ['dog', -3.2, 3.2, -0.9, 1],
  ['cat', 0.5, 2.5, 2.6, 0],
  ['cat', 1.5, 3.2, 0.4, 3],
  ['turtle', 4.2, 3.2, 1.2, 0],
  ['turtle', 5.2, 2.5, -0.5, 1],
];

/** Nízký dřevěný dům s tyrkysovou střechou a tři ohrazené výběhy: psi, kočky a želvy. */
export const shelter: Building = {
  w: 13.4,
  d: 9.4,
  h: 6,
  draw: (kit) => {
    kit.box(0, 0, 0, 13, 0.06, 9, paving, { bevel: 0 });
    const wall: Paint = { color: wood, surface: 'planks' };
    kit.box(0, 0.06, -2.1, 11.6, 1.7, 3.6, wall, { bevel: 0.05 });
    kit.gable(0, 1.76, -2.1, 11.6, 1.25, 3.6, { color: teal, surface: 'metal' }, wall, {
      overhang: 0.35,
    });
    kit.at(0, 0.06, -2.1, 0, () => {
      onSide(kit, 0, 11.6, 3.6, () => {
        for (const x of [-4.6, -3.4, 3.4, 4.6]) pane(kit, x, 0.55, 0.8, 0.7, GLASS);
        for (const x of [-1.75, 1.75]) pane(kit, x, 0.35, 0.9, 0.95, GLASS);
      });
    });
    kit.at(0, 0.06, -0.3, 0, () => door(kit, 0, teal));
    kit.box(0, 1.5, 0.2, 2.6, 0.12, 1.3, tealGlow, { bevel: 0.03 });
    kit.at(0, 2.5, -1.1, 0, () =>
      roofSign(kit, 0, paw(1.02), white, { color: tealGlow, surface: 'lamp' }),
    );
    for (const [x, color] of [
      [-4, LAWN],
      [0.9, '#d9c79a'],
      [4.6, LAWN],
    ] as const) {
      kit.box(x, 0.06, 2.6, x === 0.9 ? 3.4 : 3.8, 0.05, 3, color, { bevel: 0 });
    }
    for (const x of [-5.95, -1.95, 2.65, 6.4]) fence(kit, x, 2.6, 0.06, 3.1);
    for (const [x, w] of [
      [-3.95, 4],
      [0.35, 4.6],
      [4.5, 3.8],
    ] as const) {
      fence(kit, x, 4.15, w, 0.06);
    }
    // Bouda, škrabadlo a kámen na slunění.
    kit.box(-5, 0.11, 1.5, 0.9, 0.55, 0.8, wall, { bevel: 0.02 });
    kit.gable(-5, 0.66, 1.5, 0.9, 0.4, 0.8, teal, wall);
    kit.box(-5, 0.16, 1.91, 0.34, 0.38, 0.04, darkWood, { bevel: 0 });
    kit.cylinder(-0.6, 0.11, 2.2, 0.1, 0.1, 1.2, 8, wood);
    for (const [y, r] of [
      [0.6, 0.34],
      [1.3, 0.28],
    ] as const) {
      kit.cylinder(-0.6, y, 2.2, r, r, 0.08, 10, tealGlow);
    }
    kit.ball(4.7, 0.05, 1.7, 0.42, '#b9bdb6', { segments: 8, rings: 4 });
    for (const [id, x, z, turn, look] of YARD) {
      kit.at(x, 0.11, z, turn + Math.PI, () => drawPet(kit, id, look), YARD_SCALE);
    }
  },
};

function fence(kit: Kit, x: number, z: number, w: number, d: number): void {
  const length = Math.max(w, d);
  const posts = Math.round(length / 0.95);
  for (let i = 0; i <= posts; i++) {
    const along = (i / posts - 0.5) * length;
    kit.box(x + (w > d ? along : 0), 0.06, z + (w > d ? 0 : along), 0.08, 0.62, 0.08, white, {
      bevel: 0,
    });
  }
  for (const y of [0.24, 0.5]) kit.box(x, y, z, w, 0.07, d, white, { bevel: 0 });
}
