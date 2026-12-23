import type { VehicleKind } from '@paths/engine';
import { type BufferGeometry, ExtrudeGeometry, Shape } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, mixHex, type Paint } from '../kit/Kit.ts';
import { CAR_LIGHTS } from '../palette.ts';
import type { Passenger } from '../stage/store.ts';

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

export const VEHICLES: Readonly<Record<VehicleKind, VehicleSpec>> = {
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

const SKIN = ['#f0c8a4', '#c98f68', '#8a5a3c', '#e8b48c', '#a8714b'] as const;
const HAIR = ['#4a3528', '#2c2522', '#b9803f', '#7a4a2f', '#d9c08a'] as const;
const CLOTHES = ['#f4efe4', '#e6b84c', '#3f8f98', '#d9604f', '#7d9c5a', '#9a7fc4'] as const;
const FUR = ['#b9834f', '#6b5444', '#e8dcc6', '#4b4a4d'] as const;
const EYES = '#2a2420';
/** Účesy a pokrývky hlavy se střídají, aby si dvě posádky nebyly podobné. */
const STYLES = ['short', 'long', 'cap', 'bun', 'short', 'hat'] as const;

interface Person {
  size: number;
  skin: string;
  hair: string;
  clothes: string;
  style: (typeof STYLES)[number];
  isDriving: boolean;
}

/** Sedící postava čelem k -z: tvář, ruce a účes. */
function figure(kit: Kit, { size, skin, hair, clothes, style, isDriving }: Person): void {
  const u = (value: number) => value * size;
  kit.cylinder(0, 0, 0, u(0.075), u(0.05), u(0.15), 8, clothes);
  // Řidič drží volant, ostatní mají ruce v klíně.
  const [reach, lift] = isDriving ? [0.1, 0.07] : [0.06, 0.03];
  for (const side of [-1, 1]) {
    kit.box(side * u(0.07), u(lift), u(-reach / 2), u(0.032), u(0.036), u(reach), clothes, {
      bevel: 0,
    });
    kit.ball(side * u(0.066), u(lift + 0.018), u(-reach), u(0.02), skin, { segments: 5, rings: 3 });
  }
  const head = u(0.205);
  const r = u(0.064);
  kit.ball(0, head, 0, r, skin, { segments: 9, rings: 6 });
  for (const side of [-1, 1]) {
    kit.box(side * r * 0.38, head + r * 0.02, -r * 0.9, r * 0.2, r * 0.3, r * 0.12, EYES, {
      bevel: 0,
    });
  }
  kit.box(0, head - r * 0.14, -r * 1.02, r * 0.2, r * 0.18, r * 0.16, skin, { bevel: 0 });
  kit.ball(0, head + u(0.013), u(0.012), u(0.069), hair, { segments: 9, rings: 4, from: 0.46 });
  if (style === 'long')
    kit.ball(0, head - u(0.025), u(0.035), u(0.06), hair, { segments: 7, rings: 4 });
  if (style === 'bun')
    kit.ball(0, head + u(0.07), u(0.03), u(0.03), hair, { segments: 6, rings: 4 });
  if (style === 'cap') {
    kit.ball(0, head + u(0.017), u(0.004), u(0.073), clothes, {
      segments: 9,
      rings: 3,
      from: 0.52,
    });
    kit.box(0, head + u(0.02), u(-0.085), u(0.08), u(0.01), u(0.06), clothes, { bevel: 0 });
  }
  if (style === 'hat') {
    kit.cylinder(0, head + u(0.03), 0, u(0.105), u(0.1), u(0.01), 10, '#ecd9ae');
    kit.cylinder(0, head + u(0.04), 0, u(0.066), u(0.055), u(0.045), 9, '#ecd9ae');
  }
}

function pet(kit: Kit, fur: string): void {
  kit.ball(0, 0.06, 0.02, 0.06, fur, { segments: 7, rings: 4 });
  kit.ball(0, 0.145, -0.03, 0.05, fur, { segments: 7, rings: 4 });
  for (const x of [-0.032, 0.032]) kit.box(x, 0.17, -0.025, 0.022, 0.05, 0.02, fur, { bevel: 0 });
}

const at = <T>(items: readonly T[], i: number): T => items[i % items.length] as T;

/** Řidič a cestující jako jedna geometrie; vzhled plyne z místa hráče, takže se nemění. */
export function crewGeometry(
  kind: VehicleKind,
  seat: number,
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
      if (who === 'PET') pet(kit, at(FUR, k));
      else
        figure(kit, {
          size: who === 'CHILD' ? 0.95 : 1.28,
          skin: at(SKIN, k),
          hair: at(HAIR, k + 2),
          clothes: at(CLOTHES, k + seat),
          style: at(STYLES, seat + i * 2),
          isDriving: i === 0,
        });
    });
  });
  return kit.build();
}
