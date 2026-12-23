import { type BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, type Vec } from '../../../apps/web/src/scene/kit/Kit.ts';
import { SLIM, VEHICLES } from '../../../apps/web/src/scene/vehicles/vehicles.ts';
import { GlbWriter } from './glb.ts';

const SMOOTH = 0.75;
export const DARK = '#222a33';
export const CHROME = '#e4e9ed';
export const RUBBER = '#262c34';
const GLASS = { color: '#7f9fb3', top: '#d5e6ef' } as const;

/** Řez karoserií: z, poloviční šířka, spodek, rameno, střed kapoty. */
export type Station = readonly [number, number, number, number, number];

interface GlassEdge {
  y: number;
  z: number;
  half: number;
}

/** Předpis otevřeného auta. Přední strana míří do -Z, 1 jednotka = 1 jednotka scény. */
export interface CarSpec {
  kind: Exclude<keyof typeof VEHICLES, 'scooter'>;
  stations: readonly Station[];
  arch: { y: number; radius: number };
  cabin: { from: number; to: number; half: number; floor: number };
  windshield: { base: GlassEdge; top: GlassEdge };
  /** Opěradla za řadami posádky. */
  backrests: { z: readonly number[]; y: number; color: string };
  /** Světla, maska a ozdoby; `car` zná tvar karoserie. */
  fittings: (kit: Kit, car: Car) => void;
}

export interface Car {
  /** Řezy karoserie mezi dvěma místy, od středu podvozku přes bok na kapotu. */
  cuts: (from: number, to: number) => Vec[][];
  /** Jediný řez v daném místě. */
  at: (z: number) => Vec[];
}

const ARCH_STEPS = 8;
const HALF_LENGTH = 0.66;

/** Hladká křivka mezi řezy (Catmull–Rom). */
function sectionAt(
  { stations }: CarSpec,
  z: number,
): [width: number, bottom: number, shoulder: number, crown: number] {
  const last = stations.length - 1;
  const next = Math.min(
    last,
    Math.max(
      1,
      stations.findIndex((station) => station[0] >= z),
    ),
  );
  const pick = (i: number) => stations[Math.min(last, Math.max(0, i))];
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
const archCenters = (spec: CarSpec) => [
  ...new Set(VEHICLES[spec.kind].wheels.map(({ z }) => z / SLIM.z)),
];

function archAt(spec: CarSpec, z: number): number {
  const { y, radius } = spec.arch;
  const reach = Math.min(...archCenters(spec).map((center) => Math.abs(z - center)));
  return reach < radius ? y + Math.sqrt(radius ** 2 - reach ** 2) : 0;
}

/** Obrys poloviny řezu od středu podvozku přes bok na kapotu. */
function profile(spec: CarSpec, z: number): Vec[] {
  const [width, bottom, shoulder, crown] = sectionAt(spec, z);
  const arch = archAt(spec, z);
  const low = Math.max(bottom, arch);
  const middle = low + (shoulder - low) * 0.45;
  const inner = Math.min(spec.cabin.half, width * 0.72);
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

function rows(spec: CarSpec): number[] {
  const { radius } = spec.arch;
  const centers = archCenters(spec);
  const arches = centers.flatMap((center) =>
    Array.from({ length: ARCH_STEPS + 1 }, (_, i) => {
      const angle = (i / ARCH_STEPS) * Math.PI;
      return center - Math.cos(angle) * radius * 0.9999;
    }),
  );
  // Těsně před obloukem a za ním: stěna podběhu má být svislá.
  const edges = centers.flatMap((center) => [center - radius * 1.004, center + radius * 1.004]);
  const body = spec.stations.map(([z]) => z).filter((z) => archAt(spec, z) === 0);
  const { from, to } = spec.cabin;
  const all = [...arches, ...edges, ...body, 0.15, -0.6, 0.63, from, to];
  return [...new Set(all)].sort((a, b) => a - b);
}

const mirrored = ([x, y, z]: Vec): Vec => [-x, y, z];

function shell(spec: CarSpec, body: Kit, detail: Kit): void {
  const { cabin } = spec;
  const cuts = rows(spec).map((z) => profile(spec, z));
  const face = (kit: Kit, a: Vec, b: Vec, c: Vec, d: Vec, paint: string) => {
    kit.quad(a, b, c, d, paint);
    kit.quad(mirrored(b), mirrored(a), mirrored(d), mirrored(c), paint);
  };
  for (const [i, near] of cuts.entries()) {
    const far = cuts[i + 1];
    if (!far) continue;
    const z = ((near[0]?.[2] ?? 0) + (far[0]?.[2] ?? 0)) / 2;
    const isOpen = z > cabin.from && z < cabin.to;
    for (let k = 0; k < near.length - 1; k++) {
      const [a, b, c, d] = [near[k], near[k + 1], far[k + 1], far[k]];
      if (!a || !b || !c || !d || (isOpen && k >= COCKPIT_FROM)) continue;
      const isUnder = k < UNDERBODY - 1 || (k < UNDERBODY && archAt(spec, z) > 0);
      face(isUnder ? detail : body, a, b, c, d, isUnder ? RUBBER : '#ffffff');
    }
    const [rim, farRim] = [near[COCKPIT_FROM], far[COCKPIT_FROM]];
    if (!isOpen || !rim || !farRim) continue;
    const drop = ([x, , at]: Vec): Vec => [x * 0.94, cabin.floor, at];
    face(detail, drop(rim), drop(farRim), farRim, rim, DARK);
    detail.quad(mirrored(drop(rim)), mirrored(drop(farRim)), drop(farRim), drop(rim), DARK);
  }
  // Čela kabiny a uzavření přídě i zádě.
  for (const [z, turn] of [
    [cabin.from, 1],
    [cabin.to, -1],
  ] as const) {
    const cut = profile(spec, z);
    const top = [...cut.slice(COCKPIT_FROM).map(mirrored), ...cut.slice(COCKPIT_FROM).reverse()];
    for (const [i, p] of top.entries()) {
      const q = top[i + 1];
      if (!q || Math.abs(p[0] - q[0]) < 1e-6) continue;
      const wall: [Vec, Vec, Vec, Vec] = [
        [p[0], cabin.floor, z],
        [q[0], cabin.floor, z],
        [q[0], q[1], z],
        [p[0], p[1], z],
      ];
      if (turn > 0) detail.quad(...wall, DARK);
      else detail.quad(wall[1], wall[0], wall[3], wall[2], DARK);
    }
  }
  for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
    const cut = profile(spec, z);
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

function windshield(kit: Kit, { base, top }: CarSpec['windshield']): void {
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

/** Kruh kolmý k ose kola, bez hrany: vrstvy disku jsou od sebe na vlas. */
function plate(kit: Kit, y: number, radius: number, segments: number, color: string): void {
  const at = (i: number): Vec => {
    const angle = (i / segments) * Math.PI * 2;
    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
  };
  for (let i = 0; i < segments; i++) kit.triangle([0, y, 0], at(i), at(i + 1), color);
}

/** Nízká pneumatika a litý disk s pěti dvojitými paprsky na vnější straně (+X). */
function wheel(radius: number): Kit {
  const kit = new Kit({ shadeGround: false });
  const half = 0.052;
  const width = half * 2;
  const segments = 14;
  kit.tilt(-half, 0, 0, 'z', -Math.PI / 2, () => {
    kit.cylinder(0, 0, 0, radius * 0.93, radius, 0.014, segments, RUBBER, null);
    kit.cylinder(0, 0.014, 0, radius, radius, width - 0.028, segments, RUBBER, null);
    kit.cylinder(0, width - 0.014, 0, radius, radius * 0.93, 0.014, segments, RUBBER);
    plate(kit, width + 0.002, radius * 0.78, segments, CHROME);
    plate(kit, width + 0.004, radius * 0.71, segments, '#20262d');
    // Za paprsky je vidět brzdový kotouč.
    plate(kit, width + 0.006, radius * 0.42, 10, '#8d969e');
    const [near, far, y] = [radius * 0.08, radius * 0.74, width + 0.009];
    for (let i = 0; i < 5; i++) {
      for (const twin of [-0.16, 0.16]) {
        kit.at(0, 0, 0, (i / 5) * Math.PI * 2 + twin, () =>
          kit.quad([-0.007, y, far], [0.007, y, far], [0.005, y, near], [-0.005, y, near], CHROME),
        );
      }
    }
    kit.cylinder(0, y, 0, 0.022, 0.018, 0.008, 6, CHROME);
  });
  kit.tilt(-half, 0, 0, 'z', Math.PI / 2, () => plate(kit, 0, radius * 0.93, segments, RUBBER));
  return kit;
}

/** Sloučí shodné vrcholy, aby soubor neobsahoval každý roh několikrát. */
function packed(kit: Kit, isSmooth: boolean, isBody = true): BufferGeometry {
  let geometry = kit.build();
  geometry.deleteAttribute('aEffect');
  geometry.userData = {};
  if (isBody) geometry.scale(SLIM.x, 1, SLIM.z);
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

export function buildCar(spec: CarSpec): Buffer {
  const body = new Kit({ shadeGround: false });
  const detail = new Kit({ shadeGround: false });
  shell(spec, body, detail);
  windshield(detail, spec.windshield);
  const { z: rests, y, color } = spec.backrests;
  for (const z of rests)
    detail.box(0, y, z, spec.cabin.half * 1.76, 0.1, 0.05, color, { bevel: 0.018 });
  spec.fittings(detail, {
    cuts: (from, to) =>
      rows(spec)
        .filter((z) => z > from && z < to)
        .map((z) => profile(spec, z)),
    at: (z) => profile(spec, z),
  });

  const writer = new GlbWriter();
  writer.material('Body', 0.32);
  writer.material('Detail', 0.55);
  writer.node(
    spec.kind,
    writer.mesh(spec.kind, [
      { geometry: packed(body, true), material: 'Body' },
      { geometry: packed(detail, false), material: 'Detail' },
    ]),
  );
  const [first] = VEHICLES[spec.kind].wheels;
  const rim = writer.mesh('Wheel', [
    { geometry: packed(wheel(first?.radius ?? 0.142), false, false), material: 'Detail' },
  ]);
  for (const { name, x, z, radius } of VEHICLES[spec.kind].wheels) {
    writer.node(name, rim, [x, radius, z], x < 0);
  }
  for (const [name, kit] of Object.entries({ body, detail })) {
    console.info(`${spec.kind} ${name}: ${kit.triangles}`);
  }
  return writer.build('Paths of Our Lives');
}
