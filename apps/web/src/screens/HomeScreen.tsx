import { lazy, Suspense, useState } from 'react';
import { hasSavedGame } from '../game/savedGame.ts';
import { type Language, useLanguage, useText } from '../i18n/index.ts';

const LANGUAGES: readonly { id: Language; label: string }[] = [
  { id: 'cs', label: 'Čeština' },
  { id: 'en', label: 'English' },
];

// Mapa se stahuje jen na velké obrazovce; mobil se tu většinou jen připojuje ke hře.
const TitleScene = lazy(() => import('./TitleScene.tsx'));
const isWide = () => window.matchMedia('(min-width: 1024px) and (min-height: 600px)').matches;

const BUTTON =
  'inline-flex min-h-14 items-center rounded-button px-8 pt-1 font-semibold text-ink text-xl hover:bg-sign-yellow lg:text-2xl';

export function HomeScreen() {
  const text = useText();
  const { language, setLanguage } = useLanguage();
  const [hasScene] = useState(isWide);

  return (
    <main className="flex min-h-dvh flex-col justify-between gap-12 p-6 lg:p-12">
      {hasScene && (
        <Suspense>
          <TitleScene />
        </Suspense>
      )}
      <div className="relative rounded-sign bg-sign-blue p-2 text-paper lg:max-w-3xl">
        <div className="rounded-button border-2 border-paper p-6 lg:p-10">
          <h1 className="font-extrabold text-balance text-5xl leading-none lg:text-7xl">
            {text('app.name')}
          </h1>
          <p className="mt-6 max-w-[32ch] text-xl leading-normal lg:text-2xl">
            {text('home.tagline')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {hasSavedGame() && (
              <a href="/local?continue" className={`${BUTTON} bg-sign-yellow hover:bg-paper`}>
                {text('home.continue')}
              </a>
            )}
            <a href="/local" className={`${BUTTON} bg-paper`}>
              {text('home.newGame')}
            </a>
          </div>
        </div>
      </div>

      <fieldset className="relative flex gap-2">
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
