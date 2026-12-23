import { lazy, Suspense, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { LanguageSelect } from '../ui/LanguageSelect.tsx';
import { HomeActions } from './HomeActions.tsx';

// Mapa se stahuje jen na velké obrazovce; mobil se tu většinou jen připojuje ke hře.
const TitleScene = lazy(() => import('./TitleScene.tsx'));
const isWide = () => window.matchMedia('(min-width: 1024px) and (min-height: 600px)').matches;

export function HomeScreen() {
  const text = useText();
  const [hasScene] = useState(isWide);

  return (
    <main className="page flex min-h-dvh flex-col justify-between gap-12 p-6 lg:p-12">
      {hasScene && (
        <Suspense>
          <TitleScene />
        </Suspense>
      )}
      <div className="glass relative rounded-[2.25rem] p-7 lg:max-w-2xl lg:p-11">
        <h1 className="font-bold text-balance text-5xl leading-[0.98] tracking-[-0.04em] lg:text-7xl">
          {text('app.name')}
        </h1>
        <p className="mt-6 max-w-[32ch] text-ink-soft text-xl leading-normal lg:text-2xl">
          {text('home.tagline')}
        </p>
        <HomeActions />
      </div>

      <div className="glass relative w-fit rounded-[1.4rem] p-1.5 text-lg lg:text-xl">
        <LanguageSelect />
      </div>
    </main>
  );
}
