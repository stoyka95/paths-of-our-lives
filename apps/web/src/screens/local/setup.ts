import type {
  BotLevel,
  GameOptions,
  HouseRules,
  PlayerColor,
  SeatInput,
  VehicleKind,
} from '@paths/engine';
import type { Text } from '../../i18n/index.ts';
import { PLAYER_COLORS } from '../../ui/players.ts';

export type SeatControl = 'HUMAN' | BotLevel;

export interface LobbySeat {
  key: number;
  /** Prázdné jméno se nahradí výchozím. */
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  control: SeatControl;
}

export const MIN_SEATS = 2;
export const MAX_SEATS = 8;
export const MAX_NAME = 14;
export const VEHICLES: readonly VehicleKind[] = ['ev', 'wagon', 'van', 'coupe', 'scooter'];

const after = <T>(items: readonly T[], current: T): T[] => {
  const at = items.indexOf(current);
  return [...items.slice(at + 1), ...items.slice(0, at)];
};

export const nextVehicle = (vehicle: VehicleKind): VehicleKind =>
  after(VEHICLES, vehicle)[0] ?? vehicle;

/** Další barva, kterou ještě nikdo nemá. */
export function nextColor(seats: readonly LobbySeat[], color: PlayerColor): PlayerColor {
  const taken = new Set(seats.map((seat) => seat.color));
  return after(PLAYER_COLORS, color).find((candidate) => !taken.has(candidate)) ?? color;
}

export function addSeat(seats: readonly LobbySeat[], control: SeatControl): LobbySeat[] {
  if (seats.length >= MAX_SEATS) return [...seats];
  const key = Math.max(-1, ...seats.map((seat) => seat.key)) + 1;
  const last = seats.at(-1);
  const color =
    PLAYER_COLORS.find((candidate) => !seats.some((seat) => seat.color === candidate)) ?? 'red';
  const vehicle = last ? nextVehicle(last.vehicle) : 'ev';
  return [...seats, { key, name: '', color, vehicle, control }];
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
      ...(seat.control === 'HUMAN'
        ? { control: 'HUMAN' as const }
        : { control: 'BOT' as const, botLevel: seat.control }),
    })),
  };
}

const MINUTES: Readonly<Record<number, number>> = { 2: 16, 3: 25, 4: 34 };

/** Odhad délky z RULES.md kap. 16. */
export const minutesFor = (count: number, isTurbo: boolean): number =>
  isTurbo ? 12 : (MINUTES[count] ?? 15);
