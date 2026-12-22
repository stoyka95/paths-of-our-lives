/** Rozestoupí seřazené body na úsečce 0 až 1 tak, aby se nepřekrývaly a nevyjely ven. */
export function spreadOut(sorted: readonly number[], minGap: number): number[] {
  const at = [...sorted];
  // Je-li bodů moc, dělí se o místo rovným dílem.
  const gap = Math.min(minGap, 1 / Math.max(1, at.length - 1));
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i] ?? 0, (at[i - 1] ?? 0) + gap);
  const last = at.length - 1;
  if ((at[last] ?? 0) > 1) at[last] = 1;
  for (let i = last - 1; i >= 0; i--) at[i] = Math.min(at[i] ?? 0, (at[i + 1] ?? 1) - gap);
  return at;
}
