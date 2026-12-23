import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { content } from '../src/index.ts';

const rules = readFileSync(join(import.meta.dirname, '../../../RULES.md'), 'utf8');

/** Řádky tabulek z RULES.md, jejichž první buňka je dané id. */
function row(id: string, columns: number): string[] {
  const found = rules
    .split('\n')
    .filter((line) => line.startsWith(`| \`${id}\``))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    )
    .find((cells) => cells.length === columns);
  if (!found) throw new Error(`V RULES.md chybí řádek ${id}.`);
  return found;
}

const amount = (text = '') => Number.parseInt(text, 10);

test('10 profese odpovídají tabulkám', () => {
  expect(content.careers).toHaveLength(40);
  for (const career of content.careers) {
    const cells = row(career.id, 9);
    const salaries = cells.slice(2, 8).map(Number);
    expect(salaries, career.id).toEqual(
      [0, 1, 2, 3, 4, 5].map((i) => career.base + career.step * i),
    );
    expect(cells[8]).toBe(`\`${career.bonus}\``);
  }
});

test('14 domy a výdaje odpovídají tabulkám', () => {
  expect(content.houses).toHaveLength(12);
  for (const house of content.houses) {
    const cells = row(house.id, 8);
    expect(cells.slice(3, 6).map(amount), house.id).toEqual([
      house.price,
      house.happiness,
      house.knowledge,
    ]);
  }
  expect(content.expenses).toHaveLength(8);
  for (const expense of content.expenses) {
    expect(row(expense.id, 5).slice(2).map(amount), expense.id).toEqual([
      expense.fixed,
      expense.salaryPercent,
      expense.perChild,
    ]);
  }
});

test('14 volby: součet všech čísel v obou efektech sedí', () => {
  const choices = content.cards.filter((card) => card.kind === 'CHOICE');
  expect(choices).toHaveLength(24);
  for (const card of choices) {
    const cells = row(card.id, 7);
    card.options.forEach((option, i) => {
      const text = cells[3 + i * 2] ?? '';
      const numbers = [...text.matchAll(/[+-]\d+/g)].map((match) => Number(match[0])).sort();
      expect(numbers, `${card.id} ${i}`).toEqual(Object.values(option.effect).sort());
      expect(text).toContain(option.style);
    });
    const leisure = card.options.map((option) => option.leisure);
    expect(cells[6]).toBe(leisure[0] ? 'A' : leisure[1] ? 'B' : 'ne');
  }
});

test('18 společné cíle odpovídají tabulce', () => {
  const pillars = { WEALTH: 'Bohatství', HAPPINESS: 'Štěstí', KNOWLEDGE: 'Znalosti' };
  expect(content.goals).toHaveLength(9);
  for (const goal of content.goals) {
    const cells = row(goal.id, 4);
    expect(cells[2]).toBe(pillars[goal.pillar]);
    // „má partnera a koníček“ je bez čísla, znamená obojí.
    expect(amount(cells[3]?.match(/\d+/)?.[0] ?? '2'), goal.id).toBe(goal.target);
  }
});

test('12 sny a jedinečná id', () => {
  expect(content.dreams).toHaveLength(14);
  for (const dream of content.dreams) expect(Number(row(dream.id, 4)[3])).toBe(dream.points);
  const ids = [
    ...content.careers,
    ...content.cards,
    ...content.teaseCards,
    ...content.houses,
    ...content.hobbies,
    ...content.dreams,
    ...content.expenses,
  ].map((item) => item.id);
  expect(new Set(ids).size).toBe(ids.length);
});
