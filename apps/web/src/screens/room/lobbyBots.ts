import type { PlayerColor } from '@paths/engine';
import { type LobbyBot, type LobbyState, MAX_PLAYERS } from '@paths/protocol';
import { PLAYER_COLORS } from '../../ui/players.ts';
import { VEHICLES } from '../local/setup.ts';

type Occupied = Pick<LobbyState, 'players' | 'bots'>;

export const countOf = ({ players, bots }: Occupied): number => players.length + bots.length;

export function freeColors({ players, bots }: Occupied): PlayerColor[] {
  const taken = new Set([...players, ...bots].map((player) => player.color));
  return PLAYER_COLORS.filter((color) => !taken.has(color));
}

/** Přidá bota s volnou barvou a jménem, které v místnosti ještě nikdo nemá. */
export function withNewBot(lobby: Occupied, names: readonly string[]): LobbyBot[] {
  const [color] = freeColors(lobby);
  const count = countOf(lobby);
  if (!color || count >= MAX_PLAYERS) return lobby.bots;
  const used = new Set([...lobby.players, ...lobby.bots].map((player) => player.name));
  const name = names.find((candidate) => !used.has(candidate)) ?? `Bot ${count + 1}`;
  const vehicle = VEHICLES[count % VEHICLES.length] ?? 'ev';
  return [...lobby.bots, { name, color, vehicle, level: 'NORMAL' }];
}

/** Hrát můžou nejméně dva a jeden z nich musí být člověk. */
export const canStart = (lobby: Occupied): boolean =>
  lobby.players.length > 0 && countOf(lobby) >= 2;
