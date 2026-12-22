import { seeded } from '../kit/random.ts';
import type { Street } from '../world/streets.ts';

/** Odkud kam se v ulici jezdí: před chodníkem auto zastaví, na herní silnici nikdy nevyjede. */
const NEAR_END = 6.6;
const FAR_GAP = 1.1;
/** Vzdálenost pruhu od osy ulice; stejně velký je i oblouk, kterým se auto otočí. */
const LANE = 0.5;
const SPEED = 1.5;
const TURN_SECONDS = 1.7;
/** Pauza u hlavní silnice a u domu na konci ulice. */
const [LOOK_SECONDS, HOME_SECONDS] = [2.5, 7];

export interface Resident {
  street: Street;
  phase: number;
  paint: number;
}

/** Jedno auto na každou živou ulici. */
export function residents(streets: readonly Street[], paints: number): Resident[] {
  const random = seeded(311);
  return streets
    .filter((street) => street.isBusy)
    .map((street) => ({
      street,
      phase: random() * 60,
      paint: Math.floor(random() * paints),
    }));
}

const ease = (k: number) => k * k * (3 - 2 * k);

/** Auto jezdí mezi hlavní silnicí a koncem ulice; poloha je funkcí času. */
export function residentAt({ street, phase }: Resident, time: number) {
  const { x, z, dx, dz, length } = street;
  const [near, far] = [NEAR_END, length - FAR_GAP];
  const drive = (far - near) / SPEED + 1;
  const lap = (drive + TURN_SECONDS) * 2 + LOOK_SECONDS + HOME_SECONDS;
  let t = (time + phase) % lap;
  /** Bod `s` podél ulice a `across` napravo od směru ven, natočení `turn` od směru k silnici. */
  const pose = (s: number, across: number, turn: number) => ({
    x: x + dx * s + dz * across,
    z: z + dz * s - dx * across,
    heading: Math.atan2(dx, dz) + turn,
  });
  if (t < drive) return pose(far + (near - far) * ease(t / drive), LANE, 0);
  t -= drive;
  if (t < LOOK_SECONDS) return pose(near, LANE, 0);
  t -= LOOK_SECONDS;
  if (t < TURN_SECONDS) {
    const angle = ease(t / TURN_SECONDS) * Math.PI;
    return pose(near - Math.sin(angle) * LANE, Math.cos(angle) * LANE, angle);
  }
  t -= TURN_SECONDS;
  if (t < drive) return pose(near + (far - near) * ease(t / drive), -LANE, Math.PI);
  t -= drive;
  if (t < HOME_SECONDS) return pose(far, -LANE, Math.PI);
  const angle = ease((t - HOME_SECONDS) / TURN_SECONDS) * Math.PI;
  return pose(far + Math.sin(angle) * LANE, -Math.cos(angle) * LANE, Math.PI + angle);
}
