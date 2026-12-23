import { useEffect } from 'react';
import { speaker } from './speaker.ts';

const GESTURES = ['pointerdown', 'keydown'] as const;

/** Každé viditelné tlačítko tiše cvakne; neviditelná plocha pro přeskočení zprávy ne. */
function click({ target }: MouseEvent): void {
  if (target instanceof Element && target.closest('button:not([aria-hidden])')) {
    speaker.play('tick');
  }
}

/** Po dobu hry drží zvuk vzhůru; po odchodu ze hry hudba dozní. */
export function useSpeaker(): void {
  useEffect(() => {
    // Ke hře se obvykle dojde klepnutím v menu, pak se nemusí čekat na další.
    if (navigator.userActivation?.hasBeenActive) speaker.wake();
    for (const gesture of GESTURES) window.addEventListener(gesture, speaker.wake);
    // Při zachycení: tlačítko může po klepnutí zmizet dřív, než událost probublá.
    document.addEventListener('click', click, true);
    document.addEventListener('visibilitychange', speaker.rest);
    return () => {
      for (const gesture of GESTURES) window.removeEventListener(gesture, speaker.wake);
      document.removeEventListener('click', click, true);
      document.removeEventListener('visibilitychange', speaker.rest);
      speaker.setRegion(null);
    };
  }, []);
}
