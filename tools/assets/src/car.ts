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
/** Šířka boku na horní hraně, na začátku zaoblení a na jeho konci. */
const ROUND_SHOULDER = [0.985, 0.93, 0.84] as const;

/** Řez karoserií: z, poloviční šířka, spodek, rameno, střed kapoty. */
export type Station = readonly [number, number, number, number, number];

interface GlassEdge {
  y: number;
  z: number;
  half: number;
}

/** Kolo; míry jsou v poměru k jeho poloměru, `half` v jednotkách scény. */
export interface WheelStyle {
  /** Polovina šířky pneumatiky. */
  half: number;
  /** Barevný bok pneumatiky mezi diskem a běhounem. */
  wall?: string;
  /** Hrubý vzorek: pneumatika má po obvodu špalky. */
  isKnobby?: boolean;
  rim: { radius: number; lip: string; dish: string; brake?: string };
  /** `twin` je polovina úhlu mezi dvěma paprsky jedné dvojice, 0 = paprsky jsou po jednom. */
  spokes: { count: number; twin: number; near: number; far: number; color: string };
  hub: { radius: number; color: string };
}

/** Předpis otevřeného auta. Přední strana míří do -Z, 1 jednotka = 1 jednotka scény. */
export interface CarSpec {
  kind: Exclude<keyof typeof VEHICLES, 'scooter'>;
  stations: readonly Station[];
  /**
   * Výřez nad kolem; nulový poloměr patří autu, které má kola vedle karoserie.
   * `steps` říká, jak je oblouk jemný; pod blatníkem stačí hrubý.
   */
  arch: { y: number; radius: number; steps?: number };
  /** Hranatý bok má čísla blízko jedničky; bez údaje je rameno oblé. */
  shoulder?: readonly [number, number, number];
  /** `rim` je nejširší kabina v poměru k šířce karoserie. */
  cabin: { from: number; to: number; half: number; floor: number; rim?: number };
  /** `bend` říká, o kolik jdou okraje skla dozadu. */
  windshield: { base: GlassEdge; top: GlassEdge; bend?: number; frame?: string };
  /** Opěradla za řadami posádky. */
  backrests: { z: readonly number[]; y: number; color: string };
  /** Světla, maska a ozdoby; `car` zná tvar karoserie. */
  fittings: (kit: Kit, car: Car) => void;
  /** Díly v barvě hráče mimo hlavní karoserii: blatníky, křídlo, sání. */
  panels?: (kit: Kit, car: Car) => void;
  wheel?: WheelStyle;
}

export interface Car {
  /** Řezy karoserie mezi dvěma místy, od středu podvozku přes bok na kapotu. */
  cuts: (from: number, to: number) => Vec[][];
  /** Jediný řez v daném místě. */
  at: (z: number) => Vec[];
}

const ARCH_STEPS = 8;

const endsOf = ({ stations }: CarSpec): [front: number, rear: number] => [
  stations[0]?.[0] ?? 0,
  stations.at(-1)?.[0] ?? 0,
];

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
  const inner = Math.min(spec.cabin.half, width * (spec.cabin.rim ?? 0.72));
  const [edge, bend, top] = spec.shoulder ?? ROUND_SHOULDER;
  const slope = (share: number) => shoulder + (crown - shoulder) * share + 0.006 * (1 - share);
  return [
    [0, bottom, z],
    [Math.min(0.235, width * 0.7), bottom, z],
    [arch > 0 ? 0.235 : width * 0.88, low, z],
    [width * 0.975, low + (arch > 0 ? 0 : 0.012), z],
    [width, middle, z],
    [width * edge, shoulder - (shoulder - low) * 0.22, z],
    [width * bend, shoulder - 0.004, z],
    [width * top, shoulder + 0.006, z],
    [inner, slope(0.4), z],
    [inner * 0.5, slope(0.85), z],
    [0, crown, z],
  ];
}

const UNDERBODY = 3;
const COCKPIT_FROM = 8;

function rows(spec: CarSpec): number[] {
  const { radius, steps = ARCH_STEPS } = spec.arch;
  const centers = archCenters(spec);
  const arches = centers.flatMap((center) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = (i / steps) * Math.PI;
      return center - Math.cos(angle) * radius * 0.9999;
    }),
  );
  // Těsně před obloukem a za ním: stěna podběhu má být svislá.
  const edges = centers.flatMap((center) => [center - radius * 1.004, center + radius * 1.004]);
  const body = spec.stations.map(([z]) => z).filter((z) => archAt(spec, z) === 0);
  const { from, to } = spec.cabin;
  const [front, rear] = endsOf(spec);
  const all = [...arches, ...edges, ...body, 0.15, -0.6, 0.63, from, to];
  return [...new Set(all)].filter((z) => z >= front && z <= rear).sort((a, b) => a - b);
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
  for (const z of endsOf(spec)) {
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

function windshield(
  kit: Kit,
  { base, top, bend = 0.045, frame = CHROME }: CarSpec['windshield'],
): void {
  const at = (share: number, isTop: boolean): Vec => {
    const { y, z, half } = isTop ? top : base;
    // Sklo je do oblouku: okraje jdou dozadu.
    return [share * half, y - (isTop ? 0 : share * share * 0.012), z + share * share * bend];
  };
  const steps = [-1, -0.5, 0, 0.5, 1];
  for (const [i, from] of steps.entries()) {
    const to = steps[i + 1];
    if (to === undefined) continue;
    const [a, b, c, d] = [at(from, false), at(to, false), at(to, true), at(from, true)];
    kit.quad(b, a, d, c, GLASS);
    kit.quad(a, b, c, d, GLASS);
    const lift = ([x, y, z]: Vec): Vec => [x, y + 0.014, z];
    kit.quad(c, d, lift(d), lift(c), frame);
    kit.quad(d, c, lift(c), lift(d), frame);
    kit.quad(
      lift(c),
      lift(d),
      [d[0], d[1] + 0.014, d[2] + 0.014],
      [c[0], c[1] + 0.014, c[2] + 0.014],
      frame,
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

const ALLOY: WheelStyle = {
  half: 0.052,
  rim: { radius: 0.78, lip: CHROME, dish: '#20262d', brake: '#8d969e' },
  spokes: { count: 5, twin: 0.16, near: 0.005, far: 0.007, color: CHROME },
  hub: { radius: 0.022, color: CHROME },
};
const TIRE_SEGMENTS = 14;
const LUGS = 10;

/** Obvod terénní pneumatiky: střídá se špalek a mezera se zkosenými stěnami. */
function lugs(kit: Kit, radius: number, from: number, to: number): void {
  const at = (step: number, depth: number, y: number): Vec => {
    const angle = (step / LUGS) * Math.PI * 2;
    return [Math.sin(angle) * radius * depth, y, Math.cos(angle) * radius * depth];
  };
  for (let i = 0; i < LUGS; i++) {
    const edges = [
      [i, 1],
      [i + 0.6, 1],
      [i + 0.8, 0.92],
      [i + 1, 1],
    ] as const;
    for (const [k, [start, near]] of edges.entries()) {
      const [end, far] = edges[k + 1] ?? [0, 0];
      if (far === 0) continue;
      const color = near === far ? RUBBER : DARK;
      kit.quad(
        at(start, near, from),
        at(end, far, from),
        at(end, far, to),
        at(start, near, to),
        color,
      );
    }
  }
}

/** Pneumatika a disk s paprsky na vnější straně (+X). */
function wheel(radius: number, { half, wall, isKnobby, rim, spokes, hub }: WheelStyle): Kit {
  const kit = new Kit({ shadeGround: false });
  const width = half * 2;
  const segments = TIRE_SEGMENTS;
  kit.tilt(-half, 0, 0, 'z', -Math.PI / 2, () => {
    kit.cylinder(0, 0, 0, radius * 0.93, radius, 0.014, segments, RUBBER, null);
    if (isKnobby) lugs(kit, radius, 0.014, width - 0.014);
    else kit.cylinder(0, 0.014, 0, radius, radius, width - 0.028, segments, RUBBER, null);
    kit.cylinder(0, width - 0.014, 0, radius, radius * 0.93, 0.014, segments, RUBBER);
    if (wall) plate(kit, width + 0.001, radius * 0.88, segments, wall);
    plate(kit, width + 0.002, radius * rim.radius, segments, rim.lip);
    plate(kit, width + 0.004, radius * (rim.radius - 0.07), segments, rim.dish);
    // Za paprsky je vidět brzdový kotouč.
    if (rim.brake) plate(kit, width + 0.006, radius * 0.42, 10, rim.brake);
    const [near, far, y] = [radius * 0.08, radius * (rim.radius - 0.04), width + 0.009];
    const { count, twin, near: inside, far: outside, color } = spokes;
    for (let i = 0; i < count; i++) {
      for (const turn of twin > 0 ? [-twin, twin] : [0]) {
        kit.at(0, 0, 0, (i / count) * Math.PI * 2 + turn, () =>
          kit.quad(
            [-outside, y, far],
            [outside, y, far],
            [inside, y, near],
            [-inside, y, near],
            color,
          ),
        );
      }
    }
    kit.cylinder(0, y, 0, hub.radius, hub.radius - 0.004, 0.008, 6, hub.color);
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
  const car: Car = {
    cuts: (from, to) =>
      rows(spec)
        .filter((z) => z > from && z < to)
        .map((z) => profile(spec, z)),
    at: (z) => profile(spec, z),
  };
  spec.panels?.(body, car);
  spec.fittings(detail, car);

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
    {
      geometry: packed(wheel(first?.radius ?? 0.142, spec.wheel ?? ALLOY), false, false),
      material: 'Detail',
    },
  ]);
  for (const { name, x, z, radius } of VEHICLES[spec.kind].wheels) {
    writer.node(name, rim, [x, radius, z], x < 0);
  }
  for (const [name, kit] of Object.entries({ body, detail })) {
    console.info(`${spec.kind} ${name}: ${kit.triangles}`);
  }
  return writer.build('Paths of Our Lives');
}
