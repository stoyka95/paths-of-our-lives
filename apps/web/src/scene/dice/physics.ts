import { Quaternion, Vector3 } from 'three';

/** Vnitřek podnosu v délkách hrany kostky; počátek je uprostřed dna. */
export const TRAY = { halfWidth: 2.75, halfDepth: 1.85, rim: 0.62 } as const;

/** Zaoblení hran. Kostka se díky němu převaluje, a ne přeskakuje z rohu na roh. */
export const DIE_ROUND = 0.15;

const STEP = 1 / 240;
const GRAVITY = 34;
const BOUNCE = 0.42;
const FRICTION = 0.34;
const SOLVER_ROUNDS = 6;
/** Pod touto rychlostí nárazu se kostka neodrazí, jinak by se nikdy neuklidnila. */
const QUIET_IMPACT = 0.9;
const PUSH_OUT = 0.18;
const SLOP = 0.002;
/** Moment setrvačnosti krychle o hraně 1 a hmotnosti 1 je 1/6. */
const INVERSE_INERTIA = 6;

export interface Body {
  position: Vector3;
  rotation: Quaternion;
  speed: Vector3;
  spin: Vector3;
}

interface Contact {
  a: Body;
  b: Body | null;
  /** Ramena od středů těles k místu dotyku. */
  armA: Vector3;
  armB: Vector3;
  normal: Vector3;
  depth: number;
  rebound: number;
  push: number;
}

const INSET = 0.5 - DIE_ROUND;
const SIGNS = [-1, 1] as const;
const CORNERS = SIGNS.flatMap((x) =>
  SIGNS.flatMap((y) => SIGNS.map((z) => new Vector3(x, y, z).multiplyScalar(INSET))),
);
/** Proti druhé kostce nestačí rohy, hrany by do sebe zajely. */
const PROBES = [
  ...CORNERS,
  ...[-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].flatMap((y) =>
      [-1, 0, 1]
        .filter((z) => Math.abs(x) + Math.abs(y) + Math.abs(z) === 2)
        .map((z) => new Vector3(x, y, z).multiplyScalar(INSET)),
    ),
  ),
];

/** Dno a čtyři stěny: normála dovnitř a vzdálenost roviny od počátku. */
const PLANES = [
  { normal: new Vector3(0, 1, 0), offset: 0 },
  { normal: new Vector3(1, 0, 0), offset: -TRAY.halfWidth },
  { normal: new Vector3(-1, 0, 0), offset: -TRAY.halfWidth },
  { normal: new Vector3(0, 0, 1), offset: -TRAY.halfDepth },
  // Přední stěna je otevřená, kostky přes ni přilétají; zpátky už nesmí.
  { normal: new Vector3(0, 0, -1), offset: -TRAY.halfDepth },
] as const;

const velocityAt = (body: Body, arm: Vector3): Vector3 =>
  new Vector3().crossVectors(body.spin, arm).add(body.speed);

function contact(a: Body, b: Body | null, point: Vector3, normal: Vector3, depth: number): Contact {
  const armA = point.clone().sub(a.position);
  const armB = b ? point.clone().sub(b.position) : new Vector3();
  const relative = velocityAt(a, armA);
  if (b) relative.sub(velocityAt(b, armB));
  const impact = -relative.dot(normal);
  return {
    a,
    b,
    armA,
    armB,
    normal,
    depth,
    rebound: impact > QUIET_IMPACT ? impact * BOUNCE : 0,
    push: 0,
  };
}

function trayContacts(body: Body, into: Contact[]): void {
  for (const corner of CORNERS) {
    const center = corner.clone().applyQuaternion(body.rotation).add(body.position);
    for (const { normal, offset } of PLANES) {
      const gap = center.dot(normal) - offset - DIE_ROUND;
      if (gap > 0) continue;
      // Kostka, která teprve přilétá přes přední okraj, o něj nesmí zavadit.
      if (normal.z < 0 && body.speed.z < -1) continue;
      into.push(
        contact(body, null, center.clone().addScaledVector(normal, -DIE_ROUND), normal, -gap),
      );
    }
  }
}

/** Zaoblené body kostky `a` proti zaoblenému tělesu kostky `b`. */
function dieContacts(a: Body, b: Body, into: Contact[]): void {
  if (a.position.distanceTo(b.position) > 1.74) return;
  const back = b.rotation.clone().invert();
  for (const probe of PROBES) {
    const center = probe.clone().applyQuaternion(a.rotation).add(a.position);
    const local = center.clone().sub(b.position).applyQuaternion(back);
    const nearest = local.clone().clampScalar(-INSET, INSET);
    const away = local.clone().sub(nearest);
    let distance = away.length();
    if (distance > DIE_ROUND * 2) continue;
    if (distance < 1e-6) {
      // Střed bodu je uvnitř jádra: ven vede nejbližší stěna.
      const axis = (['x', 'y', 'z'] as const).reduce((best, next) =>
        Math.abs(local[next]) > Math.abs(local[best]) ? next : best,
      );
      away.set(0, 0, 0);
      away[axis] = Math.sign(local[axis]) || 1;
      distance = Math.abs(local[axis]) - INSET;
    } else away.divideScalar(distance);
    const normal = away.applyQuaternion(b.rotation);
    const point = center.clone().addScaledVector(normal, -DIE_ROUND);
    into.push(contact(a, b, point, normal, DIE_ROUND * 2 - distance));
  }
}

const softness = (arm: Vector3, way: Vector3): number =>
  1 + new Vector3().crossVectors(arm, way).lengthSq() * INVERSE_INERTIA;

function shove(body: Body, arm: Vector3, way: Vector3, amount: number): void {
  body.speed.addScaledVector(way, amount);
  body.spin.addScaledVector(new Vector3().crossVectors(arm, way), amount * INVERSE_INERTIA);
}

function resolve(point: Contact): void {
  const { a, b, armA, armB, normal } = point;
  const apply = (way: Vector3, amount: number) => {
    shove(a, armA, way, amount);
    if (b) shove(b, armB, way, -amount);
  };
  const relative = () => {
    const speed = velocityAt(a, armA);
    return b ? speed.sub(velocityAt(b, armB)) : speed;
  };
  const mass = (way: Vector3) => softness(armA, way) + (b ? softness(armB, way) : 0);

  const wanted = point.rebound + (PUSH_OUT / STEP) * Math.max(0, point.depth - SLOP) * 0.25;
  const along = (wanted - relative().dot(normal)) / mass(normal);
  const push = Math.max(0, point.push + along);
  apply(normal, push - point.push);
  point.push = push;

  const slide = relative();
  slide.addScaledVector(normal, -slide.dot(normal));
  const pace = slide.length();
  if (pace < 1e-5) return;
  slide.divideScalar(pace);
  apply(slide, -Math.min(pace / mass(slide), FRICTION * push));
}

/** Co se v kroku stalo: nejprudší náraz (rychlost) a nejhlubší průnik těles. */
export interface Impact {
  speed: number;
  depth: number;
}

/** Jeden krok pohybu obou kostek; mění je na místě. */
export function step(bodies: readonly [Body, Body]): Impact {
  const [first, second] = bodies;
  for (const body of bodies) {
    body.speed.y -= GRAVITY * STEP;
    // Odpor plsti a vzduchu.
    body.speed.multiplyScalar(0.9992);
    body.spin.multiplyScalar(0.9978);
  }
  const contacts: Contact[] = [];
  for (const body of bodies) trayContacts(body, contacts);
  dieContacts(first, second, contacts);
  dieContacts(second, first, contacts);
  for (let round = 0; round < SOLVER_ROUNDS; round++) for (const point of contacts) resolve(point);
  for (const { position, rotation, speed, spin } of bodies) {
    position.addScaledVector(speed, STEP);
    const turn = spin.length() * STEP;
    if (turn < 1e-9) continue;
    rotation.premultiply(new Quaternion().setFromAxisAngle(spin.clone().normalize(), turn));
    rotation.normalize();
  }
  return {
    speed: Math.max(0, ...contacts.map(({ rebound }) => rebound / BOUNCE)),
    depth: Math.max(0, ...contacts.map(({ depth }) => depth)),
  };
}

export const STEPS_PER_SECOND = Math.round(1 / STEP);
