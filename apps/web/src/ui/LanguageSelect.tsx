import { LANGUAGES, useLanguage, useText } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';

/** Výběr jazyka; devět jazyků se do přepínače vedle sebe nevejde. */
export function LanguageSelect({ className = '' }: { className?: string }) {
  const text = useText();
  const { language, setLanguage } = useLanguage();
  return (
    <label className={`field flex min-h-touch w-fit items-center gap-2.5 pl-4 ${className}`}>
      <Icon name="globe" className="size-[1.2em] shrink-0 text-accent" />
      <span className="sr-only">{text('home.language')}</span>
      <select
        value={language}
        onChange={(event) => {
          const next = LANGUAGES.find(({ id }) => id === event.target.value);
          if (next) setLanguage(next.id);
        }}
        className="min-h-touch cursor-pointer rounded-button pr-3 font-semibold"
      >
        {LANGUAGES.map(({ id, label }) => (
          <option key={id} value={id} lang={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
