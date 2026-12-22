import type { Board } from '@paths/engine';
import { type ReactNode, useCallback, useState } from 'react';
import { useText } from '../../i18n/index.ts';
import { GameScene } from '../../scene/GameScene.tsx';
import { SceneReady } from '../../scene/SceneReady.tsx';
import type { Traffic } from '../../scene/stage/traffic.ts';
import { Loading } from '../Loading.tsx';

interface StageProps {
  board: Board;
  traffic: Traffic;
  seats: number;
  children: ReactNode;
}

const hasWebgl = (() => {
  let known: boolean | null = null;
  return () => {
    known ??= document.createElement('canvas').getContext('webgl2') !== null;
    return known;
  };
})();

/** Celá hlavní obrazovka: 3D scéna a nad ní rozhraní. */
export function Stage({ board, traffic, seats, children }: StageProps) {
  const text = useText();
  const [isReady, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  if (!hasWebgl()) {
    return (
      <main className="flex min-h-dvh flex-col items-start justify-center gap-6 p-6 lg:p-16">
        <p className="max-w-[40ch] text-2xl leading-normal">{text('screen.noWebgl')}</p>
        <a href="/" className="font-semibold text-sign-blue text-xl underline underline-offset-4">
          {text('screen.back')}
        </a>
      </main>
    );
  }
  return (
    <main data-screen="table" className="relative h-dvh w-full overflow-hidden">
      <div className="absolute inset-0">
        <GameScene board={board} traffic={traffic} seats={seats}>
          <SceneReady onReady={onReady} />
        </GameScene>
      </div>
      {children}
      {!isReady && <Loading />}
    </main>
  );
}
