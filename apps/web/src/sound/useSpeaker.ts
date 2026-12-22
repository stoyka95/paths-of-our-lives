import { useEffect } from 'react';
import { speaker } from './speaker.ts';

const GESTURES = ['pointerdown', 'keydown'] as const;

/** Po dobu hry drží zvuk vzhůru; po odchodu ze hry hudba dozní. */
export function useSpeaker(): void {
  useEffect(() => {
    // Ke hře se obvykle dojde klepnutím v menu, pak se nemusí čekat na další.
    if (navigator.userActivation?.hasBeenActive) speaker.wake();
    for (const gesture of GESTURES) window.addEventListener(gesture, speaker.wake);
    document.addEventListener('visibilitychange', speaker.rest);
    return () => {
      for (const gesture of GESTURES) window.removeEventListener(gesture, speaker.wake);
      document.removeEventListener('visibilitychange', speaker.rest);
      speaker.setRegion(null);
    };
  }, []);
}
