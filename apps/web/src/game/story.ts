import {
  type FinalResult,
  type GameView,
  happinessOf,
  type Milestone,
  type MilestoneType,
  type PlayerId,
  type PlayerView,
} from '@paths/engine';
import { cardKey, keyOf, type Text, type TextKey } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
import { ownsFirm } from './career.ts';

export interface Station {
  icon: IconName;
  /** Kde na cestě životem leží, 0 až 1. */
  at: number;
  label: string;
}

export interface Story {
  player: PlayerView;
  /** Přezdívka podle toho, v čem hráč vyčníval. */
  nickname: string;
  stations: Station[];
  lines: string[];
}

/** Čím vyšší číslo, tím spíš se o události bude vyprávět. */
const LOOKS: Readonly<Record<MilestoneType, { icon: IconName; weight: number }>> = {
  TWINS: { icon: 'child', weight: 9 },
  WINDFALL: { icon: 'coin', weight: 8 },
  LOTTERY: { icon: 'wheel', weight: 8 },
  BUSINESS: { icon: 'crown', weight: 8 },
  LATE_STUDY: { icon: 'book', weight: 8 },
  SINGLE: { icon: 'flag', weight: 7 },
  PROJECT: { icon: 'handshake', weight: 7 },
  WEDDING: { icon: 'rings', weight: 6 },
  CHILD: { icon: 'child', weight: 5 },
  HOUSE: { icon: 'house', weight: 5 },
  HOUSE_SOLD: { icon: 'house', weight: 5 },
  HOBBY: { icon: 'leaf', weight: 5 },
  DEGREE: { icon: 'cap', weight: 5 },
  DOCTORATE: { icon: 'cap', weight: 8 },
  PET: { icon: 'pet', weight: 5 },
  LOAN: { icon: 'loan', weight: 5 },
  CAREER: { icon: 'briefcase', weight: 4 },
  PROMOTED: { icon: 'medal', weight: 4 },
  PERK: { icon: 'star', weight: 3 },
  GOAL: { icon: 'flag', weight: 6 },
  RETIRED: { icon: 'sunset', weight: 1 },
};

/** O čem už mluvil někdo jiný, to se podruhé hodí jen z nouze. */
const REPEAT_PENALTY = 2.5;

/** Život každého hráče jako cesta se zastávkami, pár vět a přezdívka. */
export function tellStories(
  text: Text,
  view: GameView,
  result: FinalResult,
  lineCount: number,
): Story[] {
  const last = Math.max(1, ...view.milestones.map(({ round }) => round));
  const told = new Map<MilestoneType, number>();
  const nicknames = nicknamesOf(view, result);
  return view.players.map((player) => {
    const own = view.milestones.filter(({ playerId }) => playerId === player.id);
    const chosen = pick(own, lineCount, told);
    const dream = result.players[player.id];
    const dreamLine = dream && [
      text(dream.dreamDone ? 'story.dreamDone' : 'story.dreamMissed', {
        dream: text(keyOf('dream', dream.dreamId)),
      }),
    ];
    return {
      player,
      nickname: text(nicknames.get(player.id) ?? 'nick.calm'),
      stations: own.map((milestone) => ({
        icon: LOOKS[milestone.type].icon,
        at: milestone.round / last,
        label: sentence(text, milestone),
      })),
      lines: [...chosen.map((milestone) => sentence(text, milestone)), ...(dreamLine ?? [])],
    };
  });
}

function pick(
  own: readonly Milestone[],
  count: number,
  told: Map<MilestoneType, number>,
): Milestone[] {
  const chosen: Milestone[] = [];
  while (chosen.length < count) {
    const score = ({ type }: Milestone) =>
      LOOKS[type].weight - REPEAT_PENALTY * (told.get(type) ?? 0);
    const rest = own.filter(({ type }) => !chosen.some((other) => other.type === type));
    const best = rest.toSorted((a, b) => score(b) - score(a) || a.round - b.round)[0];
    if (!best) break;
    // U povýšení a profesí je zajímavé, kam to nakonec došlo.
    const final = own.findLast(({ type }) => type === best.type) ?? best;
    chosen.push(best.type === 'PROMOTED' || best.type === 'CAREER' ? final : best);
    told.set(best.type, (told.get(best.type) ?? 0) + 1);
  }
  return chosen.toSorted((a, b) => own.indexOf(a) - own.indexOf(b));
}

export function sentence(text: Text, { type, ref }: Milestone): string {
  switch (type) {
    case 'CAREER':
    case 'BUSINESS':
      return text(keyOf('story', type), { career: ref ? text(keyOf('career', ref)) : '' });
    case 'PROMOTED':
      return text('story.PROMOTED', { level: ref ?? '' });
    case 'DEGREE':
    case 'DOCTORATE':
      return text(keyOf('story', type), { field: ref ? text(keyOf('field', ref)) : '' });
    case 'HOUSE':
    case 'HOUSE_SOLD':
      return text(keyOf('story', type), { house: ref ? text(keyOf('house', ref)) : '' });
    case 'HOBBY':
      return text('story.HOBBY', { hobby: ref ? text(keyOf('hobby', ref)) : '' });
    case 'PROJECT':
      return text('story.PROJECT', { card: ref ? text(cardKey(ref)) : '' });
    case 'LOTTERY':
      return text('story.LOTTERY', { amount: money(Number(ref)) });
    case 'PERK':
      return text('story.PERK', { perk: ref ? text(keyOf('perk', ref)) : '' });
    case 'GOAL':
      return text('story.GOAL', { goal: ref ? text(keyOf('goal', ref)) : '' });
    case 'RETIRED':
      return text(ref === null ? 'story.RETIRED.late' : 'story.RETIRED');
    default:
      return text(keyOf('story', type));
  }
}

interface Trait {
  key: TextKey;
  /** Od jaké hodnoty stojí za řeč. */
  from: number;
  value: (player: PlayerView) => number;
}

/** Nejdřív ti, kdo v něčem vedou, potom na zbylé přezdívky ostatní; každá je jen jednou. */
function nicknamesOf(view: GameView, result: FinalResult): Map<PlayerId, TextKey> {
  const count = (type: MilestoneType) => (player: PlayerView) =>
    view.milestones.filter((other) => other.playerId === player.id && other.type === type).length;
  const own = (player: PlayerView) => result.players[player.id];
  const traits: readonly Trait[] = [
    { key: 'nick.family', from: 3, value: ({ children }) => children },
    { key: 'nick.keys', from: 3, value: count('HOUSE') },
    { key: 'nick.pets', from: 2, value: ({ pets }) => pets.length },
    { key: 'nick.jobs', from: 3, value: ({ careersHeld }) => careersHeld.length },
    { key: 'nick.luck', from: 1, value: count('LOTTERY') },
    {
      key: 'nick.student',
      from: 2,
      value: ({ degrees, doctorates }) => degrees.length + doctorates.length,
    },
    { key: 'nick.team', from: 2, value: ({ projectsDone }) => projectsDone },
    { key: 'nick.boss', from: 1, value: (player) => (ownsFirm(player) ? 1 : 0) },
    { key: 'nick.bank', from: 2, value: ({ loans }) => loans.length },
    { key: 'nick.top', from: 6, value: ({ career }) => career?.level ?? 0 },
    { key: 'nick.free', from: 1, value: ({ partner, children }) => (partner || children ? 0 : 1) },
    { key: 'nick.rich', from: 1, value: (player) => own(player)?.netWorth ?? 0 },
    { key: 'nick.happy', from: 1, value: happinessOf },
    { key: 'nick.wise', from: 1, value: (player) => own(player)?.knowledge ?? 0 },
  ];
  const names = new Map<PlayerId, TextKey>();
  const ranked = traits.map(({ key, from, value }) => ({
    key,
    order: view.players
      .filter((player) => value(player) >= from)
      .toSorted((a, b) => value(b) - value(a)),
  }));
  const free = ranked.filter(({ key, order: [leader] }) => {
    if (!leader || names.has(leader.id)) return true;
    names.set(leader.id, key);
    return false;
  });
  for (const { key, order } of free) {
    const next = order.find(({ id }) => !names.has(id));
    if (next) names.set(next.id, key);
  }
  return names;
}
