import type { Avatar, BotLevel, PlayerColor, VehicleKind } from '@paths/engine';
import { z } from 'zod';
import { MAX_NAME, MAX_PLAYERS, PROTOCOL_VERSION } from './limits.ts';
import { AVATAR_LOOKS, HAIR_TONES, PLAYER_COLORS, SKIN_TONES, VEHICLES } from './looks.ts';
import type { GameUpdate } from './updates.ts';

const LEVELS = ['EASY', 'NORMAL', 'HARD'] as const satisfies readonly BotLevel[];

const message = <T extends z.ZodRawShape>(shape: T) =>
  z.strictObject({ v: z.literal(PROTOCOL_VERSION), ...shape });

const code = z.string().regex(/^[A-HJKMNP-Z2-9]{5}$/);
const token = z.string().min(20).max(64);
const id = z.string().min(1).max(80);
const color = z.enum(PLAYER_COLORS);
const vehicle = z.enum(VEHICLES);
const avatar = z.strictObject({
  look: z.enum(AVATAR_LOOKS),
  skin: z.enum(SKIN_TONES),
  hair: z.enum(HAIR_TONES),
});
const name = z.string().trim().min(1).max(MAX_NAME);

export const configSchema = z.strictObject({
  teams: z.boolean(),
  houseRules: z.strictObject({
    hardEconomy: z.boolean(),
    chaos: z.boolean(),
    teasing: z.boolean(),
  }),
});
export type RoomConfig = z.infer<typeof configSchema>;

const bot = z.strictObject({ name, color, vehicle, avatar, level: z.enum(LEVELS) });
export type LobbyBot = z.infer<typeof bot>;

/** Vše, co smí klient poslat. Neznámé položky zprávu zneplatní. */
export const clientMessages = {
  'room:create': message({ config: configSchema }),
  'room:watch': message({ code, hostToken: token.optional() }),
  'room:join': message({ code, name, color, vehicle, avatar }),
  'room:resume': message({ code, playerToken: token }),
  'lobby:update': message({
    name: name.optional(),
    color: color.optional(),
    vehicle: vehicle.optional(),
    avatar: avatar.optional(),
    ready: z.boolean().optional(),
  }),
  'lobby:configure': message({
    config: configSchema.optional(),
    bots: z.array(bot).max(MAX_PLAYERS).optional(),
  }),
  'lobby:kick': message({ playerId: id }),
  'game:start': message({}),
  'game:decide': message({ decisionId: id, optionId: id }),
  'game:pause': message({ paused: z.boolean() }),
  /** Hlavní obrazovka dohrála animace, limit na rozhodnutí může začít běžet. */
  'game:settled': message({ seq: z.number().int().nonnegative() }),
  /** Klientovi chybí zpráva a chce celý stav. */
  'game:sync': message({}),
  /** Hostitel vrátí dohranou hru do lobby se stejnými hráči. */
  'game:again': message({}),
} as const;

export type ClientMessage = keyof typeof clientMessages;
export type ClientPayload<K extends ClientMessage> = z.infer<(typeof clientMessages)[K]>;

export type ErrorCode =
  | 'VERSION_MISMATCH'
  | 'BAD_MESSAGE'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'COLOR_TAKEN'
  | 'GAME_RUNNING'
  | 'BAD_TOKEN'
  | 'NOT_HOST'
  | 'NOT_PLAYER'
  | 'NOT_ENOUGH_PLAYERS'
  | 'STALE_DECISION'
  | 'ILLEGAL_OPTION'
  | 'RATE_LIMITED'
  | 'SERVER_FULL';

/** Co server pošle zpět při úspěchu; ostatní zprávy jen potvrdí. */
export interface Replies {
  'room:create': { code: string; hostToken: string; origins: string[] };
  'room:watch': { isHost: boolean; origins: string[] };
  'room:join': { playerId: string; playerToken: string; hostToken?: string };
  'room:resume': { playerId: string };
}
type Extra<K extends ClientMessage> = K extends keyof Replies ? Replies[K] : unknown;
export type Reply<K extends ClientMessage> =
  ({ ok: true } & Extra<K>) | { ok: false; code: ErrorCode };

export type Presence = 'ONLINE' | 'AWAY' | 'BOT';

export interface LobbyPlayer {
  playerId: string;
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
  isReady: boolean;
  presence: Presence;
}

export interface LobbyState {
  code: string;
  phase: 'LOBBY' | 'PLAYING' | 'FINISHED';
  config: RoomConfig;
  /** Kdo je příjemce; u obrazovky bez hráče chybí. Po vyhození hráče se může na startu změnit. */
  you?: string;
  /** Lidé v pořadí, v jakém přišli; boti se usadí za ně. */
  players: LobbyPlayer[];
  bots: LobbyBot[];
}

export interface TimerInfo {
  /** Konec limitu v ms podle hodin serveru. */
  deadline: number;
  total: number;
  serverNow: number;
}

/** `sync: true` = celý stav bez událostí, nepřehrává se. */
export interface RoomUpdate extends GameUpdate {
  timer: TimerInfo | null;
  isPaused: boolean;
  sync: boolean;
}

export type CloseReason = 'EXPIRED' | 'KICKED' | 'REPLACED' | 'HOST_LEFT';

export interface ServerEvents {
  'lobby:state': (state: LobbyState) => void;
  'game:update': (update: RoomUpdate) => void;
  /** Limit se posunul nebo se hra pozastavila, stav hry se nezměnil. */
  'game:timer': (state: { timer: TimerInfo | null; isPaused: boolean }) => void;
  presence: (state: { playerId: string; status: Presence }) => void;
  'room:closed': (state: { reason: CloseReason }) => void;
}

export type ClientEvents = {
  [K in ClientMessage]: (payload: ClientPayload<K>, ack: (reply: Reply<K>) => void) => void;
};
