import type { IconName } from './icons.ts';
import { SCENES, type SceneName } from './pictures/scenes.tsx';

/** Obrázek patří ke znaku stejně jako barva: dům má všude tutéž ulici. */
const BY_ICON: Partial<Record<IconName, SceneName>> = {
  house: 'home',
  family: 'family',
  heart: 'family',
  partner: 'together',
  rings: 'wedding',
  child: 'child',
  pet: 'pet',
  briefcase: 'work',
  gear: 'work',
  coin: 'money',
  cap: 'study',
  book: 'study',
  leaf: 'hobby',
  handshake: 'together',
  sunset: 'retirement',
  receipt: 'bill',
  loan: 'bill',
  wheel: 'fair',
  fork: 'fork',
  star: 'dream',
  card: 'journey',
  dice: 'journey',
  token: 'journey',
  balloons: 'party',
  flag: 'summit',
  medal: 'summit',
  trend: 'trend',
};

export const sceneOf = (icon: IconName | undefined): SceneName | undefined => icon && BY_ICON[icon];

/** Barevný obrázek ze světa hry. Je to ozdoba, obsah vždy říká nadpis. */
export function Picture({ scene, className = '' }: { scene: SceneName; className?: string }) {
  return (
    <svg
      viewBox="0 0 360 100"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    >
      {SCENES[scene]}
    </svg>
  );
}
