import type {
  Avatar,
  BotLevel,
  GameOptions,
  HouseRules,
  PlayerColor,
  SeatInput,
  VehicleKind,
} from '@paths/engine';
import { PLAYER_COLORS } from '@paths/protocol';
import type { Text } from '../../i18n/index.ts';
import { starterAvatar, starterVehicle } from '../../ui/avatars.ts';

export type SeatControl = 'HUMAN' | BotLevel;

export interface LobbySeat {
  key: number;
  /** Prázdné jméno se nahradí výchozím. */
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
  control: SeatControl;
}

export const MIN_SEATS = 2;
export const MAX_SEATS = 8;
export const MAX_NAME = 14;

/** Barvy, které ještě nikdo nemá. */
export function freeColors(seats: readonly Pick<LobbySeat, 'color'>[]): PlayerColor[] {
  const taken = new Set(seats.map((seat) => seat.color));
  return PLAYER_COLORS.filter((color) => !taken.has(color));
}

export function addSeat(seats: readonly LobbySeat[], control: SeatControl): LobbySeat[] {
  if (seats.length >= MAX_SEATS) return [...seats];
  const key = Math.max(-1, ...seats.map((seat) => seat.key)) + 1;
  const color = freeColors(seats)[0] ?? 'red';
  const vehicle = starterVehicle(key);
  return [...seats, { key, name: '', color, vehicle, avatar: starterAvatar(key), control }];
}

/** Dva lidé a dva boti: nejčastější začátek, který jde hned spustit. */
export const FIRST_SEATS: readonly LobbySeat[] = (
  ['HUMAN', 'HUMAN', 'NORMAL', 'NORMAL'] as const
).reduce<LobbySeat[]>((seats, control) => addSeat(seats, control), []);

/** Hráč je podle místa, bot má vlastní jméno. */
export function defaultName(text: Text, { key, control }: LobbySeat, index: number): string {
  if (control === 'HUMAN') return text('lobby.defaultName', { number: index + 1 });
  const names = text('lobby.botNames').split(', ');
  return names[key % names.length] ?? '';
}

export const canPlayInTeams = (count: number): boolean => count >= 4 && count % 2 === 0;

export function toGame(
  seats: readonly LobbySeat[],
  options: { teams: boolean; houseRules: HouseRules },
  defaultName: (seat: LobbySeat, index: number) => string,
): { options: GameOptions; seats: SeatInput[] } {
  return {
    options: { ...options, teams: options.teams && canPlayInTeams(seats.length) },
    seats: seats.map((seat, i) => ({
      name: seat.name.trim() || defaultName(seat, i),
      color: seat.color,
      vehicle: seat.vehicle,
      avatar: seat.avatar,
      ...(seat.control === 'HUMAN'
        ? { control: 'HUMAN' as const }
        : { control: 'BOT' as const, botLevel: seat.control }),
    })),
  };
}

const MINUTES: Readonly<Record<number, number>> = { 2: 24, 3: 36, 4: 49 };

/** Odhad délky z RULES.md kap. 16. */
export const minutesFor = (count: number): number => MINUTES[count] ?? 22;
