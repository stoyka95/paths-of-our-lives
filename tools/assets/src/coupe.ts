import { type BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, type Vec } from '../../../apps/web/src/scene/kit/Kit.ts';
import { VEHICLES } from '../../../apps/web/src/scene/vehicles/vehicles.ts';
import { GlbWriter } from './glb.ts';

/** Sportovní roadster s otevřenou kabinou. Přední strana míří do -Z, 1 jednotka = 1 jednotka scény. */
const SMOOTH = 0.75;
const DARK = '#222a33';
const LEATHER = '#b9774a';
const CHROME = '#e4e9ed';
const RUBBER = '#262c34';
const GLASS = { color: '#7f9fb3', top: '#d5e6ef' } as const;

/** Řezy karoserií: z, poloviční šířka, spodek, rameno, střed kapoty. */
const STATIONS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.66, 0.2, 0.165, 0.185, 0.188],
  [-0.645, 0.265, 0.135, 0.205, 0.215],
  [-0.61, 0.315, 0.108, 0.24, 0.245],
  [-0.54, 0.352, 0.095, 0.292, 0.272],
  [-0.42, 0.374, 0.09, 0.334, 0.298],
  [-0.28, 0.368, 0.086, 0.328, 0.322],
  [-0.14, 0.354, 0.084, 0.318, 0.338],
  [0.05, 0.35, 0.084, 0.316, 0.336],
  [0.24, 0.36, 0.086, 0.33, 0.334],
  [0.42, 0.378, 0.09, 0.356, 0.344],
  [0.54, 0.364, 0.1, 0.352, 0.352],
  [0.61, 0.33, 0.125, 0.336, 0.348],
  [0.645, 0.28, 0.15, 0.302, 0.318],
  [0.66, 0.22, 0.18, 0.262, 0.27],
];
const ARCH = { z: [-0.42, 0.42], y: 0.13, radius: 0.156, steps: 8 } as const;
const CABIN = { from: -0.1, to: 0.545, half: 0.262, floor: 0.215 } as const;
const HALF_LENGTH = 0.66;

/** Hladká křivka mezi řezy (Catmull–Rom). */
function sectionAt(z: number): [width: number, bottom: number, shoulder: number, crown: number] {
  const last = STATIONS.length - 1;
  const next = Math.min(
    last,
    Math.max(
      1,
      STATIONS.findIndex((station) => station[0] >= z),
    ),
  );
  const pick = (i: number) => STATIONS[Math.min(last, Math.max(0, i))] ?? STATIONS[0];
  const [a, b, c, d] = [pick(next - 2), pick(next - 1), pick(next), pick(next + 1)];
  if (!a || !b || !c || !d) throw new Error('Karoserie nemá řezy.');
  const t = Math.min(1, Math.max(0, (z - b[0]) / (c[0] - b[0])));
  const mix = (column: 1 | 2 | 3 | 4) => {
    const [p, q, r, s] = [a[column], b[column], c[column], d[column]];
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  };
  return [mix(1), mix(2), mix(3), mix(4)];
}

/** Výška výřezu nad kolem, mimo oblouk nula. */
function archAt(z: number): number {
  const reach = Math.min(...ARCH.z.map((center) => Math.abs(z - center)));
  return reach < ARCH.radius ? ARCH.y + Math.sqrt(ARCH.radius ** 2 - reach ** 2) : 0;
}

/** Obrys poloviny řezu od středu podvozku přes bok na kapotu. */
function profile(z: number): Vec[] {
  const [width, bottom, shoulder, crown] = sectionAt(z);
  const arch = archAt(z);
  const low = Math.max(bottom, arch);
  const middle = low + (shoulder - low) * 0.45;
  const inner = Math.min(CABIN.half, width * 0.72);
  const slope = (share: number) => shoulder + (crown - shoulder) * share + 0.006 * (1 - share);
  return [
    [0, bottom, z],
    [Math.min(0.235, width * 0.7), bottom, z],
    [arch > 0 ? 0.235 : width * 0.88, low, z],
    [width * 0.975, low + (arch > 0 ? 0 : 0.012), z],
    [width, middle, z],
    [width * 0.985, shoulder - (shoulder - low) * 0.22, z],
    [width * 0.93, shoulder - 0.004, z],
    [width * 0.84, shoulder + 0.006, z],
    [inner, slope(0.4), z],
    [inner * 0.5, slope(0.85), z],
    [0, crown, z],
  ];
}

const UNDERBODY = 3;
const COCKPIT_FROM = 8;

function rows(): number[] {
  const arches = ARCH.z.flatMap((center) =>
    Array.from({ length: ARCH.steps + 1 }, (_, i) => {
      const angle = (i / ARCH.steps) * Math.PI;
      return center - Math.cos(angle) * ARCH.radius * 0.9999;
    }),
  );
  // Těsně před obloukem a za ním: stěna podběhu má být svislá.
  const edges = ARCH.z.flatMap((center) => [
    center - ARCH.radius * 1.004,
    center + ARCH.radius * 1.004,
  ]);
  const body = STATIONS.map(([z]) => z).filter((z) => archAt(z) === 0);
  return [...arches, ...edges, ...body, 0.15, -0.6, 0.63, CABIN.from, CABIN.to].sort(
    (a, b) => a - b,
  );
}

const mirrored = ([x, y, z]: Vec): Vec => [-x, y, z];

function shell(body: Kit, detail: Kit): void {
  const cuts = [...new Set(rows())].map((z) => profile(z));
  const face = (kit: Kit, a: Vec, b: Vec, c: Vec, d: Vec, paint: string) => {
    kit.quad(a, b, c, d, paint);
    kit.quad(mirrored(b), mirrored(a), mirrored(d), mirrored(c), paint);
  };
  for (const [i, near] of cuts.entries()) {
    const far = cuts[i + 1];
    if (!far) continue;
    const z = ((near[0]?.[2] ?? 0) + (far[0]?.[2] ?? 0)) / 2;
    const isOpen = z > CABIN.from && z < CABIN.to;
    for (let k = 0; k < near.length - 1; k++) {
      const [a, b, c, d] = [near[k], near[k + 1], far[k + 1], far[k]];
      if (!a || !b || !c || !d || (isOpen && k >= COCKPIT_FROM)) continue;
      const isUnder = k < UNDERBODY - 1 || (k < UNDERBODY && archAt(z) > 0);
      face(isUnder ? detail : body, a, b, c, d, isUnder ? RUBBER : '#ffffff');
    }
    const [rim, farRim] = [near[COCKPIT_FROM], far[COCKPIT_FROM]];
    if (!isOpen || !rim || !farRim) continue;
    const drop = ([x, , at]: Vec): Vec => [x * 0.94, CABIN.floor, at];
    face(detail, drop(rim), drop(farRim), farRim, rim, DARK);
    detail.quad(mirrored(drop(rim)), mirrored(drop(farRim)), drop(farRim), drop(rim), DARK);
  }
  // Čela kabiny a uzavření přídě i zádě.
  for (const [z, turn] of [
    [CABIN.from, 1],
    [CABIN.to, -1],
  ] as const) {
    const cut = profile(z);
    const top = [...cut.slice(COCKPIT_FROM).map(mirrored), ...cut.slice(COCKPIT_FROM).reverse()];
    for (const [i, p] of top.entries()) {
      const q = top[i + 1];
      if (!q || Math.abs(p[0] - q[0]) < 1e-6) continue;
      const wall: [Vec, Vec, Vec, Vec] = [
        [p[0], CABIN.floor, z],
        [q[0], CABIN.floor, z],
        [q[0], q[1], z],
        [p[0], p[1], z],
      ];
      if (turn > 0) detail.quad(...wall, DARK);
      else detail.quad(wall[1], wall[0], wall[3], wall[2], DARK);
    }
  }
  for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
    const cut = profile(z);
    const ring = [...cut, ...cut.slice(1, -1).reverse().map(mirrored)];
    const center: Vec = [0, (ring[0]?.[1] ?? 0) * 0.5 + (cut.at(-1)?.[1] ?? 0) * 0.5, z];
    for (const [i, p] of ring.entries()) {
      const q = ring[(i + 1) % ring.length];
      if (!q) continue;
      if (z > 0) body.triangle(center, p, q, '#ffffff');
      else body.triangle(center, q, p, '#ffffff');
    }
  }
}

function windshield(kit: Kit): void {
  const base = { y: 0.332, z: -0.12, half: 0.27 };
  const top = { y: 0.482, z: 0.0, half: 0.225 };
  const at = (share: number, isTop: boolean): Vec => {
    const { y, z, half } = isTop ? top : base;
    // Sklo je do oblouku: okraje jdou dozadu.
    return [share * half, y - (isTop ? 0 : share * share * 0.012), z + share * share * 0.045];
  };
  const steps = [-1, -0.5, 0, 0.5, 1];
  for (const [i, from] of steps.entries()) {
    const to = steps[i + 1];
    if (to === undefined) continue;
    const [a, b, c, d] = [at(from, false), at(to, false), at(to, true), at(from, true)];
    kit.quad(b, a, d, c, GLASS);
    kit.quad(a, b, c, d, GLASS);
    const lift = ([x, y, z]: Vec): Vec => [x, y + 0.014, z];
    kit.quad(c, d, lift(d), lift(c), CHROME);
    kit.quad(d, c, lift(c), lift(d), CHROME);
    kit.quad(
      lift(c),
      lift(d),
      [d[0], d[1] + 0.014, d[2] + 0.014],
      [c[0], c[1] + 0.014, c[2] + 0.014],
      CHROME,
    );
  }
}

function fittings(kit: Kit): void {
  windshield(kit);
  for (const side of [-1, 1]) {
    // Světlomety v blatnících, zadní světla a výfuky.
    kit.ball(side * 0.262, 0.243, -0.592, 0.046, '#fff8e4', { segments: 8, rings: 4 });
    kit.ball(side * 0.245, 0.258, 0.632, 0.036, '#d8322a', { segments: 7, rings: 3 });
    kit.tilt(side * 0.13, 0.135, 0.63, 'x', Math.PI / 2, () =>
      kit.cylinder(0, 0, 0, 0.022, 0.022, 0.035, 8, CHROME, DARK),
    );
    // Zrcátka
    kit.box(side * 0.325, 0.355, -0.11, 0.06, 0.042, 0.03, CHROME, { bevel: 0.01 });
  }
  // Opěradla lavic za každou řadou posádky
  for (const z of [0.12, 0.285, 0.45]) {
    kit.box(0, 0.225, z, 0.46, 0.1, 0.05, LEATHER, { bevel: 0.018 });
  }
  // Mřížka chladiče a rámeček
  kit.box(0, 0.142, -0.655, 0.25, 0.05, 0.02, CHROME, { bevel: 0.008 });
  kit.box(0, 0.15, -0.662, 0.215, 0.034, 0.014, DARK, { bevel: 0.004 });
  kit.box(0, 0.105, 0.6, 0.4, 0.05, 0.09, RUBBER, { bevel: 0.015 });
  kit.tilt(-0.13, 0.32, -0.035, 'x', -1.1, () =>
    kit.cylinder(0, 0, 0, 0.052, 0.052, 0.012, 9, DARK),
  );
}

/** Pneumatika se zaoblenou hranou a litý disk na vnější straně (+X); dovnitř je jen hladká. */
function wheel(radius: number): Kit {
  const kit = new Kit({ shadeGround: false });
  const half = 0.052;
  const width = half * 2;
  const segments = 14;
  kit.tilt(-half, 0, 0, 'z', -Math.PI / 2, () => {
    kit.cylinder(0, 0, 0, radius * 0.93, radius, 0.014, segments, RUBBER, null);
    kit.cylinder(0, 0.014, 0, radius, radius, width - 0.028, segments, RUBBER, null);
    kit.cylinder(0, width - 0.014, 0, radius, radius * 0.93, 0.014, segments, RUBBER);
    kit.cylinder(0, width, 0, radius * 0.66, radius * 0.64, 0.003, 10, '#4a545f');
    for (let i = 0; i < 5; i++) {
      kit.at(0, width + 0.002, 0, (i / 5) * Math.PI * 2, () =>
        kit.box(0, 0, radius * 0.32, 0.022, 0.008, radius * 0.6, CHROME, { bevel: 0 }),
      );
    }
    kit.cylinder(0, width + 0.002, 0, 0.022, 0.018, 0.012, 6, CHROME);
  });
  kit.tilt(-half, 0, 0, 'z', Math.PI / 2, () =>
    kit.cylinder(0, 0, 0, radius * 0.93, radius * 0.93, 0.001, segments, RUBBER),
  );
  return kit;
}

/** Sloučí shodné vrcholy, aby soubor neobsahoval každý roh několikrát. */
function packed(kit: Kit, isSmooth: boolean): BufferGeometry {
  let geometry = kit.build();
  geometry.deleteAttribute('aEffect');
  geometry.userData = {};
  if (isSmooth) {
    geometry = toCreasedNormals(geometry.toNonIndexed(), SMOOTH);
    shade(geometry);
  }
  return mergeVertices(geometry, 1e-4);
}

/** Lak je bílý, barvu dodá hráč; spodní hrana jen ztmavne. */
function shade(geometry: BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new Color();
  for (let i = 0; i < position.count; i++) {
    const light = 0.68 + 0.32 * Math.min(1, Math.max(0, (position.getY(i) - 0.08) / 0.17));
    color.setScalar(light).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

/** Bod těsně nad kapotou ve vzdálenosti `x` od středu vozu. */
function onHood(cut: readonly Vec[], x: number): Vec {
  const [side, middle] = [cut.at(-2), cut.at(-1)];
  if (!side || !middle) throw new Error('Řez nemá kapotu.');
  const share = Math.abs(x) / side[0];
  return [x, middle[1] + (side[1] - middle[1]) * share + 0.003, middle[2]];
}

export function buildCoupe(): Buffer {
  const body = new Kit({ shadeGround: false });
  const detail = new Kit({ shadeGround: false });
  shell(body, detail);
  // Dva závodní pruhy; berou stejné řezy jako kapota, jinak by se do ní nořily.
  const hood = [...new Set(rows())].filter((z) => z > -0.61 && z < -0.14).map((z) => profile(z));
  for (const [i, near] of hood.entries()) {
    const far = hood[i + 1];
    if (!far) continue;
    for (const side of [-1, 1]) {
      const inside = side * 0.03;
      const outside = side * 0.075;
      const [left, right] = side < 0 ? [outside, inside] : [inside, outside];
      detail.quad(
        onHood(near, right),
        onHood(near, left),
        onHood(far, left),
        onHood(far, right),
        '#ffffff',
      );
    }
  }
  fittings(detail);

  const writer = new GlbWriter();
  writer.material('Body', 0.32);
  writer.material('Detail', 0.55);
  writer.node(
    'Coupe',
    writer.mesh('Coupe', [
      { geometry: packed(body, true), material: 'Body' },
      { geometry: packed(detail, false), material: 'Detail' },
    ]),
  );
  const [first] = VEHICLES.coupe.wheels;
  const rim = writer.mesh('Wheel', [
    { geometry: packed(wheel(first?.radius ?? 0.13), false), material: 'Detail' },
  ]);
  for (const { name, x, z, radius } of VEHICLES.coupe.wheels) {
    writer.node(name, rim, [x, radius, z], x < 0);
  }
  for (const [name, kit] of Object.entries({ body, detail })) {
    console.info(`${name}: ${kit.triangles}`);
  }
  return writer.build('Paths of Our Lives');
}
