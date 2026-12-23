import { content } from '@paths/content';
import {
  type Board,
  boardFor,
  type GameView,
  loansTotal,
  marketPrice,
  netWorth,
  nodeOf,
  numberPay,
  type PlayerView,
  salaryOf,
  walk,
} from '@paths/engine';
import { keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
import type { Owned } from '../ui/PlayerPlate.tsx';
import { petNames } from './life.ts';

/** Jedna věc, kterou hráč má: co to je a jakou má cenu. */
export interface Asset {
  id: string;
  icon: IconName;
  title: string;
  value?: string;
  /** Prázdný řádek jen říká, co hráči ještě chybí. */
  isEmpty?: boolean;
}

const crew = ({ partner, children, pets }: PlayerView) => Number(partner) + children + pets.length;

const careerName = (text: Text, { career, studying }: PlayerView): string | null => {
  if (career) return text(keyOf('career', career.careerId));
  return studying ? text('hud.student', { field: text(keyOf('field', studying)) }) : null;
};

export const ownedBy = (text: Text, player: PlayerView): Owned => ({
  career: player.studying && !player.career ? text('hud.studying') : careerName(text, player),
  level: player.career?.level ?? 0,
  houses: player.houses.length,
  family: crew(player),
});

/** Kolik políček zbývá k nejbližší výplatě; `null`, když už na trase žádná není. */
export function stepsToPayday(board: Board, { position, nextNode }: PlayerView): number | null {
  let at = position;
  let next = nextNode;
  for (let steps = 1; nodeOf(board, at).next.length > 0; steps++) {
    at = walk(board, at, next, 1).at(-1) ?? at;
    next = null;
    if (nodeOf(board, at).type === 'PAYDAY') return steps;
  }
  return null;
}

/** Majetek hráče od práce po dluhy, jak ho ukazuje panel vedle mapy. */
export function describeAssets(
  text: Text,
  view: GameView,
  player: PlayerView,
): { assets: Asset[]; worth: string } {
  const career = careerName(text, player);
  const steps = player.retirement ? null : stepsToPayday(boardFor(content), player);
  const family = [
    ...(player.partner ? [text('life.partner')] : []),
    ...(player.children > 0 ? [text('life.children', { count: player.children })] : []),
    ...petNames(text, player),
  ];
  const assets: Asset[] = [
    {
      id: 'career',
      icon: 'briefcase',
      title: career
        ? player.career
          ? text('assets.career', { career, level: player.career.level })
          : career
        : text('assets.noCareer'),
      ...(player.career ? { value: money(salaryOf(content, player)) } : {}),
      isEmpty: career === null,
    },
    ...(steps === null
      ? []
      : [{ id: 'payday', icon: 'coin' as const, title: text('assets.payday'), value: `${steps}` }]),
    ...player.houses.map((house) => ({
      id: `house-${house.houseId}`,
      icon: 'house' as const,
      title: text(keyOf('house', house.houseId)),
      value: money(marketPrice(content, view, house)),
    })),
    ...(player.houses.length === 0
      ? [{ id: 'houses', icon: 'house' as const, title: text('assets.noHouse'), isEmpty: true }]
      : []),
    ...(player.number === null
      ? []
      : [
          {
            id: 'number',
            icon: 'dice' as const,
            title: text('assets.number', { number: player.number }),
            value: `+${money(numberPay(view.players.length, player.number))}`,
          },
        ]),
    {
      id: 'family',
      icon: 'family',
      title: family.length > 0 ? family.join(', ') : text('assets.noFamily'),
      isEmpty: family.length === 0,
    },
    ...(player.loans.length === 0
      ? []
      : [
          {
            id: 'loans',
            icon: 'loan' as const,
            title: text('assets.loans', { count: player.loans.length }),
            value: money(-loansTotal(view, player)),
          },
        ]),
  ];
  return { assets, worth: money(netWorth(content, view, player)) };
}
