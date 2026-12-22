import { Kit, mixHex } from '../kit/Kit.ts';
import { seeded } from '../kit/random.ts';
import type { Pillar, PillarLevel } from '../stage/growth.ts';
import { onSide, pane, window } from './buildings.ts';

const STEEL = '#8b97a3';
const CONCRETE = '#cfcbc0';
const DIRT = '#c2a67e';
const CRANE = '#f0b429';
const WHITE = '#fbfbf8';
const GOLD = '#e9b949';
const GLASS = '#9fc3d6';

export interface Monument {
  x: number;
  z: number;
  /** Zabrané místo a konečná výška. */
  w: number;
  d: number;
  h: number;
  /** Jeřáb: poloha na staveništi a výška věže. */
  crane: readonly [x: number, z: number, h: number];
}

export const MONUMENTS: Readonly<Record<Pillar, Monument>> = {
  wealth: { x: 120, z: 24, w: 7.4, d: 7.4, h: 23, crane: [-3, 2.6, 20] },
  happiness: { x: 74, z: 151.5, w: 10.4, d: 5, h: 10.6, crane: [-4.6, -1.7, 11] },
  knowledge: { x: 38, z: 70, w: 8.4, d: 7, h: 6.4, crane: [3.5, -2.6, 8.5] },
};

const SIGN: Readonly<Record<Pillar, string>> = {
  wealth: '#1f7a4d',
  happiness: '#d8553c',
  knowledge: '#2f62b5',
};

/** Prázdná parcela s ohradou a cedulí v barvě pilíře. */
function lot(kit: Kit, { w, d }: Monument, color: string): void {
  kit.box(0, 0, 0, w, 0.05, d, DIRT, { bevel: 0 });
  for (const z of [-d / 2, d / 2]) {
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 6) {
      if (z > 0 && Math.abs(x) < 0.9) continue;
      kit.box(x, 0, z, 0.08, 0.6, 0.08, '#d9d4c7', { bevel: 0 });
    }
    const parts = z > 0 ? [-1, 1] : [0];
    for (const part of parts) {
      const span = part === 0 ? w : w / 2 - 1.2;
      kit.box(part * (w / 2 - span / 2), 0.4, z, span, 0.1, 0.04, CRANE, { bevel: 0 });
    }
  }
  for (const x of [-w / 2, w / 2]) kit.box(x, 0.4, 0, 0.04, 0.1, d, CRANE, { bevel: 0 });
  for (const x of [-0.55, 0.55])
    kit.box(x + 1.6, 0, d / 2 - 0.3, 0.07, 1.2, 0.07, '#8d7b68', { bevel: 0 });
  kit.box(1.6, 0.6, d / 2 - 0.3, 1.5, 0.85, 0.07, WHITE, { bevel: 0.02 });
  kit.box(1.6, 0.68, d / 2 - 0.25, 1.34, 0.69, 0.02, color, { bevel: 0 });
}

function materials(kit: Kit, x: number, z: number): void {
  for (let i = 0; i < 3; i++)
    kit.box(x, i * 0.14, z, 1.3 - i * 0.2, 0.13, 0.5, '#d2a56c', { bevel: 0 });
  kit.box(x + 1.1, 0, z + 0.1, 0.5, 0.36, 0.5, '#c98a6f', { bevel: 0 });
}

const TOWER_FLOOR = 0.92;
/** Poloměr věže: směrem vzhůru se zužuje do štíhlé špice. */
const towerAt = (y: number) => 2.55 - 1.05 * (y / 19) ** 1.6;

function tower(kit: Kit, level: PillarLevel): void {
  kit.cylinder(0, 0.04, 0, 3.2, 3.1, 0.3, 12, CONCRETE);
  if (level === 1) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      kit.box(Math.sin(angle) * 2, 0.3, Math.cos(angle) * 2, 0.26, 1.3, 0.26, CONCRETE, {
        bevel: 0,
      });
    }
    kit.box(0, 0.3, 0, 1.2, 1.9, 1.2, CONCRETE, { bevel: 0.03 });
    return;
  }
  const glazed = [0, 0, 6, 13, 20][level] ?? 0;
  const floors = [0, 0, 10, 17, 20][level] ?? 0;
  for (let i = 0; i < floors; i++) {
    const y = 0.34 + i * TOWER_FLOOR;
    const [r0, r1] = [towerAt(y), towerAt(y + TOWER_FLOOR)];
    if (i < glazed) {
      kit.cylinder(
        0,
        y,
        0,
        r0,
        r1,
        TOWER_FLOOR,
        16,
        { color: GLASS, top: '#dcebf2', glow: 0.35 + (i % 5) * 0.12 },
        null,
      );
      kit.cylinder(0, y + TOWER_FLOOR - 0.1, 0, r1 + 0.09, r1 + 0.09, 0.12, 16, WHITE);
    } else {
      for (let k = 0; k < 6; k++) {
        const angle = (k / 6) * Math.PI * 2;
        kit.box(
          Math.sin(angle) * (r0 - 0.2),
          y,
          Math.cos(angle) * (r0 - 0.2),
          0.14,
          TOWER_FLOOR,
          0.14,
          STEEL,
          { bevel: 0 },
        );
      }
      kit.cylinder(0, y + TOWER_FLOOR - 0.08, 0, r1, r1, 0.09, 12, CONCRETE);
    }
  }
  if (level < 4) return;
  const top = 0.34 + floors * TOWER_FLOOR;
  const r = towerAt(top);
  for (let k = 0; k < 8; k++) {
    kit.at(0, 0, 0, (k / 8) * Math.PI * 2, () =>
      kit.box(0, top, r - 0.05, 0.16, 1.5, 0.14, GOLD, { bevel: 0.03 }),
    );
  }
  kit.cylinder(0, top, 0, r * 0.72, r * 0.45, 1.3, 14, { color: GLASS, top: '#f2f8fb', glow: 0.3 });
  kit.cylinder(0, top + 1.3, 0, 0.12, 0.02, 2.4, 8, GOLD, null);
  // Vstupní hala a náměstí
  kit.box(0, 0.34, 2.7, 2.2, 1.05, 1.1, WHITE, { bevel: 0.05 });
  kit.at(0, 0, 3.26, 0, () =>
    pane(kit, 0, 0.4, 1.8, 0.8, { color: '#6d8ea3', top: '#cbe0ec', glow: 0.7 }),
  );
}

export const WHEEL = { y: 5.5, radius: 4.35, cabins: 12 } as const;
const CABINS = ['#d8553c', '#f0b429', '#3fa796', '#4a78c0'] as const;

function wheelBase(kit: Kit, level: PillarLevel): void {
  kit.box(0, 0.04, 0, 8.6, 0.16, 3.6, CONCRETE, { bevel: 0.03 });
  if (level === 1) {
    for (const x of [-2.4, 2.4]) {
      for (const z of [-0.9, 0.9]) kit.box(x, 0.2, z, 0.6, 0.5, 0.6, CONCRETE, { bevel: 0.03 });
    }
    return;
  }
  for (const z of [-0.85, 0.85]) {
    for (const side of [-1, 1]) {
      // Šikmá noha podpěry od paty ke středu kola.
      const [dx, dy] = [2.4, WHEEL.y - 0.2];
      kit.tilt(side * dx, 0.2, z, 'z', side * Math.atan2(dx, dy), () =>
        kit.box(0, 0, 0, 0.22, Math.hypot(dx, dy), 0.2, WHITE, { bevel: 0.03 }),
      );
    }
    kit.box(0, 2.2, z, 2.9, 0.12, 0.12, WHITE, { bevel: 0 });
  }
  kit.box(0, WHEEL.y - 0.14, 0, 0.28, 0.28, 2, GOLD, { bevel: 0.04 });
  if (level < 4) return;
  // Pokladna, nástupiště a vlaječky
  kit.box(3.3, 0.2, 1, 1.1, 1.1, 0.9, WHITE, { bevel: 0.04 });
  kit.frustum(3.3, 1.3, 1, [1.4, 1.2], [0.1, 0.1], 0.6, { color: '#d8553c', top: '#f08c6f' });
  kit.at(3.3, 0, 1.45, 0, () =>
    pane(kit, 0, 0.6, 0.6, 0.42, { color: '#3d4c5c', top: '#6f8aa0', glow: 0.6 }),
  );
  kit.box(0, 0.2, 1.1, 2.6, 0.28, 0.9, '#d9bd94', { bevel: 0.02 });
  for (const x of [-4.1, -2.8, 1.9, 4.1]) {
    kit.box(x, 0.2, 1.65, 0.05, 1.5, 0.05, STEEL, { bevel: 0 });
    kit.box(x + 0.2, 1.45, 1.65, 0.36, 0.22, 0.03, CABINS[Math.abs(Math.round(x)) % 4] ?? GOLD, {
      bevel: 0,
    });
  }
}

/** Otáčivá část kola: dvě obruče a paprsky. Střed je v počátku. */
export function wheelGeometry() {
  const kit = new Kit({ shadeGround: false });
  const { radius, cabins } = WHEEL;
  const steps = cabins * 2;
  for (const z of [-0.55, 0.55]) {
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const length = 2 * radius * Math.tan(Math.PI / steps) + 0.03;
      kit.tilt(0, 0, z, 'z', angle, () => {
        kit.box(0, radius - 0.08, 0, length, 0.14, 0.12, WHITE, { bevel: 0 });
        if (i % 2 === 0) kit.box(0, 0.1, 0, 0.07, radius - 0.15, 0.06, '#d9e0e4', { bevel: 0 });
      });
    }
  }
  for (let i = 0; i < cabins; i++) {
    kit.tilt(0, 0, 0, 'z', (i / cabins) * Math.PI * 2, () => {
      kit.box(0, radius - 0.06, 0, 0.08, 0.08, 1.1, GOLD, { bevel: 0 });
      kit.box(
        0,
        radius + 0.06,
        0.62,
        0.1,
        0.1,
        0.04,
        { color: '#ffe9ad', top: '#fff6d8', glow: 0.2 },
        { bevel: 0 },
      );
    });
  }
  return kit.build();
}

/** Kabinka visí pod závěsem v počátku. Je bílá, barvu dostane až instance. */
export function cabinGeometry() {
  const kit = new Kit({ shadeGround: false });
  kit.box(0, -0.86, 0, 0.72, 0.36, 0.66, WHITE, { bevel: 0.07 });
  for (const x of [-0.3, 0.3]) kit.box(x, -0.52, 0, 0.05, 0.4, 0.5, '#e8edf0', { bevel: 0 });
  kit.frustum(0, -0.14, 0, [0.8, 0.74], [0.2, 0.2], 0.18, WHITE);
  return kit.build();
}

export const CABIN_COLORS = CABINS;

const HALL = { w: 3.4, d: 3, h: 1.7 } as const;

function observatory(kit: Kit, level: PillarLevel): void {
  const x = -1.3;
  kit.cylinder(x, 0.04, 0, 2.6, 2.55, 0.26, 20, CONCRETE);
  if (level === 1) {
    kit.cylinder(x, 0.3, 0, 2.1, 2.1, 0.6, 20, '#d8cdb8');
    return;
  }
  const wall = level === 2 ? 1.3 : 2.5;
  kit.cylinder(x, 0.3, 0, 2.1, 2.1, wall, 24, { color: '#e9dfca', top: '#f7f1e2' });
  kit.cylinder(x, 0.3 + wall - 0.14, 0, 2.24, 2.24, 0.18, 24, WHITE);
  const random = seeded(12);
  const count = 10;
  if (level >= 3) {
    for (let i = 0; i < count; i++) {
      kit.at(x, 0, 0, (i / count) * Math.PI * 2, () =>
        kit.at(0, 0, 2.08, 0, () => {
          pane(kit, 0, 0.95, 0.62, 1.15, WHITE, 0.02);
          pane(kit, 0, 1.02, 0.48, 1.01, window(random), 0.035);
        }),
      );
    }
  }
  const base = 0.3 + wall;
  if (level === 3) {
    // Žebra kopule
    for (let i = 0; i < 6; i++) {
      kit.at(x, base, 0, (i / 6) * Math.PI, () => {
        for (let k = 0; k < 10; k++) {
          const angle = -Math.PI / 2 + ((k + 0.5) / 10) * Math.PI;
          kit.tilt(0, 0, 0, 'z', angle, () =>
            kit.box(0, 1.92, 0, 0.62, 0.09, 0.08, STEEL, { bevel: 0 }),
          );
        }
      });
    }
  }
  if (level < 4) return;
  kit.ball(x, base, 0, 2, { color: '#dfe7ec', top: WHITE }, { segments: 28, rings: 10, from: 0.5 });
  // Štěrbina s dalekohledem míří k jihu, odkud se hráči dívají.
  for (let k = 0; k < 6; k++) {
    kit.tilt(x, base, 0, 'x', 0.3 + k * 0.16, () =>
      kit.box(0, 1.985, 0, 0.72, 0.05, 0.36, '#33414f', { bevel: 0 }),
    );
  }
  kit.tilt(x, base + 0.7, 0.3, 'x', 0.75, () => {
    kit.cylinder(0, 0, 0, 0.24, 0.24, 1.75, 12, '#2f62b5');
    kit.cylinder(0, 1.75, 0, 0.3, 0.3, 0.22, 12, GOLD, '#1d2a38');
  });
  // Přednáškový sál s modrou střechou
  kit.at(2.35, 0, 0.2, 0, () => {
    const { w, d, h } = HALL;
    kit.box(0, 0, 0, w, h, d, '#f3ead8', { bevel: 0.05 });
    kit.gable(0, h, 0, w, 0.9, d, { color: '#3f6fb8', top: '#7fa4dc' }, '#f3ead8', {
      overhang: 0.18,
    });
    onSide(kit, 0, w, d, () => {
      for (const px of [-1.1, 1.1]) {
        pane(kit, px, 0.45, 0.62, 0.85, WHITE);
        pane(kit, px, 0.51, 0.5, 0.73, window(random), 0.03);
      }
      pane(kit, 0, 0, 0.74, 1.12, WHITE);
      pane(kit, 0, 0, 0.6, 1.04, '#2f62b5', 0.03);
    });
    kit.box(0, 0, d / 2 + 0.35, 1.3, 0.12, 0.6, CONCRETE, { bevel: 0.02 });
  });
}

const DRAW = { wealth: tower, happiness: wheelBase, knowledge: observatory } as const;

/** Stavba pilíře v daném stupni; 0 je prázdná parcela, 4 hotové dílo. */
export function monumentGeometry(pillar: Pillar, level: PillarLevel) {
  const kit = new Kit();
  const monument = MONUMENTS[pillar];
  if (level < 4) lot(kit, monument, SIGN[pillar]);
  else kit.box(0, 0, 0, monument.w, 0.05, monument.d, mixHex(CONCRETE, WHITE, 0.4), { bevel: 0 });
  if (level > 0) DRAW[pillar](kit, level);
  if (level > 0 && level < 4) {
    materials(kit, -monument.w / 2 + 1, monument.d / 2 - 0.6);
    const [x, z, h] = monument.crane;
    kit.box(x, 0, z, 0.8, 0.3, 0.8, CONCRETE, { bevel: 0.02 });
    mast(kit, x, z, h);
  }
  return kit.build({ isStill: true });
}

/** Příhradová věž jeřábu: čtyři nosníky a šikmé vzpěry. */
function mast(kit: Kit, x: number, z: number, h: number): void {
  for (const dx of [-0.18, 0.18]) {
    for (const dz of [-0.18, 0.18])
      kit.box(x + dx, 0.3, z + dz, 0.07, h - 0.3, 0.07, CRANE, { bevel: 0 });
  }
  for (let y = 0.8; y < h; y += 0.8) kit.box(x, y, z, 0.42, 0.05, 0.42, CRANE, { bevel: 0 });
}

/** Otočné rameno jeřábu se střediskem v počátku; hák visí na konci. */
export function jibGeometry() {
  const kit = new Kit({ shadeGround: false });
  kit.box(0, 0, 0, 0.6, 0.55, 0.6, WHITE, { bevel: 0.04 });
  kit.box(2.3, 0.3, 0, 5.6, 0.14, 0.2, CRANE, { bevel: 0 });
  kit.box(-1.3, 0.3, 0, 2, 0.14, 0.2, CRANE, { bevel: 0 });
  kit.box(-2, -0.15, 0, 0.6, 0.5, 0.4, CONCRETE, { bevel: 0.02 });
  kit.box(0, 0.5, 0, 0.12, 0.9, 0.12, CRANE, { bevel: 0 });
  kit.box(3.6, -1.9, 0, 0.03, 2.2, 0.03, '#39434f', { bevel: 0 });
  kit.box(3.6, -2.1, 0, 0.7, 0.2, 0.3, '#d2a56c', { bevel: 0 });
  return kit.build();
}
