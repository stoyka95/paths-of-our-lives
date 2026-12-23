import { content } from '@paths/content';
import {
  boardFor,
  careerDef,
  type Decision,
  type DecisionKind,
  type DecisionOption,
  type Effect,
  type GameView,
  type NodeId,
  type PlayerId,
} from '@paths/engine';
import { cardKey, insideSentence, keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
import { rankName } from './career.ts';
import { countTiles, tileFace } from './tiles.ts';

export interface Choice {
  id: string;
  title: string;
  detail?: string;
  effect?: Effect;
  icon?: IconName;
  /** Volba míří na hráče; ukáže se jeho značka. */
  playerId?: PlayerId;
  isLocked: boolean;
  /** Proč volba teď nejde. */
  lockNote?: string;
  /** Volby se stejným nadpisem patří k sobě (renovace a prodej jednoho domu). */
  group?: string;
  /** Ve skupině stojí na vlastním řádku. */
  isWide?: boolean;
  node?: NodeId;
  /** Klávesa, když má jít o něco jiného než pořadí volby. */
  hotkey?: string;
}

export type Layout = 'LIST' | 'ROADS' | 'NUMBERS' | 'WHEEL';

export interface DecisionText {
  title: string;
  body?: string;
  icon: IconName;
  layout: Layout;
  choices: Choice[];
}

const ICONS: Readonly<Record<DecisionKind, IconName>> = {
  DREAM: 'star',
  START_PATH: 'fork',
  FIELD: 'cap',
  CAREER_OFFER: 'briefcase',
  PREP: 'dice',
  NUMBER: 'dice',
  RENOVATE: 'house',
  ADJUST: 'token',
  CARD_CHOICE: 'card',
  PROJECT_INVITE: 'handshake',
  PROJECT_REPLY: 'handshake',
  HOBBY_OFFER: 'leaf',
  HOBBY_SWAP: 'leaf',
  HOUSE: 'house',
  HOUSE_BID: 'house',
  CAREER_TILE: 'briefcase',
  CLINIC: 'child',
  SHELTER: 'pet',
  DUEL: 'dice',
  DUEL_THROW: 'dice',
  LOTTERY: 'wheel',
  LOTTERY_SPIN: 'wheel',
  WEDDING: 'rings',
  ROUTE: 'fork',
  LEARNING: 'book',
  SECOND_ROUTE: 'fork',
  CELEBRATION: 'balloons',
  RETIREMENT_STYLE: 'sunset',
  MENTEE: 'partner',
  TEASE_TARGET: 'card',
};

/** Nadpis oslovuje toho, kdo má něco udělat, ne toho, od koho nabídka přišla. */
const ON_TURN: readonly DecisionKind[] = ['PREP', 'LOTTERY_SPIN', 'DUEL_THROW'];

type Face = Omit<Choice, 'id' | 'isLocked' | 'lockNote'>;

/** Texty jednoho rozhodnutí. Stejné pro televizi i mobil, vzhled dodá obrazovka. */
export function describeDecision(text: Text, view: GameView, decision: Decision): DecisionText {
  const { kind, data } = decision;
  const nameOf = (id: string | number | undefined) =>
    view.players.find((player) => player.id === id)?.name ?? '';
  const params = {
    name: nameOf(ON_TURN.includes(kind) ? decision.playerId : data.fromId),
    rival: nameOf(data.fromId),
    rolled: data.rolled ?? '',
    price: money(data.price ?? 0),
    card: data.cardId ? text(cardKey(data.cardId)) : '',
    house: data.houseId ? text(keyOf('house', data.houseId)) : '',
    theirs: '',
  };
  const offered = decision.options[0]?.params?.theirs;
  if (kind === 'HOBBY_SWAP' && offered) params.theirs = text(keyOf('hobby', String(offered)));

  const isFirmOffer = kind === 'CAREER_OFFER' && data.reason === 'FIRM';
  const titleOf = () => text(keyOf('decision', isFirmOffer ? 'FIRM' : kind), params);
  return {
    title: kind === 'CARD_CHOICE' ? params.card : titleOf(),
    ...bodyOf(text, decision, params),
    icon: ICONS[kind],
    layout: layoutOf(kind),
    choices: newHouseFirst(decision).map((option) => {
      const { id, preview, locked } = option;
      const face = faceOf(text, decision, option, nameOf);
      const lockNote = locked ? whyLocked(text, view, decision, option) : null;
      return {
        id,
        isLocked: locked === true,
        ...(lockNote ? { lockNote } : {}),
        ...(preview ? { effect: preview } : {}),
        ...face,
      };
    }),
  };
}

/** Nejčastěji chybí peníze; hráč potřebuje vědět kolik. Dům jde i na půjčku, ten má vlastní větu. */
function whyLocked(
  text: Text,
  view: GameView,
  { kind, playerId, data }: Decision,
  { id, preview, params }: DecisionOption,
): string | null {
  if (id.startsWith('buy:')) return null;
  const card = kind === 'PROJECT_INVITE' && content.cards.find(({ id }) => id === data.cardId);
  const share = card && 'cost' in card ? card.cost : -(preview?.cash ?? 0);
  const cost = Number(params?.from ?? share);
  const cash = view.players.find((player) => player.id === playerId)?.cash ?? 0;
  if (cost > cash) return text('choice.missing', { amount: money(cost - cash) });
  return kind === 'PROJECT_INVITE' ? text('choice.theyCannot') : null;
}

function layoutOf(kind: DecisionKind): Layout {
  if (kind === 'ROUTE' || kind === 'LEARNING' || kind === 'SECOND_ROUTE') return 'ROADS';
  if (kind === 'LOTTERY' || kind === 'NUMBER') return 'NUMBERS';
  return kind === 'PREP' || kind === 'DUEL_THROW' ? 'WHEEL' : 'LIST';
}

function bodyOf(
  text: Text,
  decision: Decision,
  params: Record<string, string | number>,
): { body?: string } {
  const { kind, data } = decision;
  if (kind === 'LOTTERY_SPIN') {
    return { body: text('lottery.turn', { name: String(params.name) }) };
  }
  if (kind === 'CARD_CHOICE' || kind === 'PREP') return {};
  if (kind === 'HOUSE') return { body: text(houseBody(decision)) };
  if (kind === 'TEASE_TARGET') return { body: text(keyOf('card', data.cardId ?? '', 'how')) };
  if (kind === 'DUEL_THROW') {
    return { body: text(data.rolled ? 'duel.second' : 'duel.first', params) };
  }
  if (kind === 'LOTTERY' && data.picks?.length) return { body: text('decision.LOTTERY.second') };
  if (kind === 'LOTTERY' && decision.options[0]?.locked) {
    return { body: text('decision.LOTTERY.broke', params) };
  }
  if (kind === 'CAREER_OFFER' && data.reason === 'FIRM') {
    return { body: text('decision.FIRM.body') };
  }
  return { body: text(keyOf('decision', kind, 'body'), params) };
}

function faceOf(
  text: Text,
  { kind, data, options }: Decision,
  { id, params = {}, locked, preview }: DecisionOption,
  nameOf: (id: string | number | undefined) => string,
): Face {
  const amount = (key: string) => money(Number(params[key] ?? 0));
  switch (kind) {
    case 'DREAM': {
      const points = content.dreams.find((dream) => dream.id === id)?.points ?? 0;
      const how = text(keyOf('dream', id, 'how'));
      return {
        title: text(keyOf('dream', id)),
        detail: `${how} ${text('dream.points', { points })}.`,
        icon: 'star',
      };
    }
    case 'START_PATH':
      return {
        title: text(keyOf('path', id)),
        detail: text(keyOf('path', id, 'how'), { from: amount('from') }),
        icon: PATH_ICONS[id] ?? 'fork',
      };
    case 'FIELD':
      if (params.doctorate) {
        return {
          title: text('field.doctorate', { field: text(keyOf('field', id)) }),
          detail: text('field.doctorate.how'),
          icon: 'cap',
        };
      }
      return {
        title: text(keyOf('field', id)),
        detail: text('field.pay', { how: text(keyOf('field', id, 'how')), ...payRange(id) }),
        icon: FIELD_ICONS[id] ?? 'cap',
      };
    case 'CAREER_OFFER': {
      if (id === 'keep') return { title: text('offer.keep'), icon: 'forward' };
      const { bonus, field, firm, pay } = careerDef(content, id);
      const how = {
        salary: amount('salary'),
        top: money(Math.max(...pay)),
        rank: rankName(text, id, Number(params.level ?? 1)),
      };
      const offer = firm
        ? text('offer.firm', { ...how, risk: text(keyOf('risk', firm.risk)) })
        : text('offer.how', { ...how, bonus: text(keyOf('bonus', bonus)) });
      return {
        title: text(keyOf('career', id)),
        detail: field === 'DIRECT' ? offer : `${offer} ${text(keyOf('field', field, 'how'))}.`,
        icon: FIELD_ICONS[field] ?? 'briefcase',
      };
    }
    case 'PREP':
      if (params.force) {
        return {
          title: text(keyOf('dice', 'force', String(params.force))),
          detail: text(keyOf('dice', 'force', String(params.force), 'how')),
          icon: 'dice',
        };
      }
      if (id === 'repay') {
        return {
          title: text('loan.repay'),
          detail: text('loan.left', { count: params.count ?? 0 }),
          icon: 'loan',
        };
      }
      if (id === 'number') return { title: text('number.buy'), icon: 'dice' };
      if (id === 'token') return { title: text('token.buy'), icon: 'token' };
      if (id === 'renovate') {
        const detail = text('house.renovateFrom', { from: amount('from') });
        return { title: text('house.renovateAny'), detail, icon: 'house' };
      }
      return modeFace(text, String(params.mode));
    case 'ADJUST': {
      if (id === 'reroll') {
        return {
          title: text('adjust.reroll'),
          detail: text('adjust.reroll.how'),
          effect: { tokens: -1 },
          icon: 'dice',
          hotkey: 'R',
        };
      }
      const node = String(params.node) as NodeId;
      const face = tileFace(boardFor(content), node);
      return {
        title: text('adjust.go', { value: params.value ?? '' }),
        detail: text(face.name),
        icon: face.icon,
        node,
        // Stejné číslo jako na značce nad políčkem; desítka je nula.
        hotkey: String(Number(params.value) % 10),
        ...(id === 'keep' ? {} : { effect: { tokens: -1 } }),
      };
    }
    case 'CARD_CHOICE':
      return { title: text(keyOf('card', data.cardId ?? '', id)), icon: iconFor(preview) };
    case 'PROJECT_INVITE':
      if (id === 'alone') return { title: text('project.alone'), icon: 'forward' };
      return {
        title: nameOf(id),
        playerId: id,
        ...(locked ? { detail: text('project.poor') } : {}),
      };
    case 'TEASE_TARGET':
      return { title: nameOf(id), playerId: id };
    case 'MENTEE':
      if (id !== 'repay') return { title: nameOf(id), playerId: id };
      return {
        title: text('loan.repay'),
        detail: text('loan.left', { count: params.count ?? 0 }),
        icon: 'loan',
      };
    case 'PROJECT_REPLY':
      return id === 'yes'
        ? { title: text('project.yes'), icon: 'handshake' }
        : { title: text('project.no'), icon: 'forward' };
    case 'HOBBY_OFFER':
      if (id === 'keep') return { title: text('hobby.keep'), icon: 'forward' };
      return {
        title: text(keyOf('hobby', id)),
        detail: text(keyOf('hobby', id, 'how')),
        icon: 'leaf',
      };
    case 'HOBBY_SWAP':
      if (id === 'no') return { title: text('hobby.noSwap'), icon: 'forward' };
      return {
        title: text('hobby.swap'),
        detail: text('hobby.swap.how', { mine: text(keyOf('hobby', String(params.mine))) }),
        icon: 'leaf',
      };
    case 'RENOVATE':
    case 'HOUSE':
      return houseFace(text, id, params, locked === true, options);
    case 'HOUSE_BID':
      if (id === 'no') return { title: text('bid.no'), icon: 'forward' };
      return { title: text('bid.yes', { price: amount('price') }), icon: 'house' };
    case 'CAREER_TILE': {
      const how = {
        promote: () => text('career.promote.how', params),
        change: () => text('career.change.how'),
        firm: () => text('career.firm.how'),
      };
      const detail = how[id as keyof typeof how]?.();
      return {
        title: text(keyOf('career', id)),
        icon: CAREER_ICONS[id] ?? 'briefcase',
        ...(detail ? { detail } : {}),
      };
    }
    case 'CLINIC':
      return {
        title: text(keyOf('clinic', id)),
        ...(id === 'child' ? { detail: text('clinic.child.how') } : {}),
        icon: id === 'child' ? 'child' : 'handshake',
      };
    case 'SHELTER':
      if (id === 'help') return { title: text('shelter.help'), icon: 'handshake' };
      return { title: text(keyOf('pet', id)), detail: text(keyOf('pet', id, 'how')), icon: 'pet' };
    case 'NUMBER':
      if (id === 'back') return { title: text('prep.back'), icon: 'forward' };
      return {
        title: id,
        detail: amount('pay'),
        ...(params.ownerId ? { playerId: String(params.ownerId) } : {}),
      };
    case 'DUEL':
      if (id === 'watch') return { title: text('duel.watch'), icon: 'forward' };
      return {
        title: nameOf(id),
        detail: text('duel.gain', { gain: amount('gain') }),
        playerId: id,
      };
    case 'DUEL_THROW':
      return { title: text(keyOf('dice', 'force', String(params.force))), icon: 'dice' };
    case 'LOTTERY_SPIN':
      return { title: text('wheel.spin'), icon: 'wheel' };
    case 'LOTTERY':
      return id === 'skip' ? { title: text('lottery.skip'), icon: 'forward' } : { title: id };
    case 'WEDDING':
      return {
        title: text(id === 'yes' ? 'wedding.yes' : 'wedding.no'),
        icon: id === 'yes' ? 'rings' : 'star',
        ...(id === 'yes' ? { detail: text('wedding.yes.how', { gift: amount('gift') }) } : {}),
      };
    case 'ROUTE':
    case 'SECOND_ROUTE':
      return {
        title: text(keyOf('route', id)),
        detail: tilesOn(text, id),
      };
    case 'LEARNING':
      return {
        title: text(keyOf('learning', id)),
        detail: text(keyOf('learning', id, 'how')),
      };
    case 'CELEBRATION':
      return { title: text(keyOf('celebration', id)), icon: iconFor(preview) };
    case 'RETIREMENT_STYLE':
      return {
        title: text(keyOf('retirement', id)),
        icon: id === 'VILLA' ? 'house' : 'sunset',
        ...(id === 'VILLA' ? { detail: text('retirement.VILLA.how') } : {}),
      };
  }
}

/** Volba na kartě dostane obrázek podle toho, co hráči přinese nejvíc. */
function iconFor(effect: Effect | undefined): IconName {
  if (!effect) return 'card';
  const { cash = 0, love = 0, rest = 0, knowledge = 0, tokens = 0 } = effect;
  if (knowledge > 0 && knowledge >= love + rest) return 'book';
  if (love > 0 && love >= rest) return 'heart';
  if (rest > 0) return 'parasol';
  if (tokens > 0) return 'token';
  return cash > 0 ? 'coin' : 'card';
}

const FIELD_ICONS: Readonly<Record<string, IconName>> = {
  DIRECT: 'briefcase',
  CRAFT: 'house',
  GASTRO: 'balloons',
  RESCUE: 'flag',
  MED: 'heart',
  TECH: 'gear',
  ENG: 'sun',
  ECON: 'coin',
  LAW: 'handshake',
  ART: 'star',
  SCI: 'leaf',
  EDU: 'book',
};

const PATH_ICONS: Readonly<Record<string, IconName>> = {
  JOB: 'briefcase',
  COURSE: 'gear',
  UNI: 'cap',
  FIRM: 'coin',
};

/** Nejnižší a nejvyšší plat, na který se dá v oboru dostat. */
function payRange(field: string): { low: string; high: string } {
  const pays = content.careers.flatMap((career) =>
    career.field === field && !career.firm ? career.pay : [],
  );
  return { low: money(Math.min(...pays)), high: money(Math.max(...pays)) };
}

const CAREER_ICONS: Readonly<Record<string, IconName>> = {
  promote: 'trend',
  change: 'briefcase',
  course: 'book',
  firm: 'coin',
};

export function modeFace(text: Text, mode: string): Face {
  return { title: text(keyOf('mode', mode)), detail: text(keyOf('mode', mode, 'how')) };
}

const RENOVATION_ICONS: Readonly<Record<string, IconName>> = {
  SOLAR: 'sun',
  GARDEN: 'leaf',
  LIBRARY: 'book',
};

/** Otázka se během zastavení opakuje, proto věta říká jen to, co ještě jde udělat. */
function houseBody({ options, data }: Decision) {
  const has = (start: string) => options.some(({ id }) => id.startsWith(start));
  if (has('buy:')) {
    return has('renovate:') || has('sell:') ? 'decision.HOUSE.more' : 'decision.HOUSE.body';
  }
  const upgrades = options.filter(({ id }) => id.startsWith(`renovate:${data.bought}:`));
  if (upgrades.length === 0) return 'decision.HOUSE.own';
  return upgrades.every(({ locked }) => locked) ? 'decision.HOUSE.broke' : 'decision.HOUSE.bought';
}

/** Karta se po koupi ptá na nový dům, proto nesmí jeho vylepšení ležet až pod ostatními domy. */
function newHouseFirst({ options, data }: Decision): readonly DecisionOption[] {
  const isNew = ({ params }: DecisionOption) => params?.houseId === data.bought;
  if (!data.bought) return options;
  return [...options.filter(isNew), ...options.filter((option) => !isNew(option))];
}

function houseFace(
  text: Text,
  id: string,
  params: Readonly<Record<string, string | number>>,
  isLocked: boolean,
  options: readonly DecisionOption[],
): Face {
  if (id === 'done') return { title: text('house.done'), icon: 'forward' };
  if (id === 'back') return { title: text('prep.back'), icon: 'forward' };
  const house = text(keyOf('house', String(params.houseId)));
  const price = money(Number(params.price));
  if (id.startsWith('buy:')) {
    const district = content.houses.find((candidate) => candidate.id === params.houseId)?.district;
    return {
      title: house,
      detail: isLocked ? text('house.tooExpensive') : text(keyOf('district', district ?? '')),
      icon: 'house',
    };
  }
  const canRenovate = options.some((option) => option.id.startsWith(`renovate:${params.houseId}:`));
  const group = canRenovate ? text('house.renovate', { house }) : house;
  if (id.startsWith('sell:')) {
    return {
      title: text('house.sell', { house }),
      detail: text('house.sell.how', { price }),
      group,
      isWide: true,
      icon: 'coin',
    };
  }
  const renovation = String(params.renovation);
  return {
    title: text(keyOf('renovation', renovation)),
    ...(renovation === 'SOLAR'
      ? { detail: text('house.solar', { value: money(Number(params.value)) }) }
      : {}),
    group,
    icon: RENOVATION_ICONS[renovation] ?? 'house',
  };
}

/** Čím se větve liší; ostatní políčka jsou na obou podobná. */
const ROUTE_TILES = ['CLINIC', 'SHELTER', 'CAREER', 'HOUSE'] as const;

function tilesOn(text: Text, segment: string): string {
  const counts = countTiles(boardFor(content), segment);
  return ROUTE_TILES.map((type) => ({ type, count: counts.get(type) ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ type, count }) => `${count}×\u00a0${insideSentence(text(keyOf('tile', type)))}`)
    .join(', ');
}
