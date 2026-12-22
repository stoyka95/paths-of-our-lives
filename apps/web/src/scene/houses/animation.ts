/** Dům vyskočí ze země za tuto dobu, prach doznívá o chvíli déle. */
export const POP_SECONDS = 0.8;
export const DUST_SECONDS = 1.1;

const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Dojezd s jedním překmitem. */
function spring(t: number, overshoot: number): number {
  const k = clamp(t) - 1;
  return 1 + (overshoot + 1) * k ** 3 + overshoot * k ** 2;
}

/** Měřítko domu `age` sekund po koupi: nejdřív se rozprostře po parcele, pak vyroste. */
export function popAt(age: number, from = 0): { wide: number; tall: number } {
  const t = age / POP_SECONDS;
  const wide = spring(t * 1.45, 1.1);
  const tall = spring((t - 0.12) / 0.88, 2.1);
  // Nulové měřítko by zničilo normály, proto dům začíná jako placka.
  const mix = (value: number) => Math.max(0.02, from + (1 - from) * value);
  return { wide: mix(wide), tall: mix(tall) };
}

/** Obláček prachu: rozlétne se od základů a zmizí. */
export function puffAt(age: number, index: number): { reach: number; y: number; size: number } {
  const t = clamp((age - (index % 3) * 0.05) / (DUST_SECONDS - 0.1));
  const out = 1 - (1 - t) ** 3;
  return {
    reach: 0.78 + out * 0.42,
    y: 0.12 + out * (0.3 + (index % 4) * 0.1),
    size: Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.7 * (0.3 + (index % 3) * 0.1),
  };
}
