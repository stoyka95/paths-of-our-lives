/** Jediný zdroj času scény. Zmrazený čas dělá snímky opakovatelné. */
export const sceneClock = {
  time: 0,
  delta: 0,
  frozen: null as number | null,
};

export function tick(delta: number): void {
  if (sceneClock.frozen !== null) {
    sceneClock.time = sceneClock.frozen;
    sceneClock.delta = 0;
    return;
  }
  // Po návratu na skrytou kartu by jinak scéna skočila o celou nepřítomnost.
  sceneClock.delta = Math.min(delta, 0.1);
  sceneClock.time += sceneClock.delta;
}
