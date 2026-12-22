import type { Kit } from '../kit/Kit.ts';
import { TILE_HEX } from '../palette.ts';
import { pane, SKIN } from '../world/buildings.ts';

export interface Plot {
  x: number;
  z: number;
  /** Šířka podél silnice a hloubka. */
  w: number;
  d: number;
  /** Průčelí (+z) míří k silnici, ale vždy aspoň zčásti na jih ke kameře. */
  rotation: number;
  /** Písek se svahuje k moři, trávník by na něm visel ve vzduchu. */
  isBeach?: boolean;
}

/**
 * Pevné parcely domů, které si hráč může koupit: každá ve čtvrti svého domu (RULES.md kap. 14)
 * a co nejblíž políčku s nemovitostmi. Město se staví až kolem nich.
 */
export const PLOTS: Readonly<Record<string, Plot>> = {
  studio: { x: 84, z: 114, w: 7.4, d: 6.4, rotation: -0.4 },
  coop: { x: 101.5, z: 71, w: 8, d: 6.6, rotation: -0.55 },
  loft: { x: 81.5, z: 61, w: 8, d: 6.6, rotation: 0.55 },
  campusflat: { x: 53.5, z: 104.5, w: 8, d: 6.6, rotation: -0.14 },
  penthouse: { x: 129.5, z: 22.5, w: 8, d: 7, rotation: 0.2 },
  rowhouse: { x: 183, z: 32.5, w: 8, d: 6.6, rotation: 0.55 },
  family: { x: 212.5, z: 19.5, w: 8.4, d: 7, rotation: 0.09 },
  smart: { x: 178, z: 110.5, w: 8, d: 6.6, rotation: 0.3 },
  farm: { x: 178.5, z: 136.5, w: 9, d: 7.4, rotation: 0.25 },
  cottage: { x: 112.5, z: 142.5, w: 8, d: 6.8, rotation: -0.4 },
  container: { x: 149.5, z: 151.5, w: 8, d: 6.6, rotation: 0.55 },
  // Vila stojí na pláži mezi silnicí a mořem, terasou k vodě.
  villa: { x: 43.5, z: 169.4, w: 9.6, d: 6.2, rotation: 0, isBeach: true },
};

/** Přepočte bod parcely na mapu. */
export function onPlot(plot: Plot, x: number, z: number): { x: number; z: number } {
  const [cos, sin] = [Math.cos(plot.rotation), Math.sin(plot.rotation)];
  return { x: plot.x + x * cos + z * sin, z: plot.z - x * sin + z * cos };
}

/** Leží bod na některé parcele, nebo do vzdálenosti `margin` od ní? */
export function isOnPlot(x: number, z: number, margin = 0): boolean {
  return Object.values(PLOTS).some((plot) => {
    const [dx, dz] = [x - plot.x, z - plot.z];
    const [cos, sin] = [Math.cos(plot.rotation), Math.sin(plot.rotation)];
    return (
      Math.abs(dx * cos - dz * sin) < plot.w / 2 + margin &&
      Math.abs(dx * sin + dz * cos) < plot.d / 2 + margin
    );
  });
}

const POST = '#b98f62';

function mownLawn(kit: Kit, w: number, z: number): void {
  const stripes = 6;
  const size = (w - 0.3) / stripes;
  kit.flat(() => {
    for (let i = 0; i < stripes; i++) {
      const left = -w / 2 + 0.15 + i * size;
      kit.quad(
        [left, 0.04, z],
        [left + size, 0.04, z],
        [left + size, 0.04, -z],
        [left, 0.04, -z],
        i % 2 === 0 ? '#b3d699' : '#abd092',
      );
    }
  });
}

/** Volná parcela: posekaný trávník, vytyčené rohy a cedulka s domkem. */
export function drawLot(kit: Kit, { w, d, isBeach = false }: Plot): void {
  const [x, z] = [w / 2 - 0.25, d / 2 - 0.25];
  if (!isBeach) mownLawn(kit, w, z);
  const foot = isBeach ? -0.4 : 0;
  for (const sx of [-x, x]) {
    for (const sz of [-z, z]) {
      kit.box(sx, foot, sz, 0.12, 0.5 - foot, 0.12, POST, { bevel: 0, roof: '#ffffff' });
    }
  }
  kit.at(-w / 2 + 1.5, 0, d / 2 - 0.7, 0, () => {
    for (const side of [-0.42, 0.42])
      kit.box(side, foot, 0, 0.09, 1.05 - foot, 0.09, POST, { bevel: 0 });
    kit.box(0, 0.5, 0.03, 1.1, 0.74, 0.08, '#ffffff', { bevel: 0.03 });
    kit.at(0, 0.5, 0.07, 0, () => {
      pane(kit, 0, 0.16, 0.3, 0.2, TILE_HEX.HOUSE);
      kit.flat(() =>
        kit.triangle([-0.24, 0.35, SKIN], [0.24, 0.35, SKIN], [0, 0.58, SKIN], TILE_HEX.HOUSE),
      );
      pane(kit, 0, 0.16, 0.09, 0.13, '#ffffff', SKIN * 2);
    });
  });
}
