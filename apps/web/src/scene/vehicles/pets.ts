import type { PetId } from '@paths/engine';
import type { Kit } from '../kit/Kit.ts';

const FUR = ['#b9834f', '#6b5444', '#e8dcc6', '#4b4a4d'] as const;
/** Papoušek: tělo a křídla. */
const FEATHERS = [
  ['#3f9b4f', '#d8453a'],
  ['#2f74c0', '#f0c23c'],
  ['#cf3b33', '#2f74c0'],
] as const;
const SHELLS = ['#6d7f3c', '#7a6240', '#4f7a5c'] as const;
const DARK = '#2b2a2c';
const BEAK = '#f0b04a';
const TURTLE_SKIN = '#9db06a';

const at = <T>(items: readonly T[], i: number): T => items[i % items.length] as T;

/** Každé zvíře se pozná podle obrysu: svěšené uši, špičaté uši, zobák, krunýř. */
const DRAW: Readonly<Record<PetId, (kit: Kit, look: number) => void>> = {
  dog: (kit, look) => {
    const fur = at(FUR, look);
    kit.ball(0, 0.06, 0.02, 0.062, fur, { segments: 7, rings: 4 });
    kit.ball(0, 0.15, -0.03, 0.05, fur, { segments: 7, rings: 5 });
    kit.box(0, 0.115, -0.082, 0.04, 0.034, 0.05, fur, { bevel: 0 });
    kit.box(0, 0.137, -0.108, 0.018, 0.014, 0.01, DARK, { bevel: 0 });
    for (const side of [-1, 1]) {
      kit.box(side * 0.052, 0.105, -0.022, 0.016, 0.068, 0.036, at(FUR, look + 1), { bevel: 0 });
    }
    kit.tilt(0, 0.08, 0.07, 'x', 0.7, () => kit.box(0, 0, 0, 0.016, 0.075, 0.016, fur));
  },
  cat: (kit, look) => {
    const fur = at(FUR, look + 2);
    kit.ball(0, 0.055, 0.02, 0.054, fur, { segments: 7, rings: 4 });
    kit.ball(0, 0.14, -0.025, 0.046, fur, { segments: 7, rings: 5 });
    for (const side of [-1, 1]) {
      kit.frustum(side * 0.028, 0.168, -0.022, [0.034, 0.02], [0.002, 0.002], 0.046, fur);
      kit.box(side * 0.017, 0.142, -0.071, 0.012, 0.014, 0.006, DARK, { bevel: 0 });
    }
    kit.cylinder(0.03, 0.05, 0.07, 0.01, 0.008, 0.14, 5, fur);
  },
  parrot: (kit, look) => {
    const [body, wing] = at(FEATHERS, look);
    kit.ball(0, 0.075, 0.005, 0.05, body, { segments: 7, rings: 5 });
    kit.ball(0, 0.155, -0.012, 0.038, body, { segments: 7, rings: 5 });
    kit.frustum(0, 0.135, -0.055, [0.018, 0.026], [0.012, 0.012], 0.03, BEAK);
    for (const side of [-1, 1]) {
      kit.box(side * 0.05, 0.04, 0.015, 0.014, 0.085, 0.055, wing, { bevel: 0 });
      kit.box(side * 0.026, 0.158, -0.042, 0.008, 0.013, 0.008, DARK, { bevel: 0 });
    }
    kit.tilt(0, 0.03, 0.045, 'x', -0.7, () => kit.box(0, -0.05, 0, 0.03, 0.09, 0.012, wing));
  },
  turtle: (kit, look) => {
    kit.cylinder(0, 0.025, 0.01, 0.08, 0.08, 0.02, 9, at(SHELLS, look + 1));
    kit.ball(0, 0.04, 0.01, 0.074, at(SHELLS, look), { segments: 9, rings: 4, from: 0.5 });
    kit.ball(0, 0.075, -0.09, 0.03, TURTLE_SKIN, { segments: 7, rings: 4 });
    for (const side of [-1, 1]) {
      kit.box(side * 0.03, 0.08, -0.105, 0.01, 0.012, 0.014, DARK, { bevel: 0 });
      for (const z of [-0.045, 0.06]) {
        kit.box(side * 0.066, 0, z, 0.028, 0.035, 0.034, TURTLE_SKIN, { bevel: 0 });
      }
    }
  },
};

/** Zvíře čelem k -z, stojící v počátku; `look` vybírá zbarvení. */
export const drawPet = (kit: Kit, id: PetId, look: number): void => DRAW[id](kit, look);
