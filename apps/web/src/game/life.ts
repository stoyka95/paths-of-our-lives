import { content } from '@paths/content';
import {
  careerDef,
  type Effect,
  type GameView,
  loansTotal,
  marketPrice,
  type PlayerView,
  salaryOf,
} from '@paths/engine';
import { keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';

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
    const { bonus, field } = careerDef(content, career.careerId);
    careerLines.push({
      title: text(keyOf('career', career.careerId)),
      detail: `${text('life.level', {
        level: career.level,
        salary: money(salaryOf(content, player)),
      })}. ${text(keyOf('bonus', bonus))}. ${text(keyOf('field', field, 'how'))}.`,
    });
  }
  if (studying) {
    careerLines.push({ title: text('hud.student', { field: text(keyOf('field', studying)) }) });
  }
  if (player.hasBusiness) careerLines.push({ title: text('life.business') });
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
      lines: player.degrees.map((field) => ({ title: text(keyOf('field', field)) })),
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
