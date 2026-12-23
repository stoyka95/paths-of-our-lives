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
  black: '#2c333c',
  white: '#f4f6f8',
  lime: '#a3d133',
  navy: '#213f8c',
  burgundy: '#8c1d3f',
  sky: '#62bdf2',
  bronze: '#94602f',
  lavender: '#bca7f0',
};

/** Tytéž barvy mají znaky na kartách (`--color-tone-*`), shodu hlídá test. */
export const TILE_HEX: Readonly<Record<NodeType, string>> = {
  START: '#265f9e',
  PAYDAY: '#22714c',
  ACTION: '#265f9e',
  HOUSE: '#8f5a2b',
  CAREER: '#4d6580',
  CLINIC: '#b5402f',
  SHELTER: '#17707a',
  DUEL: '#80590c',
  LOTTERY: '#8d3f72',
  EXPENSE: '#46525f',
  STOP: '#b3262f',
};

/** Okraj desky políčka; bílá na slunci přezářila znak. */
export const TILE_RIM = '#dde2e6';

/** Světla aut; podle barvy je pozná i model načtený ze souboru. */
export const CAR_LIGHTS = { front: '#fff8e4', rear: '#d8322a' } as const;

/** Štítek s bonusem znalostí na desce políčka. */
export const BONUS = { ring: '#ffffff', fill: '#6b46b8', text: '#ffffff' } as const;

export const ROAD = {
  asphalt: '#5b5e63',
  /** Stání má světlou dlažbu, aby silnice nevypadala jako řada křížů. */
  bay: '#94989b',
  street: '#6c6f73',
  line: '#ffffff',
  kerb: '#c6c3ba',
} as const;

/** Dlažba chodníků podle čtvrti. */
export const PAVEMENT = {
  campus: '#d9cebb',
  center: '#cbc8c0',
  finance: '#bcc0c2',
  suburb: '#d8cfbd',
  techpark: '#c9d2ce',
  outskirts: '#d3cab6',
  country: '#d2c39c',
  coast: '#e3cfa4',
  island: '#e6d8b8',
} as const;

export const GROUND = {
  campus: '#7f9a62',
  center: '#cfccc4',
  finance: '#c3c6c6',
  suburb: '#7a9859',
  techpark: '#85a06b',
  outskirts: '#879c61',
  country: '#a0a567',
  coast: '#9aa870',
  island: '#7d9f61',
  forest: '#65824c',
  /** Louka není jednolitá: šťavnatá místa a vyschlé pruhy. */
  lush: '#709152',
  dry: '#c2b274',
  rock: '#b9bdb6',
  snow: '#f4f7f8',
  sand: '#f3dfae',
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
  shallow: '#7fe3d6',
  middle: '#1fa9c4',
  deep: '#0f649f',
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
  CLINIC: ['#e8506a', '#ff96a8'],
  SHELTER: ['#ffffff', '#5fd0cf'],
  DUEL: ['#ffffff', '#f2c75c'],
  LOTTERY: ['#ffd34d', '#b98cf2', '#7fd6ff'],
  EXPENSE: ['#ffffff', '#f1e9d8'],
};

export const PARTY = {
  hearts: ['#e8506a', '#f0708f', '#ff96a8'],
  sparks: ['#ffc861', '#ff7d7d', '#7fd6ff', '#c9a0ff', '#8ff0b0'],
} as const;

export const WINDOW = { top: '#9db8c9', bottom: '#5d778c', glow: '#ffd489' } as const;

/** Hrací stůl: tlumené plátno, na kterém vynikne všech osm barev hráčů, a rám s mosaznou linkou. */
export const DICE_TRAY = {
  felt: '#5f7480',
  frame: '#39424e',
  paper: '#ffffff',
  ink: '#1f2a37',
} as const;

/** Porodnice a útulek: barvy jejich políček, aby stavba a deska patřily k sobě. */
export const FAMILY_LOOK = {
  coral: '#b5402f',
  coralGlow: '#ee5b52',
  teal: '#17707a',
  tealGlow: '#1d9aa3',
  white: '#f6f5f0',
  paving: '#dcd8cd',
  wood: '#c79a6b',
  darkWood: '#5d4632',
  rail: '#6d7680',
} as const;

/** Ostrov: most, hotel a přístav drží světlý beton, sklo a jeden teplý odstín dřeva. */
export const ISLAND_LOOK = {
  deck: '#dfe2e1',
  steel: '#eef2f3',
  cable: '#f7f9f9',
  light: '#ffdca0',
  glass: '#5f8fa6',
  shell: '#f6f5f0',
  pool: '#58c4d6',
  teak: '#b98d61',
} as const;

/** Aréna na kostky: světlý kámen, tmavý kov a teplé světlo. */
export const ARENA_LOOK = {
  stone: '#d5d6d3',
  slab: '#a9afb3',
  frame: '#2f3843',
  light: '#ffdca0',
} as const;
