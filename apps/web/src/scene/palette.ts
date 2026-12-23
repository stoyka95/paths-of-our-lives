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

/** Štítek s bonusem znalostí na desce políčka. */
export const BONUS = { ring: '#ffffff', fill: '#6b46b8', text: '#ffffff' } as const;

export const ROAD = {
  asphalt: '#46525f',
  /** Stání má světlou dlažbu, aby silnice nevypadala jako řada křížů. */
  bay: '#8f9ba4',
  street: '#5b6672',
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
  campus: '#a9d08f',
  center: '#cfd6d3',
  finance: '#cdd5d8',
  suburb: '#a4d087',
  techpark: '#b9d8b4',
  outskirts: '#b2d190',
  country: '#d2d490',
  coast: '#cfdb95',
  forest: '#8dbb78',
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
export const PARTY = {
  hearts: ['#e8506a', '#f0708f', '#ff96a8'],
  sparks: ['#ffc861', '#ff7d7d', '#7fd6ff', '#c9a0ff', '#8ff0b0'],
} as const;

export const WINDOW = { top: '#9db8c9', bottom: '#5d778c', glow: '#ffd489' } as const;
