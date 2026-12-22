const MINUS = '-';

/** Peníze jsou v tisících: `160K`, `-20K` (DESIGN.md kap. 7). */
export const money = (thousands: number): string => `${thousands}K`;

export const signed = (value: number, unit = ''): string =>
  `${value < 0 ? MINUS : '+'}${Math.abs(value)}${unit}`;
