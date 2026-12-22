import type { SegmentDef } from '@paths/engine';

/** RULES.md kap. 3. */
export const segments: readonly SegmentDef[] = [
  { id: 'JOB', tiles: 'P A E A C P A H A L', next: ['CITY1'] },
  { id: 'COURSE', tiles: 'A1 P A1 E A1 H A1 P A1 Sg', next: ['CITY1'] },
  { id: 'UNI', tiles: 'A1 A2 E A1 P A2 F A1 L A2 P A1 E Sg', next: ['CITY1'] },
  { id: 'CITY1', tiles: 'A H P C A E F A P L A H C A E P A H C Sw', next: ['CITY2'] },
  { id: 'CITY2', tiles: 'P A E H A F C P A L Sr', turboTiles: 'Sr', next: ['FAMILY', 'URBAN'] },
  { id: 'FAMILY', tiles: 'F A H P F A E F A P H F A L F A P H A', next: ['MID'] },
  { id: 'URBAN', tiles: 'C A P L A C E A P C A H E A C A P H A', next: ['MID'] },
  { id: 'MID', tiles: 'P A H E A C P A Sl', next: ['STUDY', 'WORK'] },
  { id: 'STUDY', tiles: 'A1 A2 P A1 E A2 A1 Sg', next: ['COUNTRY'] },
  { id: 'WORK', tiles: 'A P C A E', next: ['COUNTRY'] },
  {
    id: 'COUNTRY',
    tiles: 'A P F H A E A C P L A H F A E A A E P H A',
    turboTiles: 'A P H E A',
    next: ['COAST'],
  },
  { id: 'COAST', tiles: 'P A H F A C P A L E A P Sx', next: [] },
];
