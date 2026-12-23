import type { Avatar, AvatarLook, VehicleKind } from '@paths/engine';
import { type BufferGeometry, ExtrudeGeometry, Shape } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, mixHex, type Paint } from '../kit/Kit.ts';
import { CAR_LIGHTS } from '../palette.ts';
import type { Passenger } from '../stage/store.ts';
import { drawFigure } from './figures.ts';
import { drawPet } from './pets.ts';

type Point = readonly [z: number, y: number];

interface Wheel {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface VehicleSpec {
  wheels: readonly Wheel[];
  /** Místa pro figurky; první je řidič. */
  seats: readonly (readonly [x: number, y: number, z: number])[];
  label: readonly [number, number, number];
  /** Otevřená kabina: podlaha, šířka, zadní konec a řady sedadel. */
  cabin?: { y: number; width: number; to: number; rows: readonly number[] };
  draw: (kit: Kit, color: string) => void;
}

const INTERIOR = '#39434f';
const CHROME = '#e9edf0';
const GLASS = { color: '#86a5b8', top: '#cfe2ec' } as const;
const LAMP: Paint = { color: CAR_LIGHTS.front, surface: 'lamp' };
const REAR: Paint = { color: CAR_LIGHTS.rear, surface: 'lamp' };
const lacquer = (color: string): Paint => ({ color, surface: 'gloss' });
const TIRE = '#2b323b';

/** Karoserie: boční obrys (předek v -z) vytažený do šířky, hrany zaoblené. */
function hull(points: readonly Point[], width: number, bevel: number): BufferGeometry {
  const shape = new Shape();
  points.forEach(([z, y], i) => {
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    steps: 1,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  geometry.rotateY(-Math.PI / 2);
  return toCreasedNormals(geometry, 0.62);
}

/** Oblouk nad kolem jako výřez ve spodní hraně obrysu. */
function arch(z: number, y: number, r: number): Point[] {
  return Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 6) * Math.PI;
    return [z + Math.cos(angle) * r, y + Math.sin(angle) * r] as const;
  });
}

function windshield(kit: Kit, z: number, y: number, w: number, h: number, lean: number): void {
  const p = [-w / 2, w / 2] as const;
  kit.quad(
    [p[0], y, z],
    [p[1], y, z],
    [p[1] * 0.9, y + h, z + lean],
    [p[0] * 0.9, y + h, z + lean],
    GLASS,
  );
  kit.quad(
    [p[1], y, z],
    [p[0], y, z],
    [p[0] * 0.9, y + h, z + lean],
    [p[1] * 0.9, y + h, z + lean],
    GLASS,
  );
  kit.box(0, y + h, z + lean, w * 0.92, 0.025, 0.03, CHROME, { bevel: 0 });
  for (const side of p) {
    kit.quad(
      [side - 0.014, y, z - 0.004],
      [side + 0.014, y, z - 0.004],
      [side * 0.9 + 0.014, y + h, z + lean - 0.004],
      [side * 0.9 - 0.014, y + h, z + lean - 0.004],
      CHROME,
    );
    kit.quad(
      [side + 0.014, y, z - 0.006],
      [side - 0.014, y, z - 0.006],
      [side * 0.9 - 0.014, y + h, z + lean - 0.006],
      [side * 0.9 + 0.014, y + h, z + lean - 0.006],
      CHROME,
    );
  }
}

function lights(kit: Kit, front: number, rear: number, y: number, x: number, rearY = y): void {
  for (const side of [-x, x]) {
    kit.ball(side, y, front, 0.058, LAMP, { segments: 8, rings: 4 });
    kit.box(side, rearY - 0.03, rear, 0.1, 0.06, 0.03, REAR, { bevel: 0.01 });
  }
}

/** Otevřená kabina: tmavá podlaha, sedačky a zvýšený lem v barvě vozu. */
function cabin(kit: Kit, color: string, from: number, to: number, y: number, w: number): void {
  const middle = (from + to) / 2;
  kit.box(0, y - 0.05, middle, w, 0.06, to - from, INTERIOR, { bevel: 0.01 });
  for (const side of [-1, 1]) {
    kit.box(side * (w / 2 + 0.018), y - 0.04, middle, 0.045, 0.1, to - from + 0.04, color, {
      bevel: 0.018,
    });
  }
  kit.box(0, y - 0.04, to + 0.015, w + 0.06, 0.1, 0.05, color, { bevel: 0.018 });
}

/**
 * Karoserie se kreslí v původních mírách a pak se zúží a protáhne: skutečné auto je víc
 * než dvakrát delší, než je široké. Víc se na parkovací místo nevejde.
 */
export const SLIM = { x: 0.88, z: 1.06 } as const;

const seatGrid = (y: number, rows: readonly number[], x = 0.15) =>
  rows.flatMap((z) => [
    [-x * SLIM.x, y, z * SLIM.z] as const,
    [x * SLIM.x, y, z * SLIM.z] as const,
  ]);

const pair = (from: number, to: number, half: number, radius: number): Wheel[] => {
  const [front, rear, x] = [from * SLIM.z, to * SLIM.z, half * SLIM.x];
  return [
    { name: 'Wheel_FL', x: -x, z: front, radius },
    { name: 'Wheel_FR', x, z: front, radius },
    { name: 'Wheel_RL', x: -x, z: rear, radius },
    { name: 'Wheel_RR', x, z: rear, radius },
  ];
};

const ROWS = {
  ev: [-0.12, 0.08, 0.28, 0.47],
  wagon: [-0.14, 0.04, 0.22, 0.4],
  van: [-0.32, -0.1, 0.12, 0.34],
  coupe: [0.02, 0.19, 0.36, 0.52],
} as const;

type FirstKind = 'ev' | 'wagon' | 'van' | 'coupe' | 'scooter';

const FIRST: Readonly<Record<FirstKind, VehicleSpec>> = {
  ev: {
    wheels: pair(-0.41, 0.41, 0.32, 0.142),
    seats: seatGrid(0.35, ROWS.ev),
    cabin: { y: 0.38, width: 0.56, to: 0.57, rows: ROWS.ev },
    label: [0, 0.95, 0],
    draw: (kit, color) => {
      const outline: Point[] = [
        [0.62, 0.12],
        ...arch(0.41, 0.12, 0.155),
        [0.2, 0.1],
        [-0.2, 0.1],
        ...arch(-0.41, 0.12, 0.155),
        [-0.61, 0.12],
        [-0.65, 0.2],
        [-0.62, 0.28],
        [-0.5, 0.34],
        [-0.3, 0.385],
        [0.55, 0.385],
        [0.63, 0.34],
        [0.65, 0.22],
      ];
      kit.shape(hull(outline, 0.73, 0.055), lacquer(color));
      kit.box(0, 0.09, 0, 0.56, 0.16, 1.1, TIRE, { bevel: 0 });
      cabin(kit, color, -0.2, 0.57, 0.38, 0.56);
      windshield(kit, -0.27, 0.38, 0.6, 0.2, 0.11);
      lights(kit, -0.615, 0.65, 0.235, 0.24, 0.29);
      kit.box(0, 0.16, -0.652, 0.34, 0.05, 0.02, mixHex(color, '#ffffff', 0.55), { bevel: 0 });
    },
  },
  wagon: {
    wheels: pair(-0.42, 0.42, 0.32, 0.146),
    seats: seatGrid(0.36, ROWS.wagon),
    cabin: { y: 0.395, width: 0.56, to: 0.47, rows: ROWS.wagon },
    label: [0, 1, 0],
    draw: (kit, color) => {
      const outline: Point[] = [
        [0.63, 0.12],
        ...arch(0.42, 0.125, 0.16),
        [0.2, 0.1],
        [-0.2, 0.1],
        ...arch(-0.42, 0.125, 0.16),
        [-0.62, 0.12],
        [-0.65, 0.17],
        [-0.65, 0.31],
        [-0.6, 0.37],
        [-0.32, 0.4],
        [0.6, 0.4],
        [0.65, 0.34],
      ];
      kit.shape(hull(outline, 0.74, 0.04), lacquer(color));
      kit.box(0, 0.09, 0, 0.56, 0.16, 1.1, TIRE, { bevel: 0 });
      // Dřevěný pruh po bocích a zavazadla vzadu
      for (const side of [-1, 1])
        kit.box(side * 0.367, 0.23, 0.02, 0.014, 0.085, 0.5, '#c99a63', { bevel: 0 });
      cabin(kit, color, -0.22, 0.47, 0.395, 0.56);
      windshield(kit, -0.29, 0.39, 0.62, 0.22, 0.08);
      kit.box(-0.13, 0.39, 0.56, 0.24, 0.17, 0.11, '#a9714b', { bevel: 0.02 });
      kit.box(0.14, 0.39, 0.56, 0.22, 0.12, 0.11, '#6fa3a8', { bevel: 0.02 });
      lights(kit, -0.645, 0.655, 0.26, 0.25);
      kit.box(0, 0.15, -0.655, 0.36, 0.09, 0.02, CHROME, { bevel: 0 });
    },
  },
  van: {
    wheels: pair(-0.4, 0.4, 0.32, 0.146),
    seats: seatGrid(0.42, ROWS.van),
    cabin: { y: 0.455, width: 0.58, to: 0.54, rows: ROWS.van },
    label: [0, 1.08, 0],
    draw: (kit, color) => {
      const outline: Point[] = [
        [0.62, 0.12],
        ...arch(0.4, 0.125, 0.16),
        [0.2, 0.1],
        [-0.2, 0.1],
        ...arch(-0.4, 0.125, 0.16),
        [-0.6, 0.12],
        [-0.65, 0.18],
        [-0.645, 0.34],
        [-0.6, 0.46],
        [0.6, 0.46],
        [0.65, 0.4],
        [0.65, 0.2],
      ];
      kit.shape(hull(outline, 0.75, 0.06), lacquer(color));
      kit.box(0, 0.09, 0, 0.56, 0.2, 1.1, TIRE, { bevel: 0 });
      for (const side of [-1, 1])
        kit.box(side * 0.371, 0.335, 0, 0.014, 0.07, 1.06, '#ffffff', { bevel: 0 });
      cabin(kit, '#ffffff', -0.46, 0.54, 0.455, 0.58);
      windshield(kit, -0.55, 0.45, 0.66, 0.23, 0.07);
      lights(kit, -0.645, 0.655, 0.25, 0.26, 0.32);
      kit.ball(0, 0.3, -0.63, 0.07, CHROME, { segments: 10, rings: 4, squash: 1 });
    },
  },
  coupe: {
    wheels: pair(-0.42, 0.42, 0.32, 0.142),
    seats: seatGrid(0.29, ROWS.coupe, 0.14),
    cabin: { y: 0.325, width: 0.52, to: 0.6, rows: ROWS.coupe },
    label: [0, 0.9, 0],
    draw: (kit, color) => {
      const outline: Point[] = [
        [0.63, 0.13],
        ...arch(0.42, 0.12, 0.155),
        [0.2, 0.085],
        [-0.2, 0.085],
        ...arch(-0.42, 0.12, 0.155),
        [-0.61, 0.1],
        [-0.65, 0.15],
        [-0.6, 0.23],
        [-0.42, 0.295],
        [-0.12, 0.325],
        [0.45, 0.325],
        [0.62, 0.345],
        [0.65, 0.29],
      ];
      kit.shape(hull(outline, 0.74, 0.06), lacquer(color));
      kit.box(0, 0.08, 0, 0.56, 0.14, 1.1, TIRE, { bevel: 0 });
      cabin(kit, color, -0.06, 0.6, 0.325, 0.52);
      windshield(kit, -0.13, 0.32, 0.58, 0.16, 0.15);
      for (const x of [-0.07, 0.07])
        kit.box(x, 0.3, -0.36, 0.055, 0.012, 0.42, '#ffffff', { bevel: 0 });
      kit.box(0, 0.42, 0.6, 0.62, 0.03, 0.12, color, { bevel: 0.012 });
      for (const x of [-0.22, 0.22]) kit.box(x, 0.33, 0.6, 0.03, 0.1, 0.06, color, { bevel: 0 });
      lights(kit, -0.6, 0.655, 0.2, 0.25, 0.27);
    },
  },
  scooter: {
    wheels: [
      { name: 'Wheel_F', x: -0.17, z: -0.45, radius: 0.12 },
      { name: 'Wheel_R', x: -0.17, z: 0.1, radius: 0.12 },
      { name: 'Wheel_SL', x: 0.02, z: 0.48, radius: 0.1 },
      { name: 'Wheel_SR', x: 0.35, z: 0.12, radius: 0.1 },
    ],
    seats: [
      [-0.17, 0.4, -0.05],
      [-0.17, 0.4, 0.14],
      [0.17, 0.27, -0.18],
      [0.17, 0.27, 0.02],
      [0.17, 0.27, 0.2],
      [-0.12, 0.27, 0.42],
      [0.06, 0.27, 0.42],
      [0.17, 0.27, 0.56],
    ],
    label: [0, 0.95, 0],
    draw: (kit, color) => {
      const x = -0.17;
      // Skútr
      kit.box(x, 0.14, -0.14, 0.18, 0.05, 0.36, color, { bevel: 0.02 });
      kit.box(x, 0.16, 0.09, 0.2, 0.2, 0.36, lacquer(color), { bevel: 0.07 });
      kit.box(x, 0.36, 0.07, 0.17, 0.05, 0.36, '#6b4a3a', { bevel: 0.02 });
      kit.tilt(x, 0.16, -0.36, 'x', 0.28, () => {
        kit.box(0, 0, 0, 0.24, 0.32, 0.05, lacquer(color), { bevel: 0.02 });
        kit.box(0, 0.3, 0, 0.05, 0.12, 0.05, CHROME, { bevel: 0 });
        kit.box(0, 0.4, 0, 0.34, 0.035, 0.035, CHROME, { bevel: 0 });
        kit.ball(0, 0.36, -0.05, 0.055, LAMP, { segments: 8, rings: 4 });
      });
      kit.box(x, 0.14, -0.45, 0.13, 0.11, 0.2, lacquer(color), { bevel: 0.04 });
      // Vozík pro cestující
      kit.shape(
        hull(
          [
            [0.62, 0.13],
            [0.64, 0.24],
            [0.6, 0.3],
            [-0.26, 0.3],
            [-0.42, 0.24],
            [-0.4, 0.14],
            [-0.3, 0.1],
            [0.55, 0.1],
          ],
          0.34,
          0.05,
        ).translate(0.17, 0, 0),
        '#ffffff',
      );
      kit.box(0.17, 0.27, 0.2, 0.24, 0.035, 0.76, INTERIOR, { bevel: 0.01 });
      kit.box(0.17, 0.2, 0.12, 0.352, 0.045, 0.92, color, { bevel: 0 });
      kit.box(-0.08, 0.1, 0.44, 0.34, 0.18, 0.3, '#ffffff', { bevel: 0.05 });
      kit.box(-0.08, 0.27, 0.44, 0.26, 0.02, 0.22, INTERIOR, { bevel: 0 });
      kit.box(x, 0.24, 0.6, 0.12, 0.05, 0.03, REAR, { bevel: 0 });
    },
  },
};

/** Řady novějších aut; děti a zvířata od druhé řady jsou menší, proto sedí blíž u sebe. */
const NEW_ROWS = {
  sport: [-0.09, 0.075, 0.23, 0.38],
  muscle: [0.065, 0.225, 0.37, 0.505],
  offroad: [-0.125, 0.06, 0.235, 0.41],
  pickup: [-0.17, 0.005, 0.25, 0.425],
  mini: [-0.13, 0.05, 0.22, 0.385],
  limo: [-0.04, 0.12, 0.255, 0.387],
} as const;

const CLASSIC_REAR = [0.15, 0.295, 0.435] as const;

/** Novější auta mají vlastní model v souboru; než se načte, zastoupí ho nejpodobnější starší. */
export const VEHICLES: Readonly<Record<VehicleKind, VehicleSpec>> = {
  ...FIRST,
  sport: {
    ...FIRST.coupe,
    wheels: pair(-0.43, 0.415, 0.314, 0.145),
    seats: seatGrid(0.25, NEW_ROWS.sport, 0.14),
    cabin: { y: 0.29, width: 0.5, to: 0.46, rows: NEW_ROWS.sport },
    label: [0, 0.9, 0],
  },
  muscle: {
    ...FIRST.coupe,
    wheels: pair(-0.44, 0.4, 0.314, 0.148),
    seats: seatGrid(0.29, NEW_ROWS.muscle, 0.14),
    cabin: { y: 0.325, width: 0.52, to: 0.58, rows: NEW_ROWS.muscle },
    label: [0, 0.94, 0],
  },
  offroad: {
    ...FIRST.wagon,
    wheels: pair(-0.42, 0.42, 0.307, 0.156),
    seats: seatGrid(0.385, NEW_ROWS.offroad),
    cabin: { y: 0.42, width: 0.54, to: 0.56, rows: NEW_ROWS.offroad },
    label: [0, 1.14, 0],
  },
  pickup: {
    ...FIRST.wagon,
    wheels: pair(-0.42, 0.42, 0.312, 0.15),
    seats: seatGrid(0.385, NEW_ROWS.pickup),
    cabin: { y: 0.42, width: 0.54, to: 0.6, rows: NEW_ROWS.pickup },
    label: [0, 1.08, 0],
  },
  mini: {
    ...FIRST.ev,
    wheels: pair(-0.455, 0.455, 0.32, 0.144),
    seats: seatGrid(0.38, NEW_ROWS.mini),
    cabin: { y: 0.42, width: 0.53, to: 0.54, rows: NEW_ROWS.mini },
    label: [0, 1, 0],
  },
  limo: {
    ...FIRST.coupe,
    wheels: pair(-0.45, 0.43, 0.32, 0.144),
    seats: seatGrid(0.29, NEW_ROWS.limo, 0.14),
    cabin: { y: 0.325, width: 0.52, to: 0.46, rows: NEW_ROWS.limo },
    label: [0, 0.94, 0],
  },
  classic: {
    ...FIRST.ev,
    wheels: pair(-0.44, 0.43, 0.325, 0.148),
    // Karoserie se dozadu zužuje, děti proto sedí blíž u sebe.
    seats: [...seatGrid(0.37, [-0.01], 0.135), ...seatGrid(0.37, CLASSIC_REAR, 0.112)],
    cabin: { y: 0.405, width: 0.45, to: 0.52, rows: [-0.01, ...CLASSIC_REAR] },
    label: [0, 1, 0],
  },
};

export function wheelGeometry(radius: number): BufferGeometry {
  const kit = new Kit({ shadeGround: false });
  kit.tilt(-0.055, 0, 0, 'z', -Math.PI / 2, () => {
    kit.cylinder(0, 0, 0, radius, radius, 0.11, 14, TIRE);
    kit.cylinder(0, 0.11, 0, radius * 0.62, radius * 0.56, 0.012, 10, CHROME);
    kit.cylinder(0, 0.122, 0, radius * 0.2, radius * 0.2, 0.01, 6, '#8a96a1');
  });
  kit.tilt(0.055, 0, 0, 'z', Math.PI / 2, () => {
    kit.cylinder(0, 0.11, 0, radius * 0.62, radius * 0.56, 0.012, 10, CHROME);
    kit.triangle([0, 0.11, 0], [radius, 0.11, 0], [0, 0.11, radius], TIRE);
    for (let i = 0; i < 14; i++) {
      const [a, b] = [(i / 14) * Math.PI * 2, ((i + 1) / 14) * Math.PI * 2];
      kit.triangle(
        [0, 0.11, 0],
        [Math.sin(a) * radius, 0.11, Math.cos(a) * radius],
        [Math.sin(b) * radius, 0.11, Math.cos(b) * radius],
        TIRE,
      );
    }
  });
  return kit.build();
}

export function vehicleGeometry(kind: VehicleKind, color: string): BufferGeometry {
  const kit = new Kit({ shadeGround: false });
  VEHICLES[kind].draw(kit, color);
  const geometry = kit.build();
  return kind === 'scooter' ? geometry : geometry.scale(SLIM.x, 1, SLIM.z);
}

/** Rodina řidiče má podobnou pleť a vlasy, účesy se střídají. */
const PARTNERS: readonly Avatar[] = [
  { look: 'fringe', skin: 'light', hair: 'chestnut' },
  { look: 'crop', skin: 'olive', hair: 'black' },
  { look: 'hat', skin: 'honey', hair: 'brown' },
  { look: 'bun', skin: 'brown', hair: 'black' },
  { look: 'cap', skin: 'porcelain', hair: 'ginger' },
  { look: 'ponytail', skin: 'light', hair: 'blond' },
];
const CHILD_LOOKS: readonly AvatarLook[] = ['ponytail', 'cap', 'crop', 'braids', 'beanie', 'curls'];

const at = <T>(items: readonly T[], i: number): T => items[i % items.length] as T;

/** Řidič a cestující jako jedna geometrie; rodina plyne z řidiče a místa, takže se nemění. */
export function crewGeometry(
  kind: VehicleKind,
  seat: number,
  driver: Avatar,
  passengers: readonly Passenger[],
): BufferGeometry {
  const kit = new Kit({ shadeGround: false });
  const { seats, cabin: inside } = VEHICLES[kind];
  if (inside) {
    const [width, to] = [inside.width * SLIM.x, inside.to * SLIM.z];
    // Sedadla jen pro obsazené řady (nejméně dvě), zbytek kryje plachta. S rodinou řad přibývá.
    const used = Math.min(inside.rows.length, Math.max(2, Math.ceil((passengers.length + 1) / 2)));
    for (const z of inside.rows.slice(0, used)) {
      kit.box(0, inside.y, z * SLIM.z + 0.09, width - 0.05, 0.13, 0.05, '#e6d6b8', { bevel: 0.02 });
    }
    const from = (inside.rows[used - 1] ?? 0) * SLIM.z + 0.13;
    if (to - from > 0.08) {
      const middle = (from + to) / 2;
      kit.box(0, inside.y, middle, width, 0.06, to - from, '#cdbb98', {
        bevel: 0.025,
      });
    }
  }
  (['DRIVER', ...passengers] as const).slice(0, seats.length).forEach((who, i) => {
    const [x, y, z] = seats[i] ?? [0, 0, 0];
    const k = seat * 3 + i;
    kit.at(x, y, z, 0, () => {
      if (who !== 'DRIVER' && who !== 'PARTNER' && who !== 'CHILD') return drawPet(kit, who, k);
      const avatar: Avatar =
        who === 'DRIVER'
          ? driver
          : who === 'PARTNER'
            ? at(PARTNERS, seat)
            : {
                look: at(CHILD_LOOKS, k),
                skin: driver.skin,
                hair: i % 2 === 0 ? driver.hair : at(PARTNERS, seat).hair,
              };
      drawFigure({ skin: kit, hair: kit, rest: kit }, avatar, {
        size: who === 'CHILD' ? 0.95 : 1.28,
        isDriving: i === 0,
      });
    });
  });
  return kit.build();
}
