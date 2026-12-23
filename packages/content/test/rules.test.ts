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
  const [jobs, firms] = [true, false].map((isJob) =>
    content.careers.filter(({ firm }) => (firm === null) === isJob),
  );
  expect(jobs).toHaveLength(78);
  for (const { id, pay, bonus } of jobs ?? []) {
    const cells = row(id, 9);
    expect(cells.slice(2, 8).map(Number), id).toEqual(pay);
    expect(cells[8]).toBe(`\`${bonus}\``);
  }
  expect(firms).toHaveLength(14);
  for (const { id, field, pay, firm } of firms ?? []) {
    const cells = row(id, 11);
    expect(cells.slice(2, 5), id).toEqual([`\`${field}\``, `${firm?.price}K`, `\`${firm?.risk}\``]);
    expect(cells.slice(5).map(Number), id).toEqual(pay);
  }
});

test('10 plat na vyšší pozici nikdy neklesne a každý obor má z čeho vybírat', () => {
  for (const { id, pay } of content.careers) {
    expect(
      [...pay].sort((a, b) => a - b),
      id,
    ).toEqual(pay);
  }
  for (const field of Object.keys(content.tuition)) {
    const own = content.careers.filter((career) => career.field === field);
    expect(own.filter(({ firm }) => !firm).length, field).toBeGreaterThanOrEqual(6);
    expect(
      own.some(({ firm }) => firm),
      field,
    ).toBe(true);
  }
});

test('9 školné odpovídá tabulce oborů', () => {
  for (const [field, price] of Object.entries(content.tuition)) {
    const line = rules.split('\n').find((text) => text.includes(`| \`${field}\` |`)) ?? '';
    expect(amount(line.split('|')[4]?.trim()), field).toBe(price);
  }
});

test('14 domy a výdaje odpovídají tabulkám', () => {
  expect(content.houses).toHaveLength(12);
  for (const house of content.houses) {
    const cells = row(house.id, 8);
    expect(cells.slice(3, 6).map(amount), house.id).toEqual([
      house.price,
      house.rest,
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
