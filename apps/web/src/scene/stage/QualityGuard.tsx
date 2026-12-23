import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { sceneClock } from './clock.ts';
import { guessQuality, judge, MEASURE_SECONDS } from './quality.ts';
import { useStage } from './store.ts';

interface Measuring {
  frames: number;
  seconds: number;
  isSettled: boolean;
  /** Snímky za sekundu před posledním snížením rozlišení. */
  before: number | undefined;
}

/** Sám zvolí kvalitu a hlídá ji, dokud si ji hráč nenastaví ručně. */
export function QualityGuard() {
  const { gl } = useThree();
  const count = useRef<Measuring>({ frames: 0, seconds: 0, isSettled: false, before: undefined });

  useEffect(() => {
    const { isQualityAuto, set } = useStage.getState();
    if (isQualityAuto) set({ quality: guessQuality(gl) });
  }, [gl]);

  useFrame((_, delta) => {
    const { quality, sharpness, isQualityAuto, set } = useStage.getState();
    const state = count.current;
    if (!isQualityAuto || state.isSettled || sceneClock.frozen !== null) return;
    // Dlouhá mezera znamená kompilaci shaderů nebo skrytou kartu, ne pomalou grafiku.
    if (delta > 0.4) return;
    state.frames += 1;
    state.seconds += delta;
    if (state.seconds < MEASURE_SECONDS) return;
    const fps = state.frames / state.seconds;
    const { isSettled, ...next } = judge({ quality, sharpness }, fps, state.before);
    state.isSettled = isSettled;
    state.before = next.sharpness < sharpness ? fps : undefined;
    set(next);
    state.frames = 0;
    state.seconds = 0;
  });
  return null;
}
