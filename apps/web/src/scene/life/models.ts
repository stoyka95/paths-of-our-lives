import type { BufferGeometry } from 'three';
import { Kit } from '../kit/Kit.ts';

const DARK = '#3b4652';
const WHITE = '#fbfbf8';
const GLASS = { color: '#5d778c', top: '#a9c2d0', glow: 0.7 } as const;

const make = (draw: (kit: Kit) => void): BufferGeometry => {
  const kit = new Kit({ shadeGround: false });
  draw(kit);
  return kit.build();
};

/** Vůz tramvaje nebo vlaku, čelem k -z. */
export const wagonGeometry = (color: string, length: number, nose: boolean) =>
  make((kit) => {
    kit.box(0, 0.16, 0, 0.86, 0.3, length, color, { bevel: 0.06 });
    kit.box(0, 0.44, 0, 0.84, 0.42, length - 0.04, GLASS, { bevel: 0.05 });
    kit.box(0, 0.84, 0, 0.88, 0.16, length, WHITE, { bevel: 0.06 });
    for (let i = 0; i <= Math.round(length / 0.6); i++) {
      const z = -length / 2 + 0.08 + (i * (length - 0.16)) / Math.round(length / 0.6);
      for (const x of [-0.425, 0.425]) kit.box(x, 0.44, z, 0.03, 0.42, 0.07, WHITE, { bevel: 0 });
    }
    kit.box(0, 0.05, 0, 0.6, 0.14, length - 0.5, DARK, { bevel: 0 });
    if (nose) {
      for (const x of [-0.26, 0.26]) {
        kit.ball(
          x,
          0.32,
          -length / 2,
          0.06,
          { color: '#fff6dc', glow: 1 },
          { segments: 6, rings: 4 },
        );
      }
    }
  });

export const turbineTowerGeometry = () =>
  make((kit) => {
    kit.cylinder(0, 0, 0, 0.34, 0.16, 11, 10, WHITE);
    kit.box(0, 10.85, 0.1, 0.42, 0.42, 1.1, WHITE, { bevel: 0.1 });
  });

export const turbineRotorGeometry = () =>
  make((kit) => {
    kit.ball(0, 0, 0, 0.2, WHITE, { segments: 8, rings: 5 });
    for (let i = 0; i < 3; i++) {
      kit.tilt(0, 0, 0, 'z', (i / 3) * Math.PI * 2, () => {
        const [a, b, c, d] = [
          [-0.13, 0.1, 0],
          [0.17, 0.3, 0],
          [0.05, 4.4, 0],
          [-0.04, 4.4, 0],
        ] as const;
        kit.quad(a, b, c, d, WHITE);
        kit.quad(d, c, b, a, WHITE);
      });
    }
  });

export const sailboatGeometry = (sail: string) =>
  make((kit) => {
    kit.frustum(0, -0.16, 0, [0.5, 1.7], [0.95, 2.5], 0.5, WHITE);
    kit.box(0, 0.3, 0.1, 0.72, 0.06, 1.9, '#c99a63', { bevel: 0.01 });
    kit.cylinder(0, 0.3, -0.15, 0.04, 0.03, 3.3, 6, WHITE, null);
    const main = [
      [0, 0.62, -0.08],
      [0.18, 0.62, 1.15],
      [0, 3.4, -0.08],
    ] as const;
    const jib = [
      [0, 0.5, -1.15],
      [0.14, 0.55, -0.3],
      [0, 2.9, -0.2],
    ] as const;
    for (const [p, color] of [
      [main, WHITE],
      [jib, sail],
    ] as const) {
      kit.triangle(p[0], p[1], p[2], color);
      kit.triangle(p[2], p[1], p[0], color);
    }
  });

export const ferryGeometry = () =>
  make((kit) => {
    kit.frustum(0, -0.3, 0, [1.7, 5.4], [2.3, 6.8], 1, '#2f5f86');
    kit.box(0, 0.68, 0, 2.3, 0.14, 6.6, WHITE, { bevel: 0.04 });
    kit.box(0, 0.8, 0.4, 1.8, 0.7, 4.2, WHITE, { bevel: 0.08 });
    kit.box(0, 0.98, 0.4, 1.83, 0.3, 4, GLASS, { bevel: 0 });
    kit.box(0, 1.5, 0, 1.4, 0.6, 2.4, WHITE, { bevel: 0.08 });
    kit.box(0, 1.68, 0, 1.43, 0.26, 2.2, GLASS, { bevel: 0 });
    kit.cylinder(0, 2.1, 0.9, 0.3, 0.26, 0.7, 10, '#d2614f');
  });

export const balloonGeometry = (light: string, dark: string) =>
  make((kit) => {
    const segments = 14;
    const profile = [
      [0.32, 0.9],
      [0.95, 1.7],
      [1.5, 2.7],
      [1.62, 3.5],
      [1.38, 4.3],
      [0.8, 4.9],
      [0, 5.1],
    ] as const;
    for (let i = 0; i < segments; i++) {
      const [a, b] = [(i / segments) * Math.PI * 2, ((i + 1) / segments) * Math.PI * 2];
      const color = i % 2 === 0 ? light : dark;
      for (let j = 0; j < profile.length - 1; j++) {
        const [r0, y0] = profile[j] ?? [0, 0];
        const [r1, y1] = profile[j + 1] ?? [0, 0];
        kit.quad(
          [Math.sin(a) * r0, y0, Math.cos(a) * r0],
          [Math.sin(b) * r0, y0, Math.cos(b) * r0],
          [Math.sin(b) * r1, y1, Math.cos(b) * r1],
          [Math.sin(a) * r1, y1, Math.cos(a) * r1],
          { color, glow: 0.4 },
        );
      }
    }
    kit.box(0, 0, 0, 0.46, 0.36, 0.46, '#a9714b', { bevel: 0.04 });
    for (const x of [-0.2, 0.2]) {
      for (const z of [-0.2, 0.2]) kit.box(x, 0.34, z, 0.02, 0.62, 0.02, DARK, { bevel: 0 });
    }
  });

/** Racek; mávání řeší měřítko osy y v instanci. */
export const birdGeometry = () =>
  make((kit) => {
    for (const side of [-1, 1]) {
      const p = [
        [0, 0, -0.12],
        [side * 0.42, 0.2, -0.02],
        [0, 0, 0.14],
        [side * 0.85, 0.06, 0.12],
      ] as const;
      kit.triangle(p[0], p[1], p[2], WHITE);
      kit.triangle(p[2], p[1], p[0], WHITE);
      kit.triangle(p[2], p[1], p[3], '#cfd6da');
      kit.triangle(p[3], p[1], p[2], '#cfd6da');
    }
  });

export interface Look {
  skin: string;
  hair: string;
  top: string;
  legs: string;
  extra?: 'hat' | 'backpack' | 'dress' | 'bag';
}

export const walkerGeometry = ({ skin, hair, top, legs, extra }: Look) =>
  make((kit) => {
    for (const [x, limb] of [
      [-0.045, 1],
      [0.045, 2],
    ] as const) {
      kit.box(x, 0.03, 0, 0.062, 0.21, 0.07, { color: legs, limb }, { bevel: 0 });
      kit.box(x, 0, -0.018, 0.066, 0.04, 0.12, { color: '#39434f', limb }, { bevel: 0 });
      // Ruka jde proti noze na stejné straně.
      const arm = limb === 1 ? 2 : 1;
      const at = x * 2.35;
      kit.box(at, 0.31, 0, 0.045, 0.15, 0.055, { color: top, limb: arm }, { bevel: 0 });
      kit.box(at, 0.26, 0, 0.038, 0.05, 0.045, { color: skin, limb: arm }, { bevel: 0 });
    }
    if (extra === 'dress') kit.cylinder(0, 0.14, 0, 0.125, 0.07, 0.34, 7, top);
    else kit.cylinder(0, 0.23, 0, 0.088, 0.078, 0.25, 7, top);
    kit.ball(0, 0.575, 0, 0.085, skin, { segments: 7, rings: 5 });
    for (const x of [-0.032, 0.032])
      kit.box(x, 0.57, -0.079, 0.016, 0.024, 0.01, '#2a2420', { bevel: 0 });
    kit.ball(0, 0.592, 0.014, 0.092, hair, { segments: 7, rings: 3, from: 0.46 });
    if (extra === 'dress') kit.ball(0, 0.56, 0.06, 0.06, hair, { segments: 6, rings: 3 });
    if (extra === 'hat') {
      kit.cylinder(0, 0.635, 0, 0.135, 0.13, 0.015, 9, '#e6d6b0');
      kit.cylinder(0, 0.65, 0, 0.085, 0.07, 0.06, 8, '#e6d6b0');
    }
    if (extra === 'backpack') kit.box(0, 0.29, 0.1, 0.14, 0.18, 0.08, '#d9655a', { bevel: 0.02 });
    if (extra === 'bag') kit.box(0.13, 0.2, 0, 0.035, 0.1, 0.13, '#a9714b', { bevel: 0 });
  });
