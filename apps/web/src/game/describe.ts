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
import { cardKey, keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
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
  /** Volby se stejným nadpisem patří k sobě (renovace a prodej jednoho domu). */
  group?: string;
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
  PREP: 'wheel',
  ADJUST: 'token',
  CARD_CHOICE: 'card',
  PROJECT_INVITE: 'handshake',
  PROJECT_REPLY: 'handshake',
  HOBBY_OFFER: 'leaf',
  HOBBY_SWAP: 'leaf',
  HOUSE: 'house',
  HOUSE_BID: 'house',
  CAREER_TILE: 'briefcase',
  FAMILY: 'family',
  LOTTERY: 'wheel',
  WEDDING: 'rings',
  ROUTE: 'fork',
  LEARNING: 'book',
  RETIREMENT_STYLE: 'sunset',
  MENTEE: 'partner',
  TEASE_TARGET: 'card',
};

type Face = Omit<Choice, 'id' | 'isLocked'>;

/** Texty jednoho rozhodnutí. Stejné pro televizi i mobil, vzhled dodá obrazovka. */
export function describeDecision(text: Text, view: GameView, decision: Decision): DecisionText {
  const { kind, data } = decision;
  const nameOf = (id: string | number | undefined) =>
    view.players.find((player) => player.id === id)?.name ?? '';
  const params = {
    name: nameOf(kind === 'PREP' ? decision.playerId : data.fromId),
    rolled: data.rolled ?? '',
    price: money(data.price ?? 0),
    card: data.cardId ? text(cardKey(data.cardId)) : '',
    house: data.houseId ? text(keyOf('house', data.houseId)) : '',
    theirs: '',
  };
  const offered = decision.options[0]?.params?.theirs;
  if (kind === 'HOBBY_SWAP' && offered) params.theirs = text(keyOf('hobby', String(offered)));

  return {
    title: kind === 'CARD_CHOICE' ? params.card : text(keyOf('decision', kind), params),
    ...bodyOf(text, decision, params),
    icon: ICONS[kind],
    layout: layoutOf(kind),
    choices: decision.options.map((option) => {
      const { id, preview, locked } = option;
      const face = faceOf(text, view, decision, option, nameOf);
      return {
        id,
        isLocked: locked === true,
        ...(preview ? { effect: preview } : {}),
        ...face,
      };
    }),
  };
}

function layoutOf(kind: DecisionKind): Layout {
  if (kind === 'ROUTE' || kind === 'LEARNING') return 'ROADS';
  if (kind === 'LOTTERY') return 'NUMBERS';
  return kind === 'PREP' ? 'WHEEL' : 'LIST';
}

function bodyOf(
  text: Text,
  { kind, data }: Decision,
  params: Record<string, string | number>,
): { body?: string } {
  if (kind === 'CARD_CHOICE' || kind === 'PREP') return {};
  if (kind === 'TEASE_TARGET') return { body: text(keyOf('card', data.cardId ?? '', 'how')) };
  if (kind === 'LOTTERY' && data.picks?.length) return { body: text('decision.LOTTERY.second') };
  return { body: text(keyOf('decision', kind, 'body'), params) };
}

function faceOf(
  text: Text,
  view: GameView,
  { kind, data }: Decision,
  { id, params = {}, locked }: DecisionOption,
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
        icon: id === 'JOB' ? 'briefcase' : id === 'UNI' ? 'cap' : 'gear',
      };
    case 'FIELD':
      return { title: text(keyOf('field', id)), detail: text(keyOf('field', id, 'how')) };
    case 'CAREER_OFFER': {
      if (id === 'keep') return { title: text('offer.keep') };
      const { bonus, field } = careerDef(content, id);
      const how = { salary: amount('salary'), level: params.level ?? 1 };
      return {
        title: text(keyOf('career', id)),
        detail: `${text('offer.how', { ...how, bonus: text(keyOf('bonus', bonus)) })} ${text(keyOf('field', field, 'how'))}.`,
      };
    }
    case 'PREP':
      if (id === 'spin') return { title: text('wheel.spin'), icon: 'wheel' };
      if (id === 'repay') {
        return {
          title: text('loan.repay'),
          detail: text('loan.left', { count: params.count ?? 0 }),
          icon: 'loan',
        };
      }
      return modeFace(text, String(params.mode));
    case 'ADJUST': {
      if (id === 'reroll') {
        return {
          title: text('adjust.reroll'),
          detail: text('adjust.reroll.how'),
          effect: { tokens: -1 },
          icon: 'wheel',
          hotkey: 'R',
        };
      }
      const node = String(params.node) as NodeId;
      const face = tileFace(boardFor(content, view.config.houseRules.turbo), node);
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
      return { title: text(keyOf('card', data.cardId ?? '', id)) };
    case 'PROJECT_INVITE':
      if (id === 'alone') return { title: text('project.alone') };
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
      return { title: text(id === 'yes' ? 'project.yes' : 'project.no') };
    case 'HOBBY_OFFER':
      if (id === 'keep') return { title: text('hobby.keep') };
      return { title: text(keyOf('hobby', id)), detail: text(keyOf('hobby', id, 'how')) };
    case 'HOBBY_SWAP':
      if (id === 'no') return { title: text('hobby.noSwap') };
      return {
        title: text('hobby.swap'),
        detail: text('hobby.swap.how', { mine: text(keyOf('hobby', String(params.mine))) }),
      };
    case 'HOUSE':
      return houseFace(text, id, params, locked === true);
    case 'HOUSE_BID':
      if (id === 'no') return { title: text('bid.no') };
      return { title: text('bid.yes', { price: amount('price') }) };
    case 'CAREER_TILE': {
      const how = {
        promote: () => text('career.promote.how', { roll: params.roll ?? '' }),
        change: () => text('career.change.how', { level: params.level ?? 1 }),
        business: () => text('career.business.how'),
      };
      const detail = how[id as keyof typeof how]?.();
      return { title: text(keyOf('career', id)), ...(detail ? { detail } : {}) };
    }
    case 'FAMILY':
      return {
        title: text(keyOf('family', id)),
        ...(id === 'child' ? { detail: text('family.child.how') } : {}),
        ...(id === 'no' ? {} : { icon: id === 'pet' ? 'pet' : 'child' }),
      };
    case 'LOTTERY':
      return { title: id === 'skip' ? text('lottery.skip') : id };
    case 'WEDDING':
      return {
        title: text(id === 'yes' ? 'wedding.yes' : 'wedding.no'),
        ...(id === 'yes' ? { detail: text('wedding.yes.how', { gift: amount('gift') }) } : {}),
      };
    case 'ROUTE':
      return {
        title: text(id === 'FAMILY' ? 'route.FAMILY' : 'route.URBAN'),
        detail: tilesOn(text, view, id),
      };
    case 'LEARNING':
      return {
        title: text(keyOf('learning', id)),
        detail: text(keyOf('learning', id, 'how')),
      };
    case 'RETIREMENT_STYLE':
      return {
        title: text(keyOf('retirement', id)),
        ...(id === 'VILLA' ? { detail: text('retirement.VILLA.how') } : {}),
      };
  }
}

export function modeFace(text: Text, mode: string): Face {
  return { title: text(keyOf('mode', mode)), detail: text(keyOf('mode', mode, 'how')) };
}

const RENOVATION_ICONS: Readonly<Record<string, IconName>> = {
  SOLAR: 'sun',
  GARDEN: 'leaf',
  LIBRARY: 'book',
};

function houseFace(
  text: Text,
  id: string,
  params: Readonly<Record<string, string | number>>,
  isLocked: boolean,
): Face {
  if (id === 'done') return { title: text('house.done') };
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
  if (id.startsWith('sell:')) {
    return {
      title: text('house.sell', { house }),
      detail: text('house.sell.how', { price }),
      group: house,
      icon: 'coin',
    };
  }
  const renovation = String(params.renovation);
  return {
    title: text(keyOf('renovation', renovation)),
    ...(renovation === 'SOLAR'
      ? { detail: text('house.solar', { value: money(Number(params.value)) }) }
      : {}),
    group: house,
    icon: RENOVATION_ICONS[renovation] ?? 'house',
  };
}

/** Čím se větve liší; ostatní políčka jsou na obou podobná. */
const ROUTE_TILES = ['FAMILY', 'CAREER', 'HOUSE'] as const;

function tilesOn(text: Text, view: GameView, segment: string): string {
  const counts = countTiles(boardFor(content, view.config.houseRules.turbo), segment);
  return ROUTE_TILES.map((type) => ({ type, count: counts.get(type) ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ type, count }) => `${count}× ${text(keyOf('tile', type)).toLowerCase()}`)
    .join(', ');
}
