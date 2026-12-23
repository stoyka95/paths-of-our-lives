import { useEffect } from 'react';
import { useSound } from './store.ts';
import { bell } from './synth.ts';

const GESTURES = ['pointerdown', 'keydown'] as const;
/** Hlavička hlavního motivu hry (`themes.ts`): mi re mi, sol s oktávou. */
const NOTES = [
  [0, 76, 0.24],
  [0.11, 74, 0.2],
  [0.22, 76, 0.26],
  [0.36, 79, 0.3],
  [0.36, 72, 0.16],
  [0.5, 84, 0.24],
] as const;

let context: AudioContext | null = null;

/** Prohlížeč dovolí zvuk až po prvním klepnutí. */
function wake(): void {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  void context.resume();
}

/** Tóny zvonění; samostatně, aby šly vykreslit i bez telefonu. */
export function ring(target: BaseAudioContext, out: AudioNode, at: number): void {
  for (const [delay, pitch, gain] of NOTES) {
    bell({ context: target, out }, { at: at + delay, pitch, length: 1, gain });
  }
}

/** Zazvoní na telefonu. Celý zvukový pult by s sebou přitáhl i 3D scénu, stačí pár tónů. */
export function chime(): void {
  if (context?.state !== 'running') return;
  const out = context.createGain();
  out.gain.value = useSound.getState().effects;
  out.connect(context.destination);
  ring(context, out, context.currentTime + 0.02);
}

export function useChime(): void {
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) wake();
    for (const gesture of GESTURES) window.addEventListener(gesture, wake);
    return () => {
      for (const gesture of GESTURES) window.removeEventListener(gesture, wake);
    };
  }, []);
}
