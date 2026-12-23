import { content } from '@paths/content';
import {
  careerDef,
  type Effect,
  type GameView,
  loansTotal,
  marketPrice,
  type PlayerView,
  promotionOdds,
  salaryOf,
} from '@paths/engine';
import { keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
import { rankName } from './career.ts';

export interface LifeRow {
  id: string;
  icon: IconName;
  label: string;
  lines: { title: string; detail?: string; effect?: Effect }[];
  /** Co udělat, aby řádek nebyl prázdný. */
  empty: string;
}

/** Mazlíčci jménem; víc stejných se sečte. */
export const petNames = (text: Text, { pets }: Pick<PlayerView, 'pets'>): string[] =>
  [...new Set(pets)].map((id) => {
    const pet = text(keyOf('pet', id));
    const count = pets.filter((other) => other === id).length;
    return count > 1 ? text('life.pets', { pet, count }) : pet;
  });

/** Celý život hráče na jednom místě; prázdné řádky říkají, jak je získat. */
export function describeLife(text: Text, view: GameView, player: PlayerView): LifeRow[] {
  const { career, studying } = player;
  const careerLines: LifeRow['lines'] = [];
  if (career) {
    const { bonus, field, firm } = careerDef(content, career.careerId);
    const odds = promotionOdds(content, player);
    careerLines.push({
      title: text(keyOf('career', career.careerId)),
      detail: [
        `${text('life.level', {
          rank: rankName(text, career.careerId, career.level),
          level: career.level,
          pay: text(firm ? 'life.revenue' : 'life.pay'),
          salary: money(salaryOf(content, player)),
        })}.`,
        ...(odds ? [`${text('life.odds', { chance: odds.chance })}.`] : []),
        `${text(firm ? keyOf('risk', firm.risk) : keyOf('bonus', bonus))}.`,
        ...(field === 'DIRECT' ? [] : [`${text(keyOf('field', field, 'how'))}.`]),
      ].join(' '),
    });
  }
  if (studying) {
    careerLines.push({ title: text('hud.student', { field: text(keyOf('field', studying)) }) });
  }
  if (player.number !== null) {
    careerLines.push({ title: text('assets.number', { number: player.number }) });
  }

  const family: LifeRow['lines'] = [];
  if (player.partner) family.push({ title: text('life.partner') });
  if (player.children > 0)
    family.push({ title: text('life.children', { count: player.children }) });
  for (const title of petNames(text, player)) family.push({ title });

  const rows: Omit<LifeRow, 'label' | 'empty'>[] = [
    { id: 'career', icon: 'briefcase', lines: careerLines },
    {
      id: 'degrees',
      icon: 'cap',
      lines: [
        ...player.degrees.map((field) => ({ title: text(keyOf('field', field)) })),
        ...player.doctorates.map((field) => ({
          title: text('field.doctorate', { field: text(keyOf('field', field)) }),
        })),
      ],
    },
    {
      id: 'houses',
      icon: 'house',
      lines: player.houses.map((house) => {
        const worth = text('life.worth', { amount: money(marketPrice(content, view, house)) });
        const { houseId, renovation } = house;
        return {
          title: text(keyOf('house', houseId)),
          detail: renovation ? `${worth}, ${text(keyOf('renovation', renovation))}` : worth,
        };
      }),
    },
    { id: 'family', icon: 'family', lines: family },
    {
      id: 'hobby',
      icon: 'leaf',
      lines: player.hobbyId
        ? [
            {
              title: text(keyOf('hobby', player.hobbyId)),
              detail: text(keyOf('hobby', player.hobbyId, 'how')),
            },
          ]
        : [],
    },
    {
      id: 'perk',
      icon: 'star',
      lines: player.perk
        ? [
            {
              title: text(keyOf('perk', player.perk)),
              detail: text(keyOf('perk', player.perk, 'how')),
            },
          ]
        : [],
    },
    {
      id: 'loans',
      icon: 'loan',
      lines:
        player.loans.length > 0
          ? [
              {
                title: String(player.loans.length),
                detail: text('life.owed', { amount: money(loansTotal(view, player)) }),
              },
            ]
          : [],
    },
  ];
  return rows.map((row) => ({
    ...row,
    label: text(keyOf('life', row.id)),
    empty: text(keyOf('life', 'none', row.id)),
  }));
}
