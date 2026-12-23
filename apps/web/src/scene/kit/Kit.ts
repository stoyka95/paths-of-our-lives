import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  IcosahedronGeometry,
  Matrix4,
  Sphere,
  Uint32BufferAttribute,
  Vector3,
} from 'three';

import { hidesNorth, NORTH } from './culling.ts';
import { seeded } from './random.ts';

export type Vec = readonly [number, number, number];

export interface Paint {
  color: string;
  /** Barva horní hrany plochy; bez ní je plocha jednobarevná. */
  top?: string;
  /** 0 = nesvítí, jinak náhodné číslo do 1: určuje, kdy se okno večer rozsvítí. */
  glow?: number;
  /** Okno, za kterým je vidět do pokoje; umí ho jen čtyřúhelník. */
  hasRoom?: boolean;
  /** Listí, které se přebarví podle ročního období. */
  leaf?: boolean;
  /** Jak moc se vrchol hýbe ve větru. */
  sway?: number;
  /** Kresba povrchu stěn a střech; počítá ji shader, geometrie nepřibude. */
  surface?: Surface;
  /** Končetina chodce: 1 a 2 se při chůzi střídají. */
  limb?: 1 | 2;
}

export type Surface =
  'plaster' | 'brick' | 'planks' | 'tiles' | 'stone' | 'metal' | 'gloss' | 'lamp';

/** Pořadí odpovídá číslům v `materials.ts`; 0 je hladká plocha. */
const SURFACES: readonly Surface[] = [
  'plaster',
  'brick',
  'planks',
  'tiles',
  'stone',
  'metal',
  'gloss',
  'lamp',
];

/** Číslo povrchu pro atribut `aEffect`; potřebují ho i modely načtené ze souboru. */
export const surfaceCode = (surface: Surface | undefined): number =>
  surface ? SURFACES.indexOf(surface) + 1 : 0;

type PaintLike = string | Paint;

const palette = new Map<string, Color>();

function linear(hex: string): Color {
  let color = palette.get(hex);
  if (!color) {
    color = new Color(hex);
    palette.set(hex, color);
  }
  return color;
}

const paintOf = (paint: PaintLike): Paint => (typeof paint === 'string' ? { color: paint } : paint);

/** Souřadnice, kterou plocha nese místo čísla povrchu a větru. */
type Mark = readonly [across: number, up: number];
/**
 * Rohy skla v pořadí, ve kterém `quad` dostává body: zleva dole proti směru hodin.
 * Vodorovná zůstává pod nejnižším číslem povrchu, svislá je o jednu výš, aby nebyla nula.
 */
const PANE_CORNERS: readonly Mark[] = [
  [0, 1],
  [0.4, 1],
  [0.4, 2],
  [0, 2],
];

/** Listí nikdy nesvítí, proto se do shaderu posílá jako záporná záře. */
const LEAF = -1;

const GROUND_SHADE = 0.8;
const GROUND_SHADE_HEIGHT = 1.1;

/** Rostoucí pole čísel: miliony čísel se do něj zapíšou několikrát rychleji než do běžného. */
class Numbers {
  private data = new Float32Array(1536);
  length = 0;

  push3(a: number, b: number, c: number): void {
    if (this.length + 3 > this.data.length) {
      const wider = new Float32Array(this.data.length * 2);
      wider.set(this.data);
      this.data = wider;
    }
    this.data[this.length++] = a;
    this.data[this.length++] = b;
    this.data[this.length++] = c;
  }

  at(i: number): number {
    return this.data[i] ?? 0;
  }

  attribute(): BufferAttribute {
    return new BufferAttribute(this.data.slice(0, this.length), 3);
  }
}

/**
 * Skládá jednoduché tvary do jedné geometrie s barvami ve vrcholech.
 * Celá čtvrť je tak jediné vykreslovací volání.
 */
export class Kit {
  private readonly positions = new Numbers();
  private readonly normals = new Numbers();
  private readonly colors = new Numbers();
  private readonly effects = new Numbers();
  private readonly solid: number[] = [];
  private readonly decor: number[] = [];
  private isDecor = false;
  private matrix = new Matrix4();
  private readonly shadeGround: boolean;

  /** `shadeGround` ztmaví paty staveb, aby seděly na zemi i bez zastínění koutů. */
  constructor({ shadeGround = true } = {}) {
    this.shadeGround = shadeGround;
  }

  get triangles(): number {
    return (this.solid.length + this.decor.length) / 3;
  }

  /** Plochy těsně na stěně nebo na zemi (okna, čáry): stín by nebyl vidět, tak ho nevrhají. */
  flat(draw: () => void): void {
    const outer = this.isDecor;
    this.isDecor = true;
    draw();
    this.isDecor = outer;
  }

  private face(...vertices: readonly number[]): void {
    const target = this.isDecor ? this.decor : this.solid;
    target.push(...vertices);
  }

  private get next(): number {
    return this.positions.length / 3;
  }

  /** Vše nakreslené uvnitř `draw` se posune a otočí kolem svislé osy. */
  at(x: number, y: number, z: number, rotation: number, draw: () => void, scale = 1): void {
    const outer = this.matrix;
    this.matrix = outer
      .clone()
      .multiply(new Matrix4().makeTranslation(x, y, z))
      .multiply(new Matrix4().makeRotationY(rotation))
      .multiply(new Matrix4().makeScale(scale, scale, scale));
    draw();
    this.matrix = outer;
  }

  tilt(x: number, y: number, z: number, axis: 'x' | 'z', angle: number, draw: () => void): void {
    const outer = this.matrix;
    const turn =
      axis === 'x' ? new Matrix4().makeRotationX(angle) : new Matrix4().makeRotationZ(angle);
    this.matrix = outer
      .clone()
      .multiply(new Matrix4().makeTranslation(x, y, z))
      .multiply(turn);
    draw();
    this.matrix = outer;
  }

  private vertex(position: Vec, normal: Vec, color: Color, paint: Paint, mark?: Mark): void {
    // Statisíce vrcholů, proto bez pomocných objektů.
    const m = this.matrix.elements;
    const [x, y, z] = position;
    const [i, j, k] = normal;
    const px = m[0] * x + m[4] * y + m[8] * z + m[12];
    const py = m[1] * x + m[5] * y + m[9] * z + m[13];
    const pz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const nx = m[0] * i + m[4] * j + m[8] * k;
    const ny = m[1] * i + m[5] * j + m[9] * k;
    const nz = m[2] * i + m[6] * j + m[10] * k;
    const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const shade =
      this.shadeGround && py < GROUND_SHADE_HEIGHT
        ? GROUND_SHADE + (1 - GROUND_SHADE) * Math.max(0, py / GROUND_SHADE_HEIGHT)
        : 1;
    this.positions.push3(px, py, pz);
    this.normals.push3(nx / size, ny / size, nz / size);
    this.colors.push3(color.r * shade, color.g * shade, color.b * shade);
    this.effects.push3(
      paint.leaf ? LEAF : (paint.glow ?? 0),
      mark ? mark[1] : paint.limb ? -paint.limb : (paint.sway ?? 0),
      mark ? mark[0] : surfaceCode(paint.surface),
    );
  }

  /** Trojúhelník proti směru hodin při pohledu zvenku. */
  triangle(a: Vec, b: Vec, c: Vec, paintLike: PaintLike, normals?: readonly [Vec, Vec, Vec]): void {
    const paint = paintOf(paintLike);
    const color = linear(paint.color);
    const top = paint.top ? linear(paint.top) : color;
    const flat = normalOf(a, b, c);
    const high = Math.max(a[1], b[1], c[1]);
    this.face(this.next, this.next + 1, this.next + 2);
    const toneOf = (at: Vec) => (paint.top !== undefined && at[1] > high - 1e-4 ? top : color);
    this.vertex(a, normals?.[0] ?? flat, toneOf(a), paint);
    this.vertex(b, normals?.[1] ?? flat, toneOf(b), paint);
    this.vertex(c, normals?.[2] ?? flat, toneOf(c), paint);
  }

  /** Rovinný čtyřúhelník; oba trojúhelníky sdílejí vrcholy. */
  quad(a: Vec, b: Vec, c: Vec, d: Vec, paintLike: PaintLike): void {
    const paint = paintOf(paintLike);
    const color = linear(paint.color);
    const top = paint.top ? linear(paint.top) : color;
    const normal = normalOf(a, b, c);
    const high = Math.max(a[1], b[1], c[1], d[1]);
    const i = this.next;
    this.face(i, i + 1, i + 2, i, i + 2, i + 3);
    for (const [corner, position] of [a, b, c, d].entries()) {
      const isTop = paint.top !== undefined && position[1] > high - 1e-4;
      // Okno zná svůj okraj, aby do něj shader nakreslil rám a pokoj za sklem.
      const pane = paint.hasRoom ? PANE_CORNERS[corner] : undefined;
      this.vertex(position, normal, isTop ? top : color, paint, pane);
    }
  }

  /** Pruh vozovky: a a b leží na jedné krajnici, c a d na druhé. */
  lane(a: Vec, b: Vec, c: Vec, d: Vec, color: string, half: number): void {
    const normal = normalOf(a, b, c);
    const tone = linear(color);
    const i = this.next;
    this.face(i, i + 1, i + 2, i, i + 2, i + 3);
    // Vzdálenost od osy silnice; shader podle ní kreslí stopy kol a prach u krajnice.
    for (const at of [a, b]) this.vertex(at, normal, tone, { color }, [half, 0]);
    for (const at of [c, d]) this.vertex(at, normal, tone, { color }, [-half, 0]);
  }

  /** Kvádr se zkosenými hranami; (x, y, z) je střed spodní stěny. */
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: PaintLike,
    { bevel = 0.05, roof }: { bevel?: number; roof?: PaintLike } = {},
  ): void {
    const b = Math.min(bevel, w / 3, h / 3, d / 3);
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    const top = roof ?? paint;
    if (b <= 0) {
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], paint);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], paint);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], paint);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], paint);
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
      return;
    }
    const yb = y1 - b;
    this.quad([x0 + b, y0, z1], [x1 - b, y0, z1], [x1 - b, yb, z1], [x0 + b, yb, z1], paint);
    this.quad([x1 - b, y0, z0], [x0 + b, y0, z0], [x0 + b, yb, z0], [x1 - b, yb, z0], paint);
    this.quad([x1, y0, z1 - b], [x1, y0, z0 + b], [x1, yb, z0 + b], [x1, yb, z1 - b], paint);
    this.quad([x0, y0, z0 + b], [x0, y0, z1 - b], [x0, yb, z1 - b], [x0, yb, z0 + b], paint);
    this.quad(
      [x0 + b, y1, z1 - b],
      [x1 - b, y1, z1 - b],
      [x1 - b, y1, z0 + b],
      [x0 + b, y1, z0 + b],
      top,
    );
    // Svislé hrany
    this.quad([x1 - b, y0, z1], [x1, y0, z1 - b], [x1, yb, z1 - b], [x1 - b, yb, z1], paint);
    this.quad([x1, y0, z0 + b], [x1 - b, y0, z0], [x1 - b, yb, z0], [x1, yb, z0 + b], paint);
    this.quad([x0 + b, y0, z0], [x0, y0, z0 + b], [x0, yb, z0 + b], [x0 + b, yb, z0], paint);
    this.quad([x0, y0, z1 - b], [x0 + b, y0, z1], [x0 + b, yb, z1], [x0, yb, z1 - b], paint);
    // Horní hrany
    this.quad([x0 + b, yb, z1], [x1 - b, yb, z1], [x1 - b, y1, z1 - b], [x0 + b, y1, z1 - b], top);
    this.quad([x1 - b, yb, z0], [x0 + b, yb, z0], [x0 + b, y1, z0 + b], [x1 - b, y1, z0 + b], top);
    this.quad([x1, yb, z1 - b], [x1, yb, z0 + b], [x1 - b, y1, z0 + b], [x1 - b, y1, z1 - b], top);
    this.quad([x0, yb, z0 + b], [x0, yb, z1 - b], [x0 + b, y1, z1 - b], [x0 + b, y1, z0 + b], top);
    this.triangle([x1 - b, yb, z1], [x1, yb, z1 - b], [x1 - b, y1, z1 - b], top);
    this.triangle([x1, yb, z0 + b], [x1 - b, yb, z0], [x1 - b, y1, z0 + b], top);
    this.triangle([x0 + b, yb, z0], [x0, yb, z0 + b], [x0 + b, y1, z0 + b], top);
    this.triangle([x0, yb, z1 - b], [x0 + b, yb, z1], [x0 + b, y1, z1 - b], top);
  }

  /** Komolý jehlan: valbová střecha, sokl nebo špička věže. */
  frustum(
    x: number,
    y: number,
    z: number,
    bottom: readonly [number, number],
    top: readonly [number, number],
    h: number,
    paint: PaintLike,
  ): void {
    const [w0, d0] = [bottom[0] / 2, bottom[1] / 2];
    const [w1, d1] = [top[0] / 2, top[1] / 2];
    const t = y + h;
    this.quad(
      [x - w0, y, z + d0],
      [x + w0, y, z + d0],
      [x + w1, t, z + d1],
      [x - w1, t, z + d1],
      paint,
    );
    this.quad(
      [x + w0, y, z - d0],
      [x - w0, y, z - d0],
      [x - w1, t, z - d1],
      [x + w1, t, z - d1],
      paint,
    );
    this.quad(
      [x + w0, y, z + d0],
      [x + w0, y, z - d0],
      [x + w1, t, z - d1],
      [x + w1, t, z + d1],
      paint,
    );
    this.quad(
      [x - w0, y, z - d0],
      [x - w0, y, z + d0],
      [x - w1, t, z + d1],
      [x - w1, t, z - d1],
      paint,
    );
    if (w1 > 0.01 && d1 > 0.01) {
      this.quad(
        [x - w1, t, z + d1],
        [x + w1, t, z + d1],
        [x + w1, t, z - d1],
        [x - w1, t, z - d1],
        paint,
      );
    }
  }

  /** Sedlová střecha s přesahem a tloušťkou; hřeben běží podél osy x. */
  gable(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    cover: PaintLike,
    wall: PaintLike,
    { overhang = 0.15, thickness = 0.1 }: { overhang?: number; thickness?: number } = {},
  ): void {
    const half = d / 2;
    const roof: Paint = { surface: 'tiles', ...paintOf(cover) };
    this.triangle([x + w / 2, y, z + half], [x + w / 2, y, z - half], [x + w / 2, y + h, z], wall);
    this.triangle([x - w / 2, y, z - half], [x - w / 2, y, z + half], [x - w / 2, y + h, z], wall);
    const x0 = x - w / 2 - overhang;
    const x1 = x + w / 2 + overhang;
    const drop = (overhang * h) / half;
    const [ze, ye] = [half + overhang, y - drop];
    const [yr, t] = [y + h, thickness];
    this.quad([x0, ye + t, z + ze], [x1, ye + t, z + ze], [x1, yr + t, z], [x0, yr + t, z], roof);
    this.quad([x1, ye + t, z - ze], [x0, ye + t, z - ze], [x0, yr + t, z], [x1, yr + t, z], roof);
    // Spodní strana přesahu je vidět zpod protější poloviny střechy.
    this.quad([x0, yr, z], [x1, yr, z], [x1, ye, z + ze], [x0, ye, z + ze], roof);
    this.quad([x1, yr, z], [x0, yr, z], [x0, ye, z - ze], [x1, ye, z - ze], roof);
    this.quad([x0, ye, z + ze], [x1, ye, z + ze], [x1, ye + t, z + ze], [x0, ye + t, z + ze], roof);
    this.quad([x1, ye, z - ze], [x0, ye, z - ze], [x0, ye + t, z - ze], [x1, ye + t, z - ze], roof);
    this.quad([x1, ye, z + ze], [x1, yr, z], [x1, yr + t, z], [x1, ye + t, z + ze], roof);
    this.quad([x1, yr, z], [x1, ye, z - ze], [x1, ye + t, z - ze], [x1, yr + t, z], roof);
    this.quad([x0, yr, z], [x0, ye, z + ze], [x0, ye + t, z + ze], [x0, yr + t, z], roof);
    this.quad([x0, ye, z - ze], [x0, yr, z], [x0, yr + t, z], [x0, ye + t, z - ze], roof);
  }

  cylinder(
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    h: number,
    segments: number,
    paint: PaintLike,
    cap: PaintLike | null = paint,
  ): void {
    const slope = (bottom - top) / h;
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const b = ((i + 1) / segments) * Math.PI * 2;
      const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
      const na: Vec = [sa, slope, ca];
      const nb: Vec = [sb, slope, cb];
      const p0: Vec = [x + sa * bottom, y, z + ca * bottom];
      const p1: Vec = [x + sb * bottom, y, z + cb * bottom];
      const p2: Vec = [x + sb * top, y + h, z + cb * top];
      const p3: Vec = [x + sa * top, y + h, z + ca * top];
      this.triangle(p0, p1, p2, paint, [na, nb, nb]);
      if (top > 0.001) {
        this.triangle(p0, p2, p3, paint, [na, nb, na]);
        if (cap) this.triangle([x, y + h, z], p3, p2, cap);
      }
    }
  }

  /** Koule nebo její část; `squash` ji zploští, `from` = 0 je plná koule, 0,5 kopule. */
  ball(
    x: number,
    y: number,
    z: number,
    r: number,
    paint: PaintLike,
    { segments = 8, rings = 5, squash = 1, from = 0 } = {},
  ): void {
    const at = (ring: number, segment: number): { p: Vec; n: Vec } => {
      const phi = Math.PI * (from + (1 - from) * (ring / rings)) - Math.PI / 2;
      const theta = (segment / segments) * Math.PI * 2;
      const n: Vec = [
        Math.cos(phi) * Math.sin(theta),
        Math.sin(phi),
        Math.cos(phi) * Math.cos(theta),
      ];
      return { p: [x + n[0] * r, y + n[1] * r * squash, z + n[2] * r], n };
    };
    const info = paintOf(paint);
    const [low, high] = [info.color, info.top ?? info.color];
    for (let ring = 0; ring < rings; ring++) {
      const color = mixHex(low, high, (ring + 0.5) / rings);
      const shaded: Paint = { ...info, color };
      delete shaded.top;
      for (let s = 0; s < segments; s++) {
        const [a, b, c, d] = [at(ring, s), at(ring, s + 1), at(ring + 1, s + 1), at(ring + 1, s)];
        if (ring > 0 || from > 0) this.triangle(a.p, b.p, c.p, shaded, [a.n, b.n, c.n]);
        if (ring < rings - 1) this.triangle(a.p, c.p, d.p, shaded, [a.n, c.n, d.n]);
        else if (ring === 0 && from === 0) this.triangle(a.p, c.p, d.p, shaded, [a.n, c.n, d.n]);
      }
    }
  }

  /**
   * Koruna z několika shluků listí. Stíní se jako jeden celek: dole a uvnitř tmavší,
   * nahoře světlejší, takže nevypadá jako hromada koulí.
   */
  crown(lobes: readonly Lobe[], paint: Paint, leaves?: Leaves): void {
    const [low, high] = [linear(paint.color), linear(paint.top ?? paint.color)];
    const bottom = Math.min(...lobes.map(([, y, , r]) => y - r));
    const height = Math.max(...lobes.map(([, y, , r]) => y + r)) - bottom;
    const middle = lobes.reduce((sum, [, y]) => sum + y, 0) / lobes.length;
    const tone = new Color();
    const shadeAt = (at: Vec) => {
      const rise = (at[1] - bottom) / height;
      const spread = Math.hypot(at[0], (at[1] - middle) * 1.1, at[2]) / (height * 0.55);
      const light = Math.min(1, Math.max(0, rise * 0.78 + (spread - 0.7) * 0.5));
      return tone
        .copy(low)
        .lerp(high, light)
        .multiplyScalar(0.74 + 0.3 * Math.min(1, spread));
    };
    if (leaves) this.leaves(lobes, paint, leaves, shadeAt);
    for (const [x, y, z, r, detail] of lobes) {
      const positions = sphereOf(detail);
      // Pod větvičkami stačí menší tmavé jádro, aby korunou neprosvítalo nebe.
      const core = leaves ? r * 0.86 : r;
      for (let i = 0; i < positions.length; i += 3) {
        const [dx, dy, dz] = [positions[i] ?? 0, positions[i + 1] ?? 0, positions[i + 2] ?? 0];
        if (i % 9 === 0) this.face(this.next, this.next + 1, this.next + 2);
        // Povrch se zvlní podle směru, sousední trojúhelníky proto zůstanou spojené.
        const bump = 1 + 0.09 * Math.sin(dx * 7 + x * 5) * Math.sin(dy * 6 + 1) * Math.sin(dz * 7);
        const at: Vec = [x + dx * core * bump, y + dy * core * bump * 0.94, z + dz * core * bump];
        const shade = shadeAt(at);
        // Pod listím je koruna tmavší, trsy z ní proto vystoupí.
        if (leaves) shade.multiplyScalar(0.62);
        this.vertex(at, [dx + at[0] * 0.35, dy + 0.15, dz + at[2] * 0.35], shade, paint);
      }
    }
  }

  /** Větvičky na povrchu shluků: rozbijí hladký obrys koule. */
  private leaves(
    lobes: readonly Lobe[],
    paint: Paint,
    { count, size }: Leaves,
    shadeAt: (at: Vec) => Color,
  ): void {
    const random = seeded(count * 7 + lobes.length);
    for (const [x, y, z, r] of lobes) {
      for (let i = 0; i < count; i++) {
        // Rovnoměrně po kouli, zespodu jen tam, kam je vidět.
        const lift = 1 - ((i + random()) / count) * 1.7;
        const turn = i * 2.39996 + random() * 0.8;
        const flat = Math.sqrt(Math.max(0, 1 - lift * lift));
        const out: Vec = [Math.sin(turn) * flat, lift, Math.cos(turn) * flat];
        const reach = r * (0.68 + random() * 0.2);
        const at: Vec = [x + out[0] * reach, y + out[1] * reach * 0.94, z + out[2] * reach];
        const outside: Vec = [x + out[0] * r, y + out[1] * r, z + out[2] * r];
        const shade = shadeAt(outside)
          .clone()
          .multiplyScalar(0.94 + random() * 0.24);
        const normal: Vec = [out[0] + at[0] * 0.35, out[1] + 0.3, out[2] + at[2] * 0.35];
        this.sprig('leaves', at, normal, r * size * (0.85 + random() * 0.35), shade, paint);
      }
    }
  }

  /**
   * Větvička nebo trs trávy: čtyři vrcholy ve společném středu. Teprve shader je rozevře
   * do čtverce natočeného ke kameře, proto je koruna listnatá ze všech stran a levná.
   * Kreslí ji jen `leafMaterial`.
   */
  sprig(sheet: Sprig, at: Vec, normal: Vec, half: number, tone: Color | string, paint: Paint) {
    const color = typeof tone === 'string' ? linear(tone) : tone;
    const i = this.next;
    this.face(i, i + 1, i + 2, i, i + 2, i + 3);
    for (let corner = 0; corner < 4; corner++) {
      this.vertex(at, normal, color, paint, [1 + SPRIGS.indexOf(sheet) * 4 + corner, half]);
    }
  }

  /** Přidá hotovou geometrii (například vytažený profil karoserie) jednou barvou. */
  shape(geometry: BufferGeometry, paint: PaintLike): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const info = paintOf(paint);
    const color = linear(info.color);
    for (let i = 0; i < position.count; i++) {
      if (i % 3 === 0) this.face(this.next, this.next + 1, this.next + 2);
      this.vertex(
        [position.getX(i), position.getY(i), position.getZ(i)],
        [normal.getX(i), normal.getY(i), normal.getZ(i)],
        color,
        info,
      );
    }
  }

  /** Svislá plocha otočená k severu, tedy zády ke kameře, která stojí na jihu. */
  private facesNorth(a: number, b: number, c: number): boolean {
    const at = this.positions;
    const [ax, ay, az] = [at.at(a * 3), at.at(a * 3 + 1), at.at(a * 3 + 2)];
    const [ux, uy, uz] = [at.at(b * 3) - ax, at.at(b * 3 + 1) - ay, at.at(b * 3 + 2) - az];
    const [vx, vy, vz] = [at.at(c * 3) - ax, at.at(c * 3 + 1) - ay, at.at(c * 3 + 2) - az];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const size = Math.sqrt(x * x + y * y + z * z) || 1;
    return z / size < -NORTH && y / size < 0.02;
  }

  /** Rozdělí trojúhelníky na severní a ostatní. */
  private sortNorth(faces: readonly number[]): { north: number[]; rest: number[] } {
    const [north, rest]: [number[], number[]] = [[], []];
    for (let i = 0; i < faces.length; i += 3) {
      const [a = 0, b = 0, c = 0] = [faces[i], faces[i + 1], faces[i + 2]];
      (this.facesNorth(a, b, c) ? north : rest).push(a, b, c);
    }
    return { north, rest };
  }

  /**
   * `isStill`: geometrie se ve scéně neotáčí, severní stěny proto jdou vynechat, když na ně
   * kamera nevidí. Leží na začátku a na konci indexu, uprostřed zbude souvislý rozsah.
   */
  build({ isStill = false } = {}): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.positions.attribute());
    geometry.setAttribute('normal', this.normals.attribute());
    geometry.setAttribute('color', this.colors.attribute());
    geometry.setAttribute('aEffect', this.effects.attribute());
    const solid = isStill ? this.sortNorth(this.solid) : { north: [], rest: this.solid };
    const decor = isStill ? this.sortNorth(this.decor) : { north: [], rest: this.decor };
    const index = [solid.north, solid.rest, decor.rest, decor.north].flat();
    geometry.setIndex(new Uint32BufferAttribute(index, 1));
    geometry.userData = {
      casters: this.solid.length,
      southStart: solid.north.length,
      southCount: solid.rest.length + decor.rest.length,
    };
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/**
 * Rozdělí geometrii z `Kit.build` na čtverce mapy. Vrcholy mají společné, liší se jen index,
 * takže se kreslí jen čtverce v záběru a paměť neroste.
 */
export function splitByCell(whole: BufferGeometry, cell: number): BufferGeometry[] {
  const { casters, southStart, southCount } = whole.userData;
  const ends = [Number(southStart), Number(casters), Number(southStart) + Number(southCount)];
  const index = whole.getIndex();
  const position = whole.getAttribute('position');
  if (!index) return [whole];
  const cells = new Map<string, [number[], number[], number[], number[]]>();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const x = position.getX(a) + position.getX(b) + position.getX(c);
    const z = position.getZ(a) + position.getZ(b) + position.getZ(c);
    const key = `${Math.floor(x / 3 / cell)} ${Math.floor(z / 3 / cell)}`;
    const parts = cells.get(key) ?? [[], [], [], []];
    cells.set(key, parts);
    // Pořadí částí odpovídá `Kit.build`: severní a ostatní plné, ostatní a severní ploché.
    parts[ends.filter((end) => i >= end).length as 0 | 1 | 2 | 3].push(a, b, c);
  }
  return [...cells.values()].map(([north, solid, decor, decorNorth]) => {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(whole.attributes)) {
      geometry.setAttribute(name, attribute);
    }
    const all = [north, solid, decor, decorNorth].flat();
    geometry.setIndex(new Uint32BufferAttribute(all, 1));
    geometry.userData = {
      casters: north.length + solid.length,
      southStart: north.length,
      southCount: solid.length + decor.length,
    };
    const box = new Box3();
    const point = new Vector3();
    for (const corner of all) box.expandByPoint(point.fromBufferAttribute(position, corner));
    geometry.boundingSphere = box.getBoundingSphere(new Sphere());
    return geometry;
  });
}

/**
 * Do mapy stínů pustí jen části, které stín opravdu vrhají (viz `Kit.flat`), a do obrazu
 * jen stěny, na které kamera může vidět (viz `Kit.build`).
 * Použití: `<mesh geometry={kit.build()} {...castSolids} />`.
 */
export const castSolids = {
  castShadow: true,
  onBeforeShadow: (
    _: unknown,
    __: unknown,
    ___: unknown,
    ____: unknown,
    geometry: BufferGeometry,
  ) => geometry.setDrawRange(0, Number(geometry.userData.casters)),
  onAfterShadow: (_: unknown, __: unknown, ___: unknown, ____: unknown, geometry: BufferGeometry) =>
    geometry.setDrawRange(0, Number.POSITIVE_INFINITY),
  onBeforeRender: (_: unknown, __: unknown, camera: Camera, geometry: BufferGeometry) => {
    const { southStart, southCount } = geometry.userData;
    if (hidesNorth(camera)) geometry.setDrawRange(Number(southStart), Number(southCount));
    else geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
  },
};

function normalOf(a: Vec, b: Vec, c: Vec): Vec {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: Vec = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const size = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
  return [n[0] / size, n[1] / size, n[2] / size];
}

/** Shluk listí: střed, poloměr a jemnost (0 = 20 trojúhelníků, 1 = 80). */
export type Lobe = readonly [x: number, y: number, z: number, r: number, detail: 0 | 1];

/** Trsy listí: počet na jeden shluk a velikost. */
/** Kresby větviček ve stejném pořadí jako poslední vrstvy v `surfaces.ts`. */
export const SPRIGS = ['leaves', 'needles', 'blades'] as const;
type Sprig = (typeof SPRIGS)[number];

export interface Leaves {
  /** Kolik větviček má každý shluk a jak jsou velké proti jeho poloměru. */
  count: number;
  size: number;
}

const spheres = new Map<number, ArrayLike<number>>();

function sphereOf(detail: number): ArrayLike<number> {
  let positions = spheres.get(detail);
  if (!positions) {
    positions = new IcosahedronGeometry(1, detail).getAttribute('position').array;
    spheres.set(detail, positions);
  }
  return positions;
}

const mixed = new Map<string, string>();

export function mixHex(a: string, b: string, t: number): string {
  if (a === b) return a;
  const key = `${a}${b}${t.toFixed(2)}`;
  let result = mixed.get(key);
  if (!result) {
    result = `#${linear(a).clone().lerp(linear(b), t).getHexString()}`;
    mixed.set(key, result);
  }
  return result;
}
