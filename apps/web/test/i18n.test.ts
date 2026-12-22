import { expect, test } from 'vitest';
import { cs } from '../src/i18n/cs.ts';
import { en } from '../src/i18n/en.ts';
import { pickLanguage, translate } from '../src/i18n/index.ts';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

test('oba jazyky mají stejné klíče, neprázdné texty a stejné parametry', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(cs).sort());
  for (const key of Object.keys(cs) as (keyof typeof cs)[]) {
    expect(cs[key], key).not.toBe('');
    expect(en[key], key).not.toBe('');
    expect(placeholders(en[key]), key).toEqual(placeholders(cs[key]));
  }
});

test('parametry se doplní do textu', () => {
  expect(translate('cs', 'screen.table', { code: 'ABC23' })).toBe(
    'Hlavní obrazovka, místnost ABC23',
  );
});

test('výběr jazyka: uložený, potom prohlížeč, jinak čeština', () => {
  expect(pickLanguage('en', ['cs-CZ'])).toBe('en');
  expect(pickLanguage(null, ['de-DE', 'en-GB'])).toBe('en');
  expect(pickLanguage('xx', ['de-DE'])).toBe('cs');
});
