import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pct, STYLES, TRENDS } from '@paths/engine';
import { expect, test } from 'vitest';
import { contentCs } from '../../../apps/web/src/i18n/content.cs.ts';
import { contentEn } from '../../../apps/web/src/i18n/content.en.ts';
import { content } from '../src/index.ts';

const rules = readFileSync(join(import.meta.dirname, '../../../RULES.md'), 'utf8');
const cells = (line: string) =>
  line
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
const row = (id: string, columns: number): string[] => {
  const found = rules
    .split('\n')
    .filter((line) => line.startsWith(`| \`${id}\``))
    .map(cells)
    .find((candidate) => candidate.length === columns);
  if (!found) throw new Error(`V RULES.md chybí řádek ${id}.`);
  return found;
};

function expectTexts(keys: readonly string[]): void {
  for (const dictionary of [contentCs, contentEn] as Readonly<Record<string, string>>[]) {
    expect(keys.filter((key) => !dictionary[key]?.trim())).toEqual([]);
  }
}

test('10 profese patří do oboru podle tabulky, pod níž jsou v pravidlech', () => {
  const sections = rules.slice(rules.indexOf('## 10.'), rules.indexOf('## 11.'));
  let field = '';
  const found = new Map<string, string>();
  for (const line of sections.split('\n')) {
    field = /^\*\*.*\(`(\w+)`\)\*\*/.exec(line)?.[1] ?? field;
    const id = /^\| `([a-z]+)`/.exec(line)?.[1];
    if (id) found.set(id, field);
  }
  // Obor firmy je přímo v jejím řádku, hlídá ho rules.test.ts.
  for (const { id, field: own, firm } of content.careers) {
    if (!firm) expect(found.get(id), id).toBe(own);
  }
});

test('10 každá profese má text v obou jazycích', () => {
  expectTexts(content.careers.map((career) => `career.${career.id}`));
});

test('9 a 10 každý obor má název, bonus a šest pozic, firma také', () => {
  const fields = Object.keys(content.tuition);
  expectTexts([
    ...fields.flatMap((field) => [`field.${field}`, `field.${field}.how`]),
    ...[...fields, 'FIRM'].flatMap((id) =>
      [1, 2, 3, 4, 5, 6].map((level) => `rank.${id}.${level}`),
    ),
  ]);
});

test('14 pět projektů odpovídá tabulce', () => {
  const projects = content.cards.filter((card) => card.kind === 'PROJECT');
  expect(projects).toHaveLength(5);
  for (const project of projects) {
    const [, , cost = '', reward = ''] = row(project.id, 4);
    expect(Number.parseInt(cost, 10), project.id).toBe(project.cost);
    const numbers = [...reward.matchAll(/[+-]\d+/g)].map((match) => Number(match[0])).sort();
    expect(numbers, project.id).toEqual(Object.values(project.reward).sort());
  }
});

const DISTRICTS: Readonly<Record<string, string>> = {
  centrum: 'center',
  venkov: 'countryside',
  kampus: 'campus',
  předměstí: 'suburb',
  'tech park': 'techpark',
  techpark: 'techpark',
  'finanční čtvrť': 'finance',
  pobřeží: 'coast',
};

test('14 dvanáct domů: čtvrť, renovace 20 % a panely 40 % ceny', () => {
  expect(content.houses).toHaveLength(12);
  for (const house of content.houses) {
    const [, , district = '', , , , renovation = '', panels = ''] = row(house.id, 8);
    expect(DISTRICTS[district], house.id).toBe(house.district);
    expect(Number.parseInt(renovation, 10), house.id).toBe(pct(house.price, 20));
    expect(Number.parseInt(panels, 10), house.id).toBe(pct(house.price, 40));
  }
});

test('14 karty, domy, koníčky, sny, perky a trendy mají texty v obou jazycích', () => {
  expectTexts([
    ...[...content.cards, ...content.teaseCards].flatMap((card) => {
      if (card.kind === 'HOBBY') return ['card.hobby'];
      const key = `card.${card.id}`;
      if (card.kind === 'CHOICE') return [key, `${key}.a`, `${key}.b`];
      return card.kind === 'TEASE' ? [key, `${key}.how`] : [key];
    }),
    ...content.houses.map((house) => `house.${house.id}`),
    ...content.hobbies.flatMap((hobby) => [`hobby.${hobby.id}`, `hobby.${hobby.id}.how`]),
    ...content.dreams.flatMap((dream) => [`dream.${dream.id}`, `dream.${dream.id}.how`]),
    ...content.expenses.map((expense) => `expense.${expense.id}`),
    ...STYLES.flatMap((style) => [`perk.${style}`, `perk.${style}.how`]),
    ...TRENDS.flatMap((trend) => [`trend.${trend}`, `trend.${trend}.how`]),
    ...(['SOLAR', 'GARDEN', 'LIBRARY'] as const).map((kind) => `renovation.${kind}`),
  ]);
});
