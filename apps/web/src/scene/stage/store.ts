import type { NodeId, PlayerColor, Renovation, VehicleKind } from '@paths/engine';
import { create } from 'zustand';
import type { Quality } from './quality.ts';

export type Passenger = 'PARTNER' | 'CHILD' | 'PET';

export interface CarView {
  id: string;
  seat: number;
  color: PlayerColor;
  vehicle: VehicleKind;
  passengers: readonly Passenger[];
}

export interface HouseView {
  playerId: string;
  color: PlayerColor;
  houseId: string;
  node: NodeId;
  renovation: Renovation | null;
}

export type Shot =
  | { mode: 'OVERVIEW' }
  | { mode: 'FOLLOW'; playerId: string }
  | { mode: 'GROUP'; playerIds: readonly string[] }
  | { mode: 'JUNCTION'; node: NodeId }
  /** Auto a políčka, mezi kterými hráč vybírá. */
  | { mode: 'RANGE'; playerId: string; nodes: readonly NodeId[] }
  | { mode: 'TILE'; node: NodeId }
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
  popups: readonly Popup[];
  quality: Quality;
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
  popups: [],
  quality: 'medium',
  isQualityAuto: true,
  set,
}));
