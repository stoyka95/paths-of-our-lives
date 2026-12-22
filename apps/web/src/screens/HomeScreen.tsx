import { type Language, useLanguage, useText } from '../i18n/index.ts';

const LANGUAGES: readonly { id: Language; label: string }[] = [
  { id: 'cs', label: 'Čeština' },
  { id: 'en', label: 'English' },
];

export function HomeScreen() {
  const text = useText();
  const { language, setLanguage } = useLanguage();

  return (
    <main className="flex min-h-dvh flex-col justify-between gap-12 p-6 lg:p-16">
      <div className="rounded-sign bg-sign-blue p-2 text-paper lg:max-w-4xl">
        <div className="rounded-button border-2 border-paper p-6 lg:p-12">
          <h1 className="font-extrabold text-balance text-5xl leading-none lg:text-8xl">
            {text('app.name')}
          </h1>
          <p className="mt-6 max-w-[32ch] text-xl leading-normal lg:text-3xl">
            {text('home.tagline')}
          </p>
          <a
            href="/local"
            className="mt-10 inline-flex min-h-14 items-center rounded-button bg-paper px-8 pt-1 font-semibold text-ink text-xl hover:bg-sign-yellow lg:text-3xl"
          >
            {text('home.newGame')}
          </a>
        </div>
      </div>

      <fieldset className="flex gap-2">
        <legend className="sr-only">{text('home.language')}</legend>
        {LANGUAGES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            lang={id}
            aria-pressed={id === language}
            onClick={() => setLanguage(id)}
            className="min-h-12 cursor-pointer rounded-button border-4 border-paper bg-paper px-5 pt-0.5 font-semibold text-lg lg:text-2xl aria-pressed:border-sign-yellow"
          >
            {label}
          </button>
        ))}
      </fieldset>
    </main>
  );
}
