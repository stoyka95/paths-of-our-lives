import { type DecisionKind, type GameState, isSimultaneous } from '@paths/engine';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** ARCHITECTURE.md kap. 5 a 7. */
export const LIMITS = {
  messageBytes: 4096,
  messagesPerSecond: 10,
  /** Kdo pošle tolik zpráv za sekundu, už není hráč a odpojí se. */
  floodPerSecond: 60,
  entriesPerMinute: 20,
  rooms: 200,
  sockets: 1000,
  /** Osm hráčů, televize a pár diváků. */
  socketsPerRoom: 20,
  emptyRoomMs: 30 * MINUTE,
  staleRoomMs: 24 * HOUR,
  sweepMs: HOUR,
  takeoverMs: MINUTE,
  screenLostMs: 10 * SECOND,
  /** O kolik déle než odhad se čeká na hlavní obrazovku. */
  settleGraceMs: 2 * SECOND,
  botDelayMs: { min: 500, max: 1200 },
  /** Vypnutý telefon nebo Wi-Fi se jinak než mlčením neohlásí. */
  pingIntervalMs: 10 * SECOND,
  pingTimeoutMs: 10 * SECOND,
} as const;

type Pair = readonly [intimate: number, party: number];

/** Limity z RULES.md kap. 4 v sekundách; rozhodnutí mimo tabulku se řídí fází. */
const BY_KIND: Partial<Record<DecisionKind, Pair>> = {
  ADJUST: [15, 6],
  PROJECT_REPLY: [15, 10],
  HOBBY_SWAP: [15, 10],
  HOUSE_BID: [5, 5],
  LOTTERY: [15, 10],
  LOTTERY_SPIN: [10, 6],
  DUEL_THROW: [15, 8],
};
const SETUP: Pair = [60, 45];
const PREP: Pair = [45, 15];
const RESOLVE: Pair = [45, 20];

export function limitMs(state: Pick<GameState, 'phase' | 'config'>, kind: DecisionKind): number {
  const byPhase = state.phase === 'SETUP' ? SETUP : state.phase === 'PREP' ? PREP : RESOLVE;
  const pair = BY_KIND[kind] ?? byPhase;
  return pair[isSimultaneous(state) ? 1 : 0] * SECOND;
}
