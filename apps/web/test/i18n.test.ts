import { beforeAll, describe, expect, test } from 'vitest';
import { cs } from '../src/i18n/cs.ts';
import {
  type Dictionary,
  keyOf,
  LANGUAGES,
  type Language,
  loadLanguage,
  pickLanguage,
  type TextKey,
  translate,
} from '../src/i18n/index.ts';

const KEYS = Object.keys(cs).map((id) => keyOf(id));
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

/** Písmena, která jazyk navíc k základní latince má; jiná do něj zatoulal překlad odjinud. */
const LETTERS: Readonly<Record<Exclude<Language, 'uk'>, string>> = {
  cs: 'áčďéěíňóřšťúůýž',
  en: '',
  de: 'äöüß',
  fr: 'àâæçéèêëîïôœùûüÿ',
  sk: 'áäčďéíĺľňóôŕšťúýž',
  pl: 'ąćęłńóśźż',
  it: 'àèéìíîòóù',
  es: 'áéíóúüñ',
};
/** Slova přejatá i s cizím písmenem. */
const BORROWED = /café|crème|résumé|jalapeño|déjà/giu;

beforeAll(() => Promise.all(LANGUAGES.map(({ id }) => loadLanguage(id))));

const dictionaryOf = async (language: Language): Promise<Dictionary> => {
  const module: Record<string, unknown> = await import(`../src/i18n/${language}.ts`);
  return module[language] as Dictionary;
};

describe.each(LANGUAGES.map(({ id }) => id))('jazyk %s', (language) => {
  test('má stejné klíče jako čeština, neprázdné texty a stejné parametry', async () => {
    const texts = await dictionaryOf(language);
    expect(Object.keys(texts).sort()).toEqual(Object.keys(cs).sort());
    for (const key of KEYS) {
      expect(texts[key].trim(), key).toBe(texts[key]);
      expect(texts[key], key).not.toBe('');
      expect(placeholders(texts[key]), key).toEqual(placeholders(cs[key]));
    }
  });

  test('má stejná čísla jako čeština', async () => {
    const texts = await dictionaryOf(language);
    // Číslice, které něco znamenají: body, ceny, kola. Slovem se smí napsat jen malé číslo.
    const numbers = (text: string) =>
      (text.replace(/\{\w+\}/g, '').match(/\d+/g) ?? []).filter((value) => Number(value) > 12);
    for (const key of KEYS)
      expect(numbers(texts[key]).sort(), key).toEqual(numbers(cs[key]).sort());
  });

  test.skipIf(language === 'uk')('nemá písmena z jiného jazyka', async () => {
    const texts = await dictionaryOf(language);
    const own = LETTERS[language as Exclude<Language, 'uk'>];
    for (const key of KEYS) {
      const plain = texts[key].replace(/\{\w+\}/g, '').replace(BORROWED, '');
      const foreign = [...plain.toLowerCase()].filter(
        (letter) => /\p{L}/u.test(letter) && !/[a-z]/.test(letter) && !own.includes(letter),
      );
      expect(foreign.join(''), `${key}: ${texts[key]}`).toBe('');
    }
  });
});

test('ukrajinské texty nemají cizí písmena ani rovný apostrof', async () => {
  for (const [key, text] of Object.entries(await dictionaryOf('uk'))) {
    const plain = text.replace(/\{\w+\}/g, '');
    // Písmena, která ukrajinština nemá, a azbuka smíchaná s podobnou latinkou v jednom slově.
    expect(plain, key).not.toMatch(/[ыэёъ']/i);
    expect(plain, key).not.toMatch(/\p{Script=Cyrillic}[a-z]|[a-z]\p{Script=Cyrillic}/iu);
  }
});

test('jednopísmenné slovo, číslo ani francouzská interpunkce nezůstanou na kraji řádku samy', () => {
  expect(translate('uk', 'retirement.VILLA')).toBe('Оселитися в\u00a0селі');
  // Německé podstatné jméno začíná velkým písmenem, i tak patří k číslu před sebou.
  const german = KEYS.map((key: TextKey) => translate('de', key)).join('\n');
  expect(german).not.toMatch(/\d (?=\p{L})/u);
  const french = KEYS.map((key: TextKey) => translate('fr', key)).join('\n');
  expect(french).not.toMatch(/ [:;!?»]|« /);
});

test('parametry se doplní do textu', () => {
  expect(translate('cs', 'room.code', { code: 'ABC23' })).toBe('Místnost ABC23');
});

test('výběr jazyka: uložený, potom prohlížeč, jinak čeština', () => {
  expect(pickLanguage('en', ['cs-CZ'])).toBe('en');
  expect(pickLanguage(null, ['de-DE', 'en-GB'])).toBe('de');
  expect(pickLanguage(null, ['ja-JP', 'pt-BR', 'uk-UA'])).toBe('uk');
  expect(pickLanguage('xx', ['es-MX'])).toBe('es');
  expect(pickLanguage('xx', ['ja-JP'])).toBe('cs');
});
