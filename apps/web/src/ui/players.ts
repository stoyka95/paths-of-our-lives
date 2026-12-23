import type { PlayerColor } from '@paths/engine';

interface PlayerLook {
  /** Barva z tokenů v app.css. */
  color: string;
  text: string;
  /** Na barvě je čitelná bílá, jinak tmavá. */
  hasLightText: boolean;
  /** Obrys štítku; bílý hráč by na světlé kartě zmizel. */
  edge: string;
}

export const PLAYER_LOOKS: Readonly<Record<PlayerColor, PlayerLook>> = {
  red: look(1, true),
  blue: look(2, true),
  yellow: look(3),
  green: look(4),
  purple: look(5, true),
  orange: look(6),
  teal: look(7),
  pink: look(8),
  black: look(9, true),
  white: look(10, false, 'var(--color-player-edge)'),
  lime: look(11),
  navy: look(12, true),
  burgundy: look(13, true),
  sky: look(14),
  bronze: look(15, true),
  lavender: look(16),
};

function look(token: number, hasLightText = false, edge = 'var(--color-on-color)'): PlayerLook {
  return {
    color: `var(--color-player-${token})`,
    text: hasLightText ? 'var(--color-on-color)' : 'var(--color-on-light)',
    hasLightText,
    edge,
  };
}

interface SeatShape {
  /** Obrys na mřížce 24 × 24. */
  path: string;
  /** Svislý střed čísla, aby sedělo v opticky správném místě. */
  labelY: number;
}

/**
 * Tvar štítku patří k místu u stolu, ne k barvě: hráče tak rozliší i ten, kdo barvy nevidí,
 * a barev může být libovolně mnoho (DESIGN.md kap. 2).
 */
export const SEAT_SHAPES: readonly SeatShape[] = [
  { path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22Z', labelY: 12 },
  {
    path: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z',
    labelY: 12,
  },
  {
    path: 'M10.300 2.200a2 2 0 0 1 3.400 0l10 17.300a2 2 0 0 1-1.700 3H2a2 2 0 0 1-1.700-3Z',
    labelY: 15.5,
  },
  {
    path: 'M10.600 .600a2 2 0 0 1 2.800 0l10 10a2 2 0 0 1 0 2.800l-10 10a2 2 0 0 1-2.800 0l-10-10a2 2 0 0 1 0-2.800Z',
    labelY: 12,
  },
  { path: 'M12 .800 23.500 9.200 19.100 22.700H4.900L.5 9.200Z', labelY: 13 },
  { path: 'M12 .300 22.200 6.200V17.800L12 23.700 1.800 17.800V6.200Z', labelY: 12 },
  {
    path: 'M12 0c1.600 4.200 8.800 7.600 8.800 14.700a8.800 8.800 0 1 1-17.600 0C3.200 7.600 10.400 4.200 12 0Z',
    labelY: 14.6,
  },
  {
    path: 'M12 0l3.300 7.100 7.700.9-5.700 5.300 1.500 7.700L12 17.200 5.200 21l1.500-7.700L1 8l7.700-.9Z',
    labelY: 12.6,
  },
];
