import type {
  Avatar,
  NodeId,
  NodeType,
  PetId,
  PlayerColor,
  Renovation,
  VehicleKind,
} from '@paths/engine';
import { create } from 'zustand';
import { FULLY_GROWN, type Growth } from './growth.ts';
import type { Quality, Sharpness } from './quality.ts';

export type Passenger = 'PARTNER' | 'CHILD' | PetId;

export interface CarView {
  id: string;
  seat: number;
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
  passengers: readonly Passenger[];
}

/**
 * Koupený dům. Kde stojí, určuje `houseId` (houses/plots.ts). Vlastní-li tentýž dům v party
 * režimu víc hráčů, má každý svůj záznam a na parcele vlají vlajky všech.
 */
export interface HouseView {
  houseId: string;
  seat: number;
  color: PlayerColor;
  renovation: Renovation | null;
}

export type Shot =
  | { mode: 'OVERVIEW' }
  | { mode: 'FOLLOW'; playerId: string }
  /** Zblízka hráč, který si v přípravě vybírá. */
  | { mode: 'MEET'; playerId: string }
  /** Ještě blíž a zepředu: hráč si vybírá postavu a auto. */
  | { mode: 'SHOWCASE'; playerId: string }
  | { mode: 'GROUP'; playerIds: readonly string[] }
  | { mode: 'JUNCTION'; node: NodeId }
  /** Auto a políčka, mezi kterými hráč vybírá. */
  | { mode: 'RANGE'; playerId: string; nodes: readonly NodeId[] }
  | { mode: 'TILE'; node: NodeId }
  /** Aréna s kostkami. Po čase scény `until` se kamera sama vrací k autu hráče. */
  | { mode: 'DICE'; playerId: string; until?: number }
  /** Právě koupený nebo zrenovovaný dům. */
  | { mode: 'PLOT'; houseId: string }
  /** `isCovered`: spodní polovinu obrazu zakrývá vyúčtování. */
  | { mode: 'FINISH'; isCovered?: boolean }
  | { mode: 'TITLE' };

export interface Popup {
  id: number;
  node: NodeId;
  playerId: string;
  text: string;
  isGain: boolean;
}

export interface Target {
  node: NodeId;
  label: string;
}

/** Kostky v aréně. Bez hodnot jen čekají, až jimi hráč hodí. */
export interface DiceView {
  /** Nový hod má nový klíč, i když padne totéž. */
  key: string;
  color: PlayerColor;
  values: readonly [number, number] | null;
  /** Který ze spočítaných letů se přehraje. */
  seed: number;
  /** Pevný okamžik hodu pro snímky, v sekundách. */
  age?: number;
}

export type CelebrationKind = 'confetti' | 'hearts';

/** Kdo právě slaví. Nová oslava má nový klíč, i když slaví tentýž hráč. */
export interface Celebrations {
  key: number;
  parties: readonly { playerId: string; kind: CelebrationKind }[];
}

/** Políčko, které se ozve, až na něj auto dojede. */
export interface Landing {
  type: NodeType;
  x: number;
  z: number;
  /** Čas scény. */
  at: number;
}

interface StageStore {
  cars: readonly CarView[];
  houses: readonly HouseView[];
  /** Kdo je na tahu; jeho auto má značku nad střechou. */
  activeIds: readonly string[];
  /** Políčka, kam se dá právě dojet. */
  targets: readonly Target[];
  shot: Shot;
  /** Postup životem 0 až 1, řídí denní dobu. */
  progress: number;
  /** Jak daleko je postavený kraj. */
  growth: Growth;
  popups: readonly Popup[];
  dice: DiceView | null;
  celebrations: Celebrations | null;
  landings: readonly Landing[];
  quality: Quality;
  /** Podíl rozlišení scény; mění ho jen automatická kvalita. */
  sharpness: Sharpness;
  /** Kvalitu volí hra podle rychlosti, dokud ji hráč nezmění. */
  isQualityAuto: boolean;
  set: (patch: Partial<Omit<StageStore, 'set'>>) => void;
}

/** Co má scéna ukazovat. Plní ji přehrávač událostí nebo pevný stav pro snímky. */
export const useStage = create<StageStore>((set) => ({
  cars: [],
  houses: [],
  activeIds: [],
  targets: [],
  shot: { mode: 'OVERVIEW' },
  progress: 0.5,
  growth: FULLY_GROWN,
  popups: [],
  dice: null,
  celebrations: null,
  landings: [],
  quality: 'medium',
  sharpness: 1,
  isQualityAuto: true,
  set,
}));
