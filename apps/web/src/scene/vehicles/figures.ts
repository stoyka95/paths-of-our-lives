import type { Avatar, AvatarLook } from '@paths/engine';
import { HAIR_HEX, SKIN_HEX } from '../../ui/avatars.ts';
import type { Kit } from '../kit/Kit.ts';

/**
 * Kam se kreslí jednotlivé části. Ve scéně je to jedna geometrie; portréty pro rozhraní
 * mají pleť a vlasy zvlášť, aby je šlo přebarvit bez nového obrázku.
 */
export interface FigureLayers {
  skin: Kit;
  hair: Kit;
  rest: Kit;
}

export interface FigureOptions {
  size: number;
  isDriving: boolean;
  /** Portrét: hladší tvary, obočí, ústa a jiskra v oku, které na mapě nejsou vidět. */
  isFine?: boolean;
  /** Pleť a vlasy bíle: odstín jim dodá až rozhraní. */
  isBlank?: boolean;
}

interface Colors {
  skin: string;
  hair: string;
}

const BLANK = '#ffffff';
const EYES = '#2a2420';
const WHITE = '#f7f8f9';
const DARK = '#2b323b';
const GOLD = '#e6b84c';
const METAL = '#b8c3cd';

type Outfit = 'tee' | 'shirt' | 'hoodie' | 'suit' | 'jacket' | 'chef' | 'space' | 'robot';

interface Style {
  outfit: Outfit;
  clothes: string;
  /** Druhá barva: límec, čepice, šátek. */
  accent: string;
}

const STYLES: Readonly<Record<AvatarLook, Style>> = {
  crop: { outfit: 'tee', clothes: '#3f8f98', accent: '#f4efe4' },
  fringe: { outfit: 'shirt', clothes: '#d9604f', accent: '#f7f8f9' },
  bun: { outfit: 'jacket', clothes: '#9a7fc4', accent: '#f4efe4' },
  curls: { outfit: 'hoodie', clothes: '#e6b84c', accent: '#c99a2e' },
  afro: { outfit: 'tee', clothes: '#d97b2f', accent: '#f4efe4' },
  ponytail: { outfit: 'hoodie', clothes: '#4f9d6b', accent: '#3b7d53' },
  braids: { outfit: 'shirt', clothes: '#4a78b5', accent: '#f7f8f9' },
  mohawk: { outfit: 'jacket', clothes: '#2f3640', accent: '#c8463c' },
  beard: { outfit: 'shirt', clothes: '#a8463a', accent: '#e9d9b4' },
  glasses: { outfit: 'suit', clothes: '#34445c', accent: '#c8463c' },
  moustache: { outfit: 'jacket', clothes: '#7a6248', accent: '#e9d9b4' },
  cap: { outfit: 'hoodie', clothes: '#5c6b7a', accent: '#d9453c' },
  beanie: { outfit: 'jacket', clothes: '#c2703d', accent: '#2f7f86' },
  hat: { outfit: 'shirt', clothes: '#f1e6cf', accent: '#8a5a34' },
  headphones: { outfit: 'hoodie', clothes: '#7c59c9', accent: '#5f41a6' },
  scarf: { outfit: 'jacket', clothes: '#35607a', accent: '#d98aa0' },
  chef: { outfit: 'chef', clothes: '#f7f8f9', accent: '#c8463c' },
  pirate: { outfit: 'shirt', clothes: '#f4efe4', accent: '#b8322f' },
  astronaut: { outfit: 'space', clothes: '#eef1f4', accent: '#e8702a' },
  robot: { outfit: 'robot', clothes: '#8fa1b3', accent: '#38c6d9' },
};

/** Výška středu hlavy a její poloměr na postavě o velikosti 1. */
export const HEAD = { y: 0.206, r: 0.066 } as const;

/** Sedící postava čelem k -z: tělo, ruce, tvář, účes a doplňky. */
export function drawFigure(
  layers: FigureLayers,
  avatar: Avatar,
  { size, isDriving, isFine = false, isBlank = false }: FigureOptions,
): void {
  const colors: Colors = isBlank
    ? { skin: BLANK, hair: BLANK }
    : { skin: SKIN_HEX[avatar.skin], hair: HAIR_HEX[avatar.hair] };
  const style = STYLES[avatar.look];
  const all = (x: number, y: number, z: number, scale: number, draw: () => void) =>
    inside(layers, x, y, z, scale, draw);
  all(0, 0, 0, size, () => {
    drawBody(layers, style, colors, isDriving, isFine);
    // Dál se kreslí v poloměrech hlavy: střed je v nule a obličej na -z.
    all(0, HEAD.y, 0, HEAD.r, () => {
      drawFace(layers, avatar.look, colors, isFine);
      drawLook(layers, avatar.look, style, colors, isFine);
    });
  });
}

/** Stejný posun ve všech vrstvách; ve scéně jsou všechny tři totožné. */
function inside(
  layers: FigureLayers,
  x: number,
  y: number,
  z: number,
  scale: number,
  draw: () => void,
): void {
  const kits = [...new Set([layers.skin, layers.hair, layers.rest])];
  const enter = (i: number): void => {
    const kit = kits[i];
    if (kit) kit.at(x, y, z, 0, () => enter(i + 1), scale);
    else draw();
  };
  enter(0);
}

function drawBody(
  { skin, rest }: FigureLayers,
  { outfit, clothes, accent }: Style,
  colors: Colors,
  isDriving: boolean,
  isFine: boolean,
): void {
  const segments = isFine ? 36 : 8;
  rest.cylinder(0, 0, 0, 0.074, 0.07, 0.085, segments, clothes, null);
  rest.ball(0, 0.085, 0, 0.07, clothes, {
    segments,
    rings: isFine ? 12 : 2,
    squash: 0.82,
    from: 0.5,
  });
  if (isFine) {
    const [neck, tone] = outfit === 'robot' ? [rest, METAL] : [skin, colors.skin];
    neck.cylinder(0, 0.13, 0, 0.026, 0.026, 0.03, 16, tone);
  }
  // Řidič drží volant, ostatní mají ruce v klíně.
  const [reach, lift] = isDriving ? [0.1, 0.075] : [0.06, 0.035];
  const hand = outfit === 'robot' ? METAL : outfit === 'space' ? accent : colors.skin;
  for (const side of [-1, 1]) {
    // Paže jde od ramene k lokti a odtud dopředu; na mapě stačí předloktí.
    if (isFine) {
      rest.ball(side * 0.066, 0.106, 0, 0.03, clothes, { segments: 26, rings: 18 });
      rest.tilt(side * 0.066, 0.106, 0, 'z', Math.PI + side * 0.3, () =>
        rest.cylinder(0, 0, 0, 0.03, 0.026, 0.062, 26, clothes),
      );
    }
    rest.box(side * 0.074, lift, -reach / 2, 0.034, 0.038, reach, clothes, {
      bevel: isFine ? 0.012 : 0,
    });
    (hand === colors.skin ? skin : rest).ball(side * 0.07, lift + 0.019, -reach, 0.021, hand, {
      segments: isFine ? 16 : 5,
      rings: isFine ? 11 : 3,
    });
  }
  drawOutfit(rest, outfit, accent, isFine);
}

/** Drobnosti na hrudi, podle kterých se poznají na telefonu, ne na mapě. */
function drawOutfit(kit: Kit, outfit: Outfit, accent: string, isFine: boolean): void {
  if (outfit === 'hoodie') {
    kit.ball(0, 0.128, 0.02, 0.056, accent, {
      segments: isFine ? 22 : 7,
      rings: isFine ? 10 : 3,
      squash: 0.55,
    });
  }
  if (outfit === 'space') {
    kit.cylinder(0, 0.122, 0, 0.056, 0.052, 0.022, isFine ? 26 : 8, accent);
    kit.box(0, 0.055, -0.072, 0.05, 0.034, 0.014, accent, { bevel: 0.004 });
  }
  if (!isFine) return;
  if (outfit === 'tee') kit.cylinder(0, 0.139, 0, 0.036, 0.03, 0.007, 26, accent);
  if (outfit === 'shirt' || outfit === 'suit' || outfit === 'chef') {
    for (const side of [-1, 1]) {
      kit.at(side * 0.018, 0.13, -0.034, side * 0.5, () =>
        kit.box(0, 0, 0, 0.034, 0.02, 0.012, outfit === 'chef' ? accent : WHITE, { bevel: 0.004 }),
      );
    }
  }
  if (outfit === 'suit') {
    // Náprsenka kopíruje oblý hrudník, proto je z tenkých proužků nad sebou.
    const strips = 26;
    for (let i = 0; i < strips; i++) {
      const y = 0.076 + (i / strips) * 0.06;
      const z = Math.min(-0.034, -Math.sqrt(Math.max(0, 1 - ((y - 0.085) / 0.0574) ** 2)) * 0.07);
      const share = i / strips;
      kit.box(0, y, z, 0.016 + share * 0.034, 0.0026, 0.01, WHITE, { bevel: 0 });
      kit.box(0, y, z - 0.005, share > 0.86 ? 0.017 : 0.012, 0.0026, 0.007, accent, { bevel: 0 });
    }
  }
  if (outfit === 'chef') {
    for (const side of [-1, 1]) {
      for (const y of [0.05, 0.075, 0.1])
        kit.ball(side * 0.02, y, -0.072 + (y - 0.05) * 0.24, 0.006, accent, { segments: 8 });
    }
  }
  if (outfit === 'jacket') {
    kit.cylinder(0, 0.128, 0, 0.046, 0.05, 0.022, 26, accent);
  }
  if (outfit === 'robot') {
    kit.box(0, 0.045, -0.068, 0.062, 0.05, 0.016, DARK, { bevel: 0.006 });
    for (const [x, color] of [
      [-0.016, accent],
      [0, GOLD],
      [0.016, '#e0564a'],
    ] as const)
      kit.ball(x, 0.07, -0.078, 0.006, color, { segments: 10 });
  }
}

/** Hlava bez účesu: tvář, uši, nos, oči a na portrétu i výraz. */
function drawFace(layers: FigureLayers, look: AvatarLook, colors: Colors, isFine: boolean): void {
  const { skin, hair, rest } = layers;
  if (look === 'robot') return;
  skin.ball(0, 0, 0, 1, colors.skin, {
    segments: isFine ? 40 : 9,
    rings: isFine ? 26 : 6,
    squash: 1.04,
  });
  const hidesEars = look === 'scarf' || look === 'astronaut' || look === 'afro';
  if (!hidesEars && isFine) {
    for (const side of [-1, 1])
      skin.ball(side * 0.98, -0.08, 0.06, 0.2, colors.skin, { segments: 14, rings: 10 });
  }
  skin.ball(0, -0.16, -1.0, isFine ? 0.15 : 0.17, colors.skin, {
    segments: isFine ? 16 : 4,
    rings: isFine ? 10 : 3,
  });
  for (const side of [-1, 1]) {
    if (look === 'pirate' && side === 1) continue;
    if (!isFine) {
      rest.box(side * 0.38, -0.02, -0.92, 0.2, 0.3, 0.12, EYES, { bevel: 0 });
      continue;
    }
    rest.ball(side * 0.36, 0.06, -0.895, 0.135, EYES, { segments: 18, rings: 12, squash: 1.25 });
    rest.ball(side * 0.36 - 0.045, 0.125, -1.01, 0.04, WHITE, { segments: 10, rings: 7 });
    const [brows, tone] = showsBrows(look) ? [hair, colors.hair] : [rest, DARK];
    brows.at(side * 0.37, 0.33, -0.93, -side * 0.36, () =>
      brows.box(0, 0, 0, 0.3, 0.07, 0.08, tone, { bevel: 0.03 }),
    );
  }
  if (isFine) smile(rest, look === 'beard' ? 1.1 : 1);
}

const showsBrows = (look: AvatarLook) => look !== 'scarf' && look !== 'astronaut';

/** Úsměv jako krátký oblouk na povrchu hlavy. */
function smile(kit: Kit, radius: number): void {
  const steps = 19;
  for (let i = 0; i < steps; i++) {
    const share = (i / (steps - 1)) * 2 - 1;
    const x = share * 0.27;
    const y = -0.47 + share * share * 0.1;
    const z = -Math.sqrt(Math.max(0, radius * radius - x * x - (y / 1.04) ** 2));
    kit.ball(x, y, z, 0.036, '#8c3b34', { segments: 8, rings: 6 });
  }
}

/** Tenký kroužek kolmý k ose z: obroučky brýlí. */
function ring(kit: Kit, x: number, y: number, z: number, r: number, color: string): void {
  const steps = 60;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    kit.ball(x + Math.cos(angle) * r, y + Math.sin(angle) * r, z, 0.042, color, {
      segments: 8,
      rings: 6,
    });
  }
}

type Blob = readonly [x: number, y: number, z: number, r: number, squash?: number];

/** Účesy a doplňky. Souřadnice jsou v poloměrech hlavy. */
function drawLook(
  { hair, rest }: FigureLayers,
  look: AvatarLook,
  { accent }: Style,
  colors: Colors,
  isFine: boolean,
): void {
  const [segments, rings] = isFine ? [34, 20] : [9, 4];
  const blobs = (kit: Kit, color: string, items: readonly Blob[]) => {
    for (const [x, y, z, r, squash = 1] of items) {
      kit.ball(x, y, z, r, color, {
        segments: isFine ? 22 : r > 0.6 ? 7 : 5,
        rings: isFine ? 14 : r > 0.6 ? 4 : 3,
        squash,
      });
    }
  };
  const locks = (items: readonly Blob[]) => blobs(hair, colors.hair, items);
  /** Vlasy na temeni; nad čelem končí tam, kde z nich vystoupí hlava. */
  const top = (r = 1.09, y = 0.2, z = 0.19, from = 0.46) =>
    hair.ball(0, y, z, r, colors.hair, { segments, rings, from });
  const crown = (kit: Kit, color: string, r: number, y: number, z: number, from: number) =>
    kit.ball(0, y, z, r, color, { segments, rings, from });
  /** Vlasy, které koukají zpod čepice. */
  const underHat = () =>
    locks([
      [-0.82, -0.02, 0.32, 0.36],
      [0.82, -0.02, 0.32, 0.36],
      [0, -0.12, 0.72, 0.56],
    ]);

  switch (look) {
    case 'crop':
      top();
      locks([
        [-0.3, 0.98, -0.5, 0.4, 0.8],
        [0.2, 1.06, -0.52, 0.46, 0.8],
      ]);
      break;
    case 'glasses':
      top();
      locks([
        [0.34, 0.92, -0.46, 0.5, 0.62],
        [-0.42, 0.8, -0.44, 0.36, 0.7],
      ]);
      if (isFine) {
        for (const side of [-1, 1]) {
          ring(rest, side * 0.4, 0.04, -1.04, 0.3, DARK);
          rest.box(side * 0.86, 0.06, -0.52, 0.05, 0.07, 0.95, DARK, { bevel: 0 });
        }
        rest.box(0, 0.04, -1.08, 0.2, 0.06, 0.05, DARK, { bevel: 0 });
      } else {
        rest.box(0, 0.12, -1.02, 1.5, 0.1, 0.08, DARK, { bevel: 0 });
      }
      break;
    case 'fringe':
      top(1.12);
      locks([
        [0, -0.3, 0.46, 0.92, 1.15],
        [-0.86, -0.42, 0.1, 0.36, 2],
        [0.86, -0.42, 0.1, 0.36, 2],
        [0, 0.7, -0.52, 0.66, 0.5],
      ]);
      break;
    case 'bun':
      top();
      locks([[0, 1.32, 0.36, 0.46]]);
      if (isFine) rest.cylinder(0, 1.0, 0.33, 0.34, 0.34, 0.09, 24, accent);
      break;
    case 'curls':
      top(1.06);
      locks(
        Array.from({ length: isFine ? 26 : 9 }, (_, i): Blob => {
          // Spirála po temeni a po stranách, obličej zůstane volný.
          const count = isFine ? 26 : 9;
          const lift = 1 - (i / count) * 1.25;
          const around = i * 2.399;
          const flat = Math.sqrt(Math.max(0, 1 - lift * lift));
          const z = Math.cos(around) * flat;
          return [
            Math.sin(around) * flat * 1.08,
            0.24 + lift * 0.95,
            0.2 + (z < -0.55 && lift < 0.45 ? 0.5 : z) * 0.98,
            isFine ? 0.36 : 0.5,
          ];
        }),
      );
      break;
    case 'afro':
      hair.ball(0, 0.56, 0.6, 1.42, colors.hair, {
        segments: isFine ? 40 : 10,
        rings: isFine ? 26 : 7,
      });
      break;
    case 'ponytail':
      top();
      locks([
        [-0.34, 0.86, -0.46, 0.4, 0.7],
        [0.45, 1.0, 0.86, 0.36],
        [0.72, 0.62, 1.12, 0.34],
        [0.86, 0.08, 1.14, 0.28],
        [0.9, -0.38, 1.04, 0.2],
      ]);
      if (isFine) rest.ball(0.36, 0.94, 0.72, 0.2, accent, { segments: 16, rings: 10 });
      break;
    case 'braids':
      top();
      for (const side of [-1, 1]) {
        locks([
          [side * 0.95, -0.2, -0.02, 0.27],
          [side * 1.04, -0.6, -0.1, 0.25],
          [side * 1.08, -0.98, -0.18, 0.23],
          [side * 1.08, -1.46, -0.26, 0.17],
        ]);
        rest.ball(side * 1.08, -1.24, -0.23, 0.15, accent, {
          segments: isFine ? 14 : 5,
          rings: isFine ? 9 : 3,
        });
      }
      break;
    case 'mohawk':
      locks(
        Array.from({ length: isFine ? 11 : 5 }, (_, i): Blob => {
          const angle = -0.62 + (i / (isFine ? 10 : 4)) * 2.6;
          return [0, Math.cos(angle) * 1.18, Math.sin(angle) * 1.12, isFine ? 0.27 : 0.32, 1.35];
        }),
      );
      break;
    case 'beard':
      top();
      locks([[0.12, 0.98, -0.44, 0.52, 0.66]]);
      // Spodní část hlavy obalená vousem; koule umí uříznout jen spodek, proto se otočí.
      hair.tilt(0, -0.02, 0.0, 'x', Math.PI, () =>
        hair.ball(0, 0, 0, 1.09, colors.hair, { segments, rings, from: 0.6 }),
      );
      locks([
        [-0.17, -0.34, -1.0, 0.17, 0.6],
        [0.17, -0.34, -1.0, 0.17, 0.6],
        [0, -0.86, -0.5, 0.42],
      ]);
      break;
    case 'moustache':
      locks([
        [-0.84, 0.06, 0.34, 0.36],
        [0.84, 0.06, 0.34, 0.36],
        [0, -0.02, 0.62, 0.62],
        [-0.2, -0.36, -0.98, 0.2, 0.62],
        [0.2, -0.36, -0.98, 0.2, 0.62],
      ]);
      break;
    case 'cap':
      underHat();
      crown(rest, accent, 1.13, 0.22, 0.06, 0.5);
      // Kšilt míří dolů, jinak by z něj zepředu byla vidět jen čára.
      rest.tilt(0, 0.46, -0.62, 'x', -0.2, () =>
        rest.cylinder(0, 0, -0.36, 0.86, 0.82, 0.09, isFine ? 36 : 9, accent),
      );
      if (isFine) {
        rest.ball(0, 1.35, 0.06, 0.1, WHITE, { segments: 12 });
        rest.ball(0, 0.84, -0.86, 0.2, WHITE, { segments: 20, rings: 12 });
      }
      break;
    case 'beanie':
      locks([
        [-0.88, -0.36, 0.18, 0.34, 1.7],
        [0.88, -0.36, 0.18, 0.34, 1.7],
        [0, -0.22, 0.6, 0.74],
      ]);
      crown(rest, accent, 1.15, 0.26, 0.08, 0.5);
      // Pletený lem: věnec oblých ok
      for (let i = 0; i < (isFine ? 34 : 10); i++) {
        const angle = (i / (isFine ? 34 : 10)) * Math.PI * 2;
        rest.ball(
          Math.sin(angle) * 1.1,
          0.3,
          0.08 + Math.cos(angle) * 1.1,
          isFine ? 0.17 : 0.3,
          WHITE,
          {
            segments: isFine ? 12 : 4,
            rings: isFine ? 9 : 3,
            squash: isFine ? 1.15 : 0.6,
          },
        );
      }
      rest.ball(0, 1.5, 0.08, 0.28, WHITE, { segments: isFine ? 20 : 6, rings: isFine ? 12 : 3 });
      break;
    case 'hat':
      underHat();
      rest.tilt(0, 0.44, 0.04, 'x', 0.14, () => {
        rest.cylinder(0, 0, 0, 1.6, 1.54, 0.09, isFine ? 44 : 10, '#e6cf9c');
        rest.cylinder(0, 0.08, 0, 1.07, 1.05, 0.22, isFine ? 38 : 9, accent, null);
        rest.cylinder(0, 0.28, 0, 1.03, 0.88, 0.46, isFine ? 38 : 9, '#e6cf9c');
        if (isFine)
          rest.ball(0, 0.74, 0, 0.88, '#e6cf9c', {
            segments: 38,
            rings: 8,
            squash: 0.2,
            from: 0.5,
          });
      });
      break;
    case 'headphones':
      top();
      locks([[0.1, 0.96, -0.46, 0.52, 0.66]]);
      for (const side of [-1, 1]) {
        rest.tilt(side * 1.0, -0.02, 0.1, 'z', -side * (Math.PI / 2), () => {
          rest.cylinder(0, 0, 0, 0.4, 0.4, 0.2, isFine ? 26 : 7, DARK);
          rest.cylinder(0, 0.2, 0, 0.28, 0.26, 0.05, isFine ? 24 : 6, accent);
        });
      }
      for (let i = 0; i < (isFine ? 60 : 6); i++) {
        const angle = (i / (isFine ? 59 : 5) - 0.5) * Math.PI * 0.96;
        rest.ball(Math.sin(angle) * 1.28, 0.1 + Math.cos(angle) * 1.28, 0.1, 0.13, DARK, {
          segments: isFine ? 12 : 4,
          rings: isFine ? 8 : 3,
        });
      }
      break;
    case 'scarf':
      rest.ball(0, 0.06, 0.4, 1.32, accent, {
        segments: isFine ? 40 : 10,
        rings: isFine ? 26 : 7,
        squash: 1.04,
      });
      rest.cylinder(0, -1.62, 0.06, 1.18, 0.86, 0.8, isFine ? 36 : 9, accent);
      break;
    case 'chef':
      underHat();
      rest.cylinder(0, 0.36, 0.06, 1.05, 1.08, 0.56, isFine ? 34 : 9, WHITE);
      blobs(rest, WHITE, [
        [-0.5, 1.2, -0.24, 0.62],
        [0.5, 1.2, -0.24, 0.62],
        [-0.44, 1.2, 0.5, 0.62],
        [0.44, 1.2, 0.5, 0.62],
        [0, 1.42, 0.1, 0.62],
      ]);
      break;
    case 'pirate':
      locks([
        [-0.18, -0.35, -1.0, 0.17, 0.55],
        [0.18, -0.35, -1.0, 0.17, 0.55],
        [0, -0.86, -0.66, 0.2, 1.1],
        [0, -1.06, -0.72, 0.12, 1.4],
        [0, -0.2, 0.62, 0.7],
      ]);
      crown(rest, accent, 1.12, 0.2, 0.08, 0.5);
      blobs(rest, accent, [
        [0.98, 0.2, 0.62, 0.26],
        [1.2, -0.16, 0.84, 0.2, 1.7],
      ]);
      // Páska přes oko
      rest.ball(0.38, 0.06, -0.92, 0.24, DARK, { segments: isFine ? 20 : 6, rings: 6 });
      rest.tilt(0, 0.24, -0.02, 'z', 0.36, () =>
        rest.cylinder(0, 0, 0, 1.06, 1.06, 0.07, segments, DARK, null),
      );
      if (isFine) {
        for (const [x, y] of [
          [-0.5, 0.72],
          [0.1, 0.94],
          [0.56, 0.6],
        ] as const)
          rest.ball(x, y, -Math.sqrt(1.27 - x * x - (y - 0.2) ** 2) + 0.1, 0.08, WHITE, {
            segments: 12,
          });
      }
      break;
    case 'astronaut':
      rest.ball(0, 0.1, 0.66, 1.46, WHITE, {
        segments: isFine ? 42 : 10,
        rings: isFine ? 28 : 7,
      });
      for (const side of [-1, 1]) {
        rest.tilt(side * 1.3, 0.0, 0.58, 'z', -side * (Math.PI / 2), () =>
          rest.cylinder(0, 0, 0, 0.44, 0.38, 0.2, isFine ? 28 : 7, accent),
        );
      }
      // Pozlacený štít vyklopený nad čelo a pruh přes temeno
      rest.tilt(0, 0.12, 0.58, 'x', -0.5, () =>
        rest.ball(0, 0, 0, 1.52, GOLD, { segments, rings, from: 0.74 }),
      );
      if (isFine) {
        for (let i = 0; i < 30; i++) {
          const angle = 0.05 + (i / 29) * 1.9;
          rest.ball(0, 0.1 + Math.cos(angle) * 1.46, 0.66 + Math.sin(angle) * 1.46, 0.07, accent, {
            segments: 8,
          });
        }
      }
      break;
    case 'robot':
      rest.box(0, -0.86, 0, 1.9, 1.76, 1.7, METAL, { bevel: isFine ? 0.24 : 0.16 });
      rest.box(0, -0.42, -0.82, 1.5, 0.86, 0.16, DARK, { bevel: isFine ? 0.05 : 0 });
      for (const side of [-1, 1]) {
        rest.ball(side * 0.36, 0.06, -0.92, 0.2, accent, {
          segments: isFine ? 20 : 6,
          rings: isFine ? 12 : 3,
        });
        rest.tilt(side * 0.95, -0.02, 0, 'z', -side * (Math.PI / 2), () =>
          rest.cylinder(0, 0, 0, 0.34, 0.28, 0.2, isFine ? 24 : 6, DARK),
        );
      }
      rest.box(0, -0.3, -0.92, 0.5, 0.07, 0.05, accent, { bevel: 0 });
      rest.cylinder(0, 0.9, 0, 0.07, 0.07, 0.4, isFine ? 12 : 4, DARK);
      rest.ball(0, 1.4, 0, 0.17, '#e0564a', { segments: isFine ? 18 : 5, rings: isFine ? 12 : 3 });
      break;
  }
}
