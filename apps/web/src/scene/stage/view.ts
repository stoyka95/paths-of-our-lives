import { Vector3 } from 'three';

/** Kam se kamera právě dívá; sdílí to světlo, mlha a štítky. */
export const view = {
  target: new Vector3(130, 0, 100),
  distance: 260,
};

/** Dál už drobnosti (tráva, lavičky, chodci) nejsou vidět, proto se nekreslí. */
export const NEAR_DETAIL = 125;
