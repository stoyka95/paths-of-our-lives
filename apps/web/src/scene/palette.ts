import type { NodeType, PlayerColor } from '@paths/engine';

// Hodnoty z DESIGN.md kap. 2. UI má tytéž barvy v app.css, tady jsou pro WebGL.
export const PLAYER_HEX: Readonly<Record<PlayerColor, string>> = {
  red: '#d42b3a',
  blue: '#1d6fe0',
  yellow: '#f5bd1f',
  green: '#1c9a5b',
  purple: '#7c45d6',
  orange: '#ee6c1a',
  teal: '#0b9fa8',
  pink: '#e560a8',
};

export const TILE_HEX: Readonly<Record<NodeType, string>> = {
  START: '#0a5aa8',
  PAYDAY: '#1f7a4d',
  ACTION: '#0a5aa8',
  HOUSE: '#a2642a',
  CAREER: '#54657a',
  FAMILY: '#d2543f',
  LOTTERY: '#6b46b8',
  EXPENSE: '#1f2a37',
  STOP: '#c81e2b',
};

/** Světla aut; podle barvy je pozná i model načtený ze souboru. */
export const CAR_LIGHTS = { front: '#fff8e4', rear: '#d8322a' } as const;

/** Štítek s bonusem znalostí na desce políčka. */
export const BONUS = { ring: '#ffffff', fill: '#6b46b8', text: '#ffffff' } as const;

export const ROAD = {
  asphalt: '#5e6770',
  /** Stání má světlou dlažbu, aby silnice nevypadala jako řada křížů. */
  bay: '#abb4ba',
  street: '#747d85',
  line: '#ffffff',
  kerb: '#e3e6e6',
} as const;

/** Dlažba chodníků podle čtvrti. */
export const PAVEMENT = {
  campus: '#dccfb6',
  center: '#bcc3c2',
  finance: '#b4bfc5',
  suburb: '#d8cfbd',
  techpark: '#c9d2ce',
  outskirts: '#d3cab6',
  country: '#d2c39c',
  coast: '#e3cfa4',
} as const;

export const GROUND = {
  campus: '#90c26f',
  center: '#c1c9c5',
  finance: '#bfc9cd',
  suburb: '#8cc069',
  techpark: '#a0cb90',
  outskirts: '#9dc474',
  country: '#bcc878',
  coast: '#b8cd80',
  forest: '#7fb266',
  /** Louka není jednolitá: šťavnatá místa a vyschlé pruhy. */
  lush: '#8dbb68',
  dry: '#d6c587',
  rock: '#b9bdb6',
  snow: '#f4f7f8',
  sand: '#f0e2bd',
  wetSand: '#d8c595',
} as const;

/** Listí a květy, které se střídají s ročním obdobím. */
export const FOLIAGE = {
  gold: '#e3b445',
  orange: '#dd8a3c',
  red: '#c4583f',
  blossom: '#f6bfd0',
} as const;

export const WATER = {
  shallow: '#9fe6da',
  middle: '#3db4c4',
  deep: '#1c74a6',
  foam: '#ffffff',
} as const;

/** Slavnostní okamžiky. */
/** Co poletuje ve vzduchu. */
export const AIR = {
  firefly: '#e4ff8a',
  butterflies: ['#ffb52e', '#5aa9f0', '#fff6e6'],
  rain: '#dfeaf4',
  dust: '#efe6d6',
} as const;

/** Drobnosti, které vyskočí z políčka, když na něj auto dojede. */
export const LANDING: Readonly<Partial<Record<NodeType, readonly string[]>>> = {
  PAYDAY: ['#ffc93c', '#ffdb70'],
  ACTION: ['#ffffff', '#6fb4f2'],
  HOUSE: ['#e0703c', '#c8552e'],
  CAREER: ['#ffffff', '#ffc93c'],
  FAMILY: ['#e8506a', '#ff96a8'],
  LOTTERY: ['#ffd34d', '#b98cf2', '#7fd6ff'],
  EXPENSE: ['#ffffff', '#f1e9d8'],
};

export const PARTY = {
  hearts: ['#e8506a', '#f0708f', '#ff96a8'],
  sparks: ['#ffc861', '#ff7d7d', '#7fd6ff', '#c9a0ff', '#8ff0b0'],
} as const;

export const WINDOW = { top: '#9db8c9', bottom: '#5d778c', glow: '#ffd489' } as const;

/** Podnos na kostky: světlá plsť, na které vynikne všech osm barev hráčů. */
export const DICE_TRAY = {
  felt: '#e2d2b4',
  wood: '#9a5a2c',
  paper: '#ffffff',
  ink: '#1f2a37',
} as const;
