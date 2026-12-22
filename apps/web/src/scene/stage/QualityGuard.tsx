import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { sceneClock } from './clock.ts';
import { guessQuality, judge, MEASURE_SECONDS } from './quality.ts';
import { useStage } from './store.ts';

/** Sám zvolí kvalitu a hlídá ji, dokud si ji hráč nenastaví ručně. */
export function QualityGuard() {
  const { gl } = useThree();
  const count = useRef({ frames: 0, seconds: 0, isSettled: false });

  useEffect(() => {
    const { isQualityAuto, set } = useStage.getState();
    if (isQualityAuto) set({ quality: guessQuality(gl) });
  }, [gl]);

  useFrame((_, delta) => {
    const { quality, isQualityAuto, set } = useStage.getState();
    const state = count.current;
    if (!isQualityAuto || state.isSettled || sceneClock.frozen !== null) return;
    // Dlouhá mezera znamená kompilaci shaderů nebo skrytou kartu, ne pomalou grafiku.
    if (delta > 0.4) return;
    state.frames += 1;
    state.seconds += delta;
    if (state.seconds < MEASURE_SECONDS) return;
    const next = judge(quality, state.frames, state.seconds);
    if (next === quality) state.isSettled = true;
    else set({ quality: next });
    state.frames = 0;
    state.seconds = 0;
  });
  return null;
}
