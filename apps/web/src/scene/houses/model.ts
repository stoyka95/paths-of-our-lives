import type { PlayerColor, Renovation } from '@paths/engine';
import type { BufferGeometry } from 'three';
import { Kit } from '../kit/Kit.ts';
import { type Random, seeded } from '../kit/random.ts';
import { PLAYER_HEX } from '../palette.ts';
import { cityHomes } from './cityHomes.ts';
import { countryHomes } from './countryHomes.ts';
import {
  type Annex,
  libraryPavilion,
  poolGarden,
  type SolarSpot,
  solarPanels,
} from './renovations.ts';

/** Co na domě závisí na majiteli a renovaci. */
export interface HouseLook {
  random: Random;
  /** Barva hráče: dveře, markýza, schránka. */
  accent: string;
  hasSolar: boolean;
}

export interface HouseModel {
  /** Výška nejvyššího místa. */
  h: number;
  solar: readonly SolarSpot[];
  annex: Annex;
  /** Barva stěn pracovny, aby patřila k domu. */
  annexWall: string;
  /** Pata stožáru na parcele. */
  flag: readonly [x: number, z: number];
  draw: (kit: Kit, look: HouseLook) => void;
  /** Co stojí na místě přístavby, dokud ji hráč nepostaví. */
  idle: (kit: Kit, look: HouseLook) => void;
}

const MODELS: Readonly<Record<string, HouseModel>> = { ...cityHomes, ...countryHomes };

export const HOUSE_IDS = Object.keys(MODELS);

export function houseModel(id: string): HouseModel {
  const model = MODELS[id];
  if (!model) throw new Error(`Dům ${id} nemá model.`);
  return model;
}

export interface HouseDetails {
  houseId: string;
  color: PlayerColor;
  /** V párty režimu může mít týž dům víc majitelů s různými renovacemi. */
  renovations: readonly Renovation[];
  /** Natočení parcely; zapeče se do geometrie, takže se dům ve scéně už neotáčí. */
  rotation: number;
}

export function drawHouse(kit: Kit, details: Omit<HouseDetails, 'rotation'>): void {
  const { houseId, color, renovations } = details;
  const model = houseModel(houseId);
  const hasSolar = renovations.includes('SOLAR');
  const look: HouseLook = {
    random: seeded(HOUSE_IDS.indexOf(houseId) * 97 + 5),
    accent: PLAYER_HEX[color],
    hasSolar,
  };
  model.draw(kit, look);
  if (hasSolar) solarPanels(kit, model.solar);
  // Místo je jen jedno: přednost má renovace, která přišla první.
  const annex = renovations.find((renovation) => renovation !== 'SOLAR');
  if (annex === 'GARDEN') poolGarden(kit, look.random, model.annex, look.accent);
  else if (annex === 'LIBRARY') libraryPavilion(kit, look.random, model.annex, model.annexWall);
  else model.idle(kit, look);
}

const cache = new Map<string, BufferGeometry>();

export function houseGeometry(details: HouseDetails): BufferGeometry {
  const { houseId, color, renovations, rotation } = details;
  const key = [houseId, color, ...renovations, rotation].join();
  let geometry = cache.get(key);
  if (!geometry) {
    const kit = new Kit();
    kit.at(0, 0, 0, rotation, () => drawHouse(kit, details));
    geometry = kit.build({ isStill: true });
    cache.set(key, geometry);
  }
  return geometry;
}
