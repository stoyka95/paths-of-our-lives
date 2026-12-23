import { useEffect } from 'react';
import { useSound } from './store.ts';
import { bell } from './synth.ts';

const GESTURES = ['pointerdown', 'keydown'] as const;
const NOTES = [72, 79, 84];
const NOTE_GAP = 0.13;

let context: AudioContext | null = null;

/** Prohlížeč dovolí zvuk až po prvním klepnutí. */
function wake(): void {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  void context.resume();
}

/** Zazvoní na telefonu. Celý zvukový pult by s sebou přitáhl i 3D scénu, stačí tři tóny. */
export function chime(): void {
  if (context?.state !== 'running') return;
  const out = context.createGain();
  out.gain.value = useSound.getState().effects;
  out.connect(context.destination);
  for (const [i, pitch] of NOTES.entries()) {
    const at = context.currentTime + 0.02 + i * NOTE_GAP;
    bell({ context, out }, { at, pitch, length: 0.8, gain: 0.35 });
  }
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
