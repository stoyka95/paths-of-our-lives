import type { PlayerColor } from '@paths/engine';

interface PlayerLook {
  /** Barva z tokenů v app.css. */
  color: string;
  text: string;
  /** Tvar štítku na mřížce 24 × 24; rozlišuje hráče i bez barev (DESIGN.md kap. 2). */
  shape: string;
  /** Posun čísla do opticky správného středu tvaru. */
  labelY: number;
}

export const PLAYER_LOOKS: Readonly<Record<PlayerColor, PlayerLook>> = {
  red: look(1, 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22Z', true),
  blue: look(2, 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z', true),
  yellow: look(
    3,
    'M10.300 2.200a2 2 0 0 1 3.400 0l10 17.300a2 2 0 0 1-1.700 3H2a2 2 0 0 1-1.700-3Z',
    false,
    15.5,
  ),
  green: look(
    4,
    'M10.600 .600a2 2 0 0 1 2.800 0l10 10a2 2 0 0 1 0 2.800l-10 10a2 2 0 0 1-2.800 0l-10-10a2 2 0 0 1 0-2.800Z',
  ),
  purple: look(5, 'M12 .800 23.500 9.200 19.100 22.700H4.900L.5 9.200Z', true, 13),
  orange: look(6, 'M12 .300 22.200 6.200V17.800L12 23.700 1.800 17.800V6.200Z'),
  teal: look(
    7,
    'M12 0c1.600 4.200 8.800 7.600 8.800 14.700a8.800 8.800 0 1 1-17.600 0C3.200 7.600 10.400 4.200 12 0Z',
    false,
    14.6,
  ),
  pink: look(
    8,
    'M12 0l3.300 7.100 7.700.9-5.700 5.300 1.500 7.700L12 17.200 5.200 21l1.500-7.700L1 8l7.700-.9Z',
    false,
    12.6,
  ),
};

export const PLAYER_COLORS = Object.keys(PLAYER_LOOKS) as readonly PlayerColor[];

function look(token: number, shape: string, isDark = false, labelY = 12): PlayerLook {
  return {
    color: `var(--color-player-${token})`,
    text: isDark ? 'var(--color-on-color)' : 'var(--color-on-light)',
    shape,
    labelY,
  };
}
