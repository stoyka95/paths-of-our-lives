import { lazy, Suspense, useState } from 'react';
import { LANGUAGES, useLanguage, useText } from '../i18n/index.ts';
import { HomeActions } from './HomeActions.tsx';

// Mapa se stahuje jen na velké obrazovce; mobil se tu většinou jen připojuje ke hře.
const TitleScene = lazy(() => import('./TitleScene.tsx'));
const isWide = () => window.matchMedia('(min-width: 1024px) and (min-height: 600px)').matches;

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
      <div className="deck relative rounded-sign p-7 lg:max-w-2xl lg:p-11">
        <h1 className="font-extrabold text-balance text-5xl leading-none lg:text-7xl">
          {text('app.name')}
        </h1>
        <p className="mt-6 max-w-[32ch] text-ink-soft text-xl leading-normal lg:text-2xl">
          {text('home.tagline')}
        </p>
        <HomeActions />
      </div>

      <fieldset className="relative flex flex-wrap gap-2">
        <legend className="sr-only">{text('home.language')}</legend>
        {LANGUAGES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            lang={id}
            aria-pressed={id === language}
            onClick={() => setLanguage(id)}
            className="min-h-12 cursor-pointer rounded-button border border-line bg-paper px-3 pt-0.5 font-semibold text-lg sm:px-5 lg:text-2xl aria-pressed:border-lacquer aria-pressed:bg-lacquer aria-pressed:text-on-color"
          >
            {label}
          </button>
        ))}
      </fieldset>
    </main>
  );
}
