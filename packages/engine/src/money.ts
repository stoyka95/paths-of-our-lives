/** Procento zaokrouhlené na celé tisíce, půlka nahoru (RULES.md kap. 1). */
export function pct(amount: number, percent: number): number {
  return Math.floor((amount * percent + 50) / 100);
}
