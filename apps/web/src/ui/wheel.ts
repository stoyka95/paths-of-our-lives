export const SECTORS = 10;
export const SECTOR_ANGLE = 360 / SECTORS;

const turn = (angle: number) => ((angle % 360) + 360) % 360;

/** Číslo, které je při daném otočení kola (ve stupních po směru hodin) pod ukazatelem. */
export function valueAt(angle: number): number {
  return (Math.round(turn(-angle) / SECTOR_ANGLE) % SECTORS) + 1;
}

/** Otočení, ve kterém kolo po `turns` celých otáčkách z místa `from` zastaví na `value`. */
export function angleFor(value: number, from: number, turns: number): number {
  const rest = turn(-(value - 1) * SECTOR_ANGLE - from);
  return from + turns * 360 + rest;
}
