import { useCallback } from 'react';
import { create } from 'zustand';
import { cs } from './cs.ts';

export type TextKey = keyof typeof cs;
export type Dictionary = Readonly<Record<TextKey, string>>;

/** Nabídka jazyků; každý se jmenuje sám sebou, aby ho našel i ten, kdo jinému nerozumí. */
export const LANGUAGES = [
  { id: 'cs', label: 'Čeština' },
  { id: 'en', label: 'English' },
  { id: 'uk', label: 'Українська' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
  { id: 'sk', label: 'Slovenčina' },
  { id: 'pl', label: 'Polski' },
  { id: 'it', label: 'Italiano' },
  { id: 'es', label: 'Español' },
] as const;
export type Language = (typeof LANGUAGES)[number]['id'];

export type TextParams = Readonly<Record<string, string | number>>;
export type Text = (key: TextKey, params?: TextParams) => string;

const STORAGE_KEY = 'paths.language';
/** Čeština je vzor a záloha, proto je vždy po ruce. */
const dictionaries: Partial<Record<Language, Dictionary>> = { cs };
/** Ostatní jazyky se stahují až na požádání: všechny naráz by se do telefonu nevešly. */
const LOADERS: Readonly<Record<Exclude<Language, 'cs'>, () => Promise<Dictionary>>> = {
  en: () => import('./en.ts').then(({ en }) => en),
  uk: () => import('./uk.ts').then(({ uk }) => uk),
  de: () => import('./de.ts').then(({ de }) => de),
  fr: () => import('./fr.ts').then(({ fr }) => fr),
  sk: () => import('./sk.ts').then(({ sk }) => sk),
  pl: () => import('./pl.ts').then(({ pl }) => pl),
  it: () => import('./it.ts').then(({ it }) => it),
  es: () => import('./es.ts').then(({ es }) => es),
};

export async function loadLanguage(language: Language): Promise<void> {
  if (language === 'cs' || dictionaries[language]) return;
  dictionaries[language] = await LOADERS[language]();
}

/**
 * Jednopísmenná předložka, číslo ani procento nesmí zůstat na konci řádku samy a francouzská
 * interpunkce s mezerou na jeho začátku.
 */
const glue = (text: string): string =>
  text
    .replace(/(^|[\s(])([kvszouiaweyàèKVSZOUIAWEYÀÈівузойаяєжбІВУЗОЙАЯЄ]) (?=\S)/g, '$1$2\u00a0')
    .replace(/(\d\.?|\}) (?=%)|(\d\.?) (?=\p{Ll})/gu, '$1$2\u00a0')
    .replace(/ (?=[:;!?»])|(?<=«) /g, '\u00a0');

export function translate(language: Language, key: TextKey, params: TextParams = {}): string {
  return glue((dictionaries[language] ?? cs)[key]).replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => String(params[name] ?? placeholder),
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
    const known = LANGUAGES.find(({ id }) => id === code);
    if (known) return known.id;
  }
  return 'cs';
}

interface LanguageStore {
  language: Language;
  /** Zvolí jazyk a zapamatuje si ho. */
  setLanguage: (language: Language) => void;
}

export const useLanguage = create<LanguageStore>(() => ({
  language: 'cs',
  setLanguage: (language) => {
    localStorage.setItem(STORAGE_KEY, language);
    void showLanguage(language);
  },
}));

let wanted: Language = 'cs';

/** Přepne, až je slovník stažený. Bez spojení zůstane jazyk, který už hra má. */
export async function showLanguage(language: Language): Promise<void> {
  wanted = language;
  try {
    await loadLanguage(language);
  } catch (error) {
    console.warn(`Jazyk ${language} se nestáhl.`, error);
    return;
  }
  // Mezitím si hráč mohl vybrat něco jiného.
  if (wanted === language) useLanguage.setState({ language });
}

/** Jazyk, ve kterém má hra začít: uložený, nebo podle prohlížeče. */
export const startLanguage = (): Language =>
  pickLanguage(localStorage.getItem(STORAGE_KEY), navigator.languages);

export function useText(): Text {
  const language = useLanguage((store) => store.language);
  return useCallback((key, params) => translate(language, key, params), [language]);
}

/** Název uvnitř věty začíná malým písmenem, jen němčina píše podstatná jména velkým. */
export const insideSentence = (name: string): string =>
  useLanguage.getState().language === 'de' ? name : name.charAt(0).toLowerCase() + name.slice(1);
