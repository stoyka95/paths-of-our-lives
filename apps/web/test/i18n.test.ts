import { expect, test } from 'vitest';
import { cs } from '../src/i18n/cs.ts';
import { en } from '../src/i18n/en.ts';
import { keyOf, pickLanguage, translate } from '../src/i18n/index.ts';
import { uk } from '../src/i18n/uk.ts';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

test.each([
  ['en', en],
  ['uk', uk],
])('jazyk %s má stejné klíče jako čeština, neprázdné texty a stejné parametry', (_, texts) => {
  expect(Object.keys(texts).sort()).toEqual(Object.keys(cs).sort());
  for (const key of Object.keys(cs).map((id) => keyOf(id))) {
    expect(cs[key], key).not.toBe('');
    expect(texts[key], key).not.toBe('');
    expect(placeholders(texts[key]), key).toEqual(placeholders(cs[key]));
  }
});

test('ukrajinské texty nemají cizí písmena ani rovný apostrof', () => {
  for (const [key, text] of Object.entries(uk)) {
    const plain = text.replace(/\{\w+\}/g, '');
    // Písmena, která ukrajinština nemá, a azbuka smíchaná s podobnou latinkou v jednom slově.
    expect(plain, key).not.toMatch(/[ыэёъ']/i);
    expect(plain, key).not.toMatch(/\p{Script=Cyrillic}[a-z]|[a-z]\p{Script=Cyrillic}/iu);
  }
});

test('jednopísmenné slovo nezůstane na konci řádku ani v ukrajinštině', () => {
  expect(translate('uk', 'retirement.VILLA')).toBe('Оселитися в\u00a0селі');
});

test('parametry se doplní do textu', () => {
  expect(translate('cs', 'room.code', { code: 'ABC23' })).toBe('Místnost ABC23');
});

test('výběr jazyka: uložený, potom prohlížeč, jinak čeština', () => {
  expect(pickLanguage('en', ['cs-CZ'])).toBe('en');
  expect(pickLanguage(null, ['de-DE', 'en-GB'])).toBe('en');
  expect(pickLanguage(null, ['uk-UA', 'en-US'])).toBe('uk');
  expect(pickLanguage('xx', ['de-DE'])).toBe('cs');
});
