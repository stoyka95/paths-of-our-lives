import type { Region } from '../world/terrain.ts';

/** Tři společné stavby kraje, každá patří jednomu pilíři. */
export type Pillar = 'wealth' | 'happiness' | 'knowledge';
export type PillarLevel = 0 | 1 | 2 | 3 | 4;
export type DistrictLevel = 0 | 1 | 2;

/** Jak daleko je kraj postavený; počítá se z toho, co hráči v životě vybrali. */
export interface Growth {
  pillars: Readonly<Record<Pillar, PillarLevel>>;
  districts: Readonly<Record<Region, DistrictLevel>>;
}

const everywhere = (level: DistrictLevel): Growth['districts'] => ({
  campus: level,
  center: level,
  finance: level,
  suburb: level,
  techpark: level,
  outskirts: level,
  country: level,
  coast: level,
  island: level,
});

export const FIRST_ROUND: Growth = {
  pillars: { wealth: 0, happiness: 0, knowledge: 0 },
  districts: everywhere(0),
};

export const FULLY_GROWN: Growth = {
  pillars: { wealth: 4, happiness: 4, knowledge: 4 },
  districts: everywhere(2),
};
