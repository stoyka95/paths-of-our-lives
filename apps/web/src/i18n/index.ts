import { create } from 'zustand';
import { cs } from './cs.ts';
import { en } from './en.ts';

export type TextKey = keyof typeof cs;
export type Dictionary = Readonly<Record<TextKey, string>>;
export type Language = 'cs' | 'en';

const STORAGE_KEY = 'paths.language';
const dictionaries: Readonly<Record<Language, Dictionary>> = { cs, en };

export function translate(
  language: Language,
  key: TextKey,
  params: Readonly<Record<string, string | number>> = {},
): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    String(params[name] ?? placeholder),
  );
}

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

export function useText() {
  const language = useLanguage((store) => store.language);
  return (key: TextKey, params?: Readonly<Record<string, string | number>>) =>
    translate(language, key, params);
}
