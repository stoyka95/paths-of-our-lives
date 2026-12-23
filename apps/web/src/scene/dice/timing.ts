import type { ThrowForce } from '@paths/engine';

// Bez Three.js: délku hodu potřebuje i mobilní ovladač.

/** Kolik různých hodů hra střídá. Všechny prochází test. */
export const THROW_COUNT = 64;

/** Hody jdou po čtveřicích: první je zlehka, prostřední dva normální, poslední naplno. */
const BY_FORCE: readonly ThrowForce[] = ['SOFT', 'NORMAL', 'NORMAL', 'HARD'];

export const forceOfThrow = (variant: number): ThrowForce =>
  BY_FORCE[variant % BY_FORCE.length] ?? 'NORMAL';

/** Který ze spočítaných hodů patří ke scéně `id`, aby odpovídal síle. */
export function throwFor(id: number, force: ThrowForce): number {
  const groups = THROW_COUNT / BY_FORCE.length;
  const group = id % groups;
  const offset = force === 'NORMAL' ? 1 + (Math.floor(id / groups) % 2) : BY_FORCE.indexOf(force);
  return group * BY_FORCE.length + offset;
}

/** Jak dlouho trvá sebrat kostky z podnosu, než vyletí. */
export const PICK_UP_SECONDS = 0.28;
/** Nejdelší let; hody, které se déle dotáčejí, se nepoužijí. */
export const FLIGHT_SECONDS = 1.75;
/** Od sebrání kostek do chvíle, kdy i nejdelší hod leží. */
export const THROW_SECONDS = PICK_UP_SECONDS + FLIGHT_SECONDS;
