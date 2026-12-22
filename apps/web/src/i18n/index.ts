import { useCallback } from 'react';
import { create } from 'zustand';
import { cs } from './cs.ts';
import { en } from './en.ts';

export type TextKey = keyof typeof cs;
export type Dictionary = Readonly<Record<TextKey, string>>;
export type Language = 'cs' | 'en';

export type TextParams = Readonly<Record<string, string | number>>;
export type Text = (key: TextKey, params?: TextParams) => string;

const STORAGE_KEY = 'paths.language';
const dictionaries: Readonly<Record<Language, Dictionary>> = { cs, en };

/** Jednopísmenná předložka, číslo ani procento nesmí zůstat na konci řádku samy. */
const glue = (text: string): string =>
  text
    .replace(/(^|[\s(])([kvszouiaKVSZOUIA]) (?=\S)/g, '$1$2\u00a0')
    .replace(/(\d\.?|\}) (?=%)|(\d\.?) (?=\p{Ll})/gu, '$1$2\u00a0');

export function translate(language: Language, key: TextKey, params: TextParams = {}): string {
  return glue(dictionaries[language][key]).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    String(params[name] ?? placeholder),
  );
}

const isTextKey = (key: string): key is TextKey => Object.hasOwn(cs, key);

/** Klíč složený z druhu a id obsahu; chybějící text je chyba dat, ne stav hry. */
export function keyOf(...parts: readonly string[]): TextKey {
  const key = parts.join('.');
  if (!isTextKey(key)) throw new Error(`Chybí text ${key}`);
  return key;
}

/** Karty koníčků jsou v balíčku víckrát a mají společný název. */
export const cardKey = (id: string): TextKey =>
  id.startsWith('hobby') ? 'card.hobby' : keyOf('card', id);

/** Uložená volba, potom jazyk prohlížeče, jinak čeština (DESIGN.md kap. 7). */
export function pickLanguage(stored: string | null, preferred: readonly string[]): Language {
  for (const candidate of [stored, ...preferred]) {
    const code = candidate?.slice(0, 2).toLowerCase();
    if (code === 'cs' || code === 'en') return code;
  }
  return 'cs';
}

interface LanguageStore {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguage = create<LanguageStore>((set) => ({
  language:
    typeof window === 'undefined'
      ? 'cs'
      : pickLanguage(localStorage.getItem(STORAGE_KEY), navigator.languages),
  setLanguage: (language) => {
    localStorage.setItem(STORAGE_KEY, language);
    set({ language });
  },
}));

export function useText(): Text {
  const language = useLanguage((store) => store.language);
  return useCallback((key, params) => translate(language, key, params), [language]);
}
