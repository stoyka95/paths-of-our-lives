import type {
  Effect,
  GameEvent,
  LotteryTable,
  NodeId,
  PlayerId,
  Reason,
  SpinPurpose,
  ThrowForce,
} from '@paths/engine';

/** Změna hodnot hráče; `loans` jsou nové nebo splacené půjčky. */
export interface Change {
  playerId: PlayerId;
  effect: Effect;
  loans: number;
  reason: Reason;
}

/** Jedna zpráva pro hráče: co se stalo a co to komu přineslo. */
export interface NewsItem {
  /** U změn bez vlastní události je to přímo `CHANGED`. */
  event: GameEvent;
  /** Koho se zpráva týká především; `null` = všech. */
  playerId: PlayerId | null;
  /** Kolikrát se událost stala naráz (dvojčata). */
  count: number;
  changes: Change[];
  /** Hod, který k výsledku vedl; vyplněný jen tam, kde se kolo netočí na obrazovce. */
  rolled?: number;
}

export interface Passing extends Change {
  node: NodeId;
}

/** Hod jednoho hráče; `dice` jen u pohybu. */
export interface Roll {
  playerId: PlayerId;
  value: number;
  dice?: [number, number];
  force?: ThrowForce;
  lottery?: LotteryTable;
  /** Od kterého čísla pohovor o povýšení vyjde. */
  need?: number;
}

/** Scéna, kterou hlavní obrazovka přehraje v celku. */
export type Beat =
  | { kind: 'round'; round: number }
  | { kind: 'turn'; playerIds: PlayerId[] }
  /** Jeden hod ukáže kostky nebo kolo, víc hodů najednou jen čísla u hráčů. */
  | { kind: 'spin'; spins: Roll[]; purpose: SpinPurpose }
  | { kind: 'adjust'; playerId: PlayerId; value: number }
  | { kind: 'drive'; moves: { playerId: PlayerId; path: NodeId[] }[]; passing: Passing[] }
  /** Drobné změny, které ukáže jen číslo u hráče. */
  | { kind: 'quiet'; changes: Change[] }
  | { kind: 'news'; items: NewsItem[] }
  | { kind: 'finish' };

export interface BeatOptions {
  /** Hrají-li všichni najednou, zprávy celého kola se ukážou společně. */
  isSimultaneous: boolean;
}

/** Důvody změn, které patří k předchozí události, a ne do samostatné zprávy. */
const BELONGS: Partial<Record<GameEvent['type'], readonly Reason[]>> = {
  PROMOTED: ['promotion'],
  GRADUATED: ['graduation'],
  EXPENSE_DRAWN: ['expense'],
  HOUSE_BOUGHT: ['house'],
  HOUSE_SOLD: ['houseSale'],
  HOUSE_RENOVATED: ['renovation'],
  PASSENGER_ADDED: ['family', 'wedding'],
  PROJECT_DONE: ['project'],
  PROJECT_DECLINED: ['projectDeclined'],
  TEASED: ['tease'],
  LOTTERY_DRAWN: ['lottery'],
  DUEL_WON: ['duel'],
  NUMBER_BOUGHT: ['number'],
  MET: ['meeting'],
  TREND_STARTED: ['techLeap'],
};

/** Stejný důvod u víc hráčů po sobě je jedna událost (dary, setkání). */
const SHARED: readonly Reason[] = ['gift', 'meeting'];
/** Samy o sobě by hráče jen zdržovaly. Sázka v loterii je zajímavá až s výsledkem losování. */
const QUIET: readonly Reason[] = [
  'token',
  'loanRepay',
  'tile',
  'mentee',
  'mentor',
  'adventure',
  'lottery',
  'number',
];

export function toBeats(events: readonly GameEvent[], { isSimultaneous }: BeatOptions): Beat[] {
  const beats: Beat[] = [];
  const spinners = new Set(
    events.flatMap((event) =>
      event.type === 'SPUN' && !event.dice && event.purpose !== 'BILL' ? [event.playerId] : [],
    ),
  );
  /** Točí-li víc hráčů o různé věci, kolo by zdrželo všechny; číslo se ukáže u zprávy. */
  const isCrowded = isSimultaneous && spinners.size > 1;
  const rolls = new Map<PlayerId, number>();
  let item: NewsItem | null = null;
  let passing: Passing | null = null;

  const news = (event: GameEvent, playerId: PlayerId | null): NewsItem => {
    const created: NewsItem = { event, playerId, count: 1, changes: [] };
    const rolled = playerId === null ? undefined : rolls.get(playerId);
    if (playerId !== null && rolled !== undefined) {
      created.rolled = rolled;
      rolls.delete(playerId);
    }
    const last = beats.at(-1);
    if (isSimultaneous && last?.kind === 'news') last.items.push(created);
    else beats.push({ kind: 'news', items: [created] });
    item = created;
    return created;
  };

  /** Firma vydělává za jízdy; o neobvyklém roce se mluví, až auto dojede. */
  let years: Extract<GameEvent, { type: 'FIRM_YEAR' }>[] = [];
  const tellYears = () => {
    for (const year of years) news(year, year.playerId);
    years = [];
  };

  for (const event of events) {
    const isPassing = event.type === 'LOAN_TAKEN' || (event.type === 'CHANGED' && event.atNode);
    if (!isPassing && event.type !== 'FIRM_YEAR') tellYears();
    switch (event.type) {
      case 'FIRM_YEAR':
        years.push(event);
        break;
      case 'ROUND_STARTED':
        beats.push({ kind: 'round', round: event.round });
        item = null;
        break;
      case 'TURN_STARTED':
        beats.push({ kind: 'turn', playerIds: event.playerIds });
        item = null;
        break;
      case 'SPUN': {
        const { playerId, value, purpose, dice, force, lottery, need } = event;
        const roll: Roll = {
          playerId,
          value,
          ...(dice ? { dice } : {}),
          ...(force ? { force } : {}),
          ...(lottery ? { lottery } : {}),
          ...(need ? { need } : {}),
        };
        // Hod o útratu je součástí škádlivé karty, výsledek ukáže její zpráva.
        if (purpose === 'BILL') break;
        if (!dice && isCrowded) {
          rolls.set(playerId, value);
          break;
        }
        const last = beats.at(-1);
        if (isSimultaneous && last?.kind === 'spin' && last.purpose === purpose) {
          last.spins.push(roll);
        } else {
          beats.push({ kind: 'spin', spins: [roll], purpose });
        }
        item = null;
        break;
      }
      case 'SPIN_ADJUSTED':
        beats.push({ kind: 'adjust', playerId: event.playerId, value: event.value });
        break;
      case 'MOVED': {
        const move = { playerId: event.playerId, path: event.path };
        const last = beats.at(-1);
        if (last?.kind === 'drive') last.moves.push(move);
        else beats.push({ kind: 'drive', moves: [move], passing: [] });
        item = null;
        passing = null;
        break;
      }
      case 'CHANGED': {
        const change: Change = {
          playerId: event.playerId,
          effect: event.effect,
          loans: 0,
          reason: event.reason,
        };
        const last = beats.at(-1);
        if (event.atNode && last?.kind === 'drive') {
          passing = { ...change, node: event.atNode };
          last.passing.push(passing);
          break;
        }
        passing = null;
        const owner = item as NewsItem | null;
        const belongs = owner && BELONGS[owner.event.type]?.includes(event.reason);
        const isShared =
          owner?.event.type === 'CHANGED' &&
          owner.event.reason === event.reason &&
          SHARED.includes(event.reason);
        if (owner && (belongs || isShared)) owner.changes.push(change);
        else if (QUIET.includes(event.reason)) {
          // V párty režimu vydělávají čísla po každém kole hodů, jedna chvilka stačí pro všechny.
          const isMore = last?.kind === 'quiet' && last.changes[0]?.reason === event.reason;
          if (isSimultaneous && isMore) last.changes.push(change);
          else beats.push({ kind: 'quiet', changes: [change] });
        } else news(event, event.playerId).changes.push(change);
        break;
      }
      case 'LOAN_TAKEN': {
        // Půjčka vždy následuje hned po změně, která ji způsobila.
        const target = passing ?? lastChange(beats, item, event.playerId);
        if (target) target.loans += event.count;
        break;
      }
      case 'LOAN_REPAID': {
        const target = lastChange(beats, item, event.playerId);
        if (target) target.loans -= event.count;
        break;
      }
      case 'PASSENGER_ADDED': {
        const owner = item as NewsItem | null;
        const isTwin =
          owner?.event.type === 'PASSENGER_ADDED' &&
          owner.playerId === event.playerId &&
          owner.changes.length === 0;
        if (isTwin) owner.count += 1;
        else news(event, event.playerId);
        break;
      }
      case 'PROJECT_DONE':
      case 'PROJECT_DECLINED':
      case 'TEASED':
        news(event, event.ownerId);
        break;
      case 'DUEL_WON':
        news(event, event.winnerId);
        break;
      case 'TREND_STARTED':
      case 'TREND_ENDED':
      case 'LOTTERY_DRAWN':
      case 'FINAL_STRETCH_STARTED':
      case 'MET':
        news(event, null);
        break;
      case 'GAME_FINISHED':
        beats.push({ kind: 'finish' });
        break;
      default:
        news(event, event.playerId);
    }
  }
  tellYears();
  return beats;
}

function lastChange(
  beats: readonly Beat[],
  item: NewsItem | null,
  playerId: PlayerId,
): Change | undefined {
  const last = beats.at(-1);
  const changes = last?.kind === 'quiet' ? last.changes : (item?.changes ?? []);
  return changes.findLast((change) => change.playerId === playerId);
}

/** Délky v sekundách podle DESIGN.md kap. 8. Server podle nich spouští časový limit. */
export const SECONDS = {
  round: 0.5,
  turn: 0.7,
  /** Hod v aréně a návrat kamery k autu. */
  spin: 3.2,
  /** U loterie napínají poslední dílky, proto kolo dojíždí déle. */
  spinLottery: 4,
  spinParty: 1.6,
  adjust: 0.6,
  quiet: 0.35,
  news: 1.9,
  bigNews: 2.6,
  /** Přehled celého kola: základ a přídavek za každou zprávu navíc. */
  newsRow: 0.4,
  newsMax: 5,
} as const;

/** Jednou za život: zaslouží si delší chvíli. */
const BIG: readonly GameEvent['type'][] = [
  'PROMOTED',
  'GRADUATED',
  'PASSENGER_ADDED',
  'RETIRED',
  'LOTTERY_DRAWN',
  'DUEL_WON',
  'TREND_STARTED',
  'FINAL_STRETCH_STARTED',
  'PERK_UNLOCKED',
  'GOAL_REACHED',
];

const TILE_LENGTH = 7.5;
const CRUISE_SPEED = 14;
const DRIVE_START_GAP = 0.25;

/** Odhad jízdy; scéna si přesný čas počítá z křivek silnice. */
function driveSeconds(moves: readonly { path: readonly NodeId[] }[]): number {
  const longest = Math.max(0, ...moves.map((move) => move.path.length - 1)) * TILE_LENGTH;
  const drive = Math.min(4, Math.max(1.2, longest / CRUISE_SPEED + 0.6));
  return drive + 0.7 + DRIVE_START_GAP * (moves.length - 1);
}

export function secondsOf(beat: Beat, { isSimultaneous }: BeatOptions): number {
  switch (beat.kind) {
    case 'drive':
      return driveSeconds(beat.moves);
    case 'news': {
      const isBig = beat.items.some((item) => BIG.includes(item.event.type));
      const base = isBig ? SECONDS.bigNews : SECONDS.news;
      return Math.min(SECONDS.newsMax, base + SECONDS.newsRow * (beat.items.length - 1));
    }
    case 'spin':
      if (beat.purpose === 'LOTTERY') return SECONDS.spinLottery;
      // V souboji hází jen jeden a dívají se všichni, proto se nespěchá ani v párty režimu.
      if (beat.purpose === 'DUEL') return SECONDS.spin;
      return isSimultaneous ? SECONDS.spinParty : SECONDS.spin;
    case 'finish':
      return 0;
    default:
      return SECONDS[beat.kind];
  }
}
