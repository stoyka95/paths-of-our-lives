import type { SegmentDef } from '@paths/engine';

/** RULES.md kap. 3. */
export const segments: readonly SegmentDef[] = [
  { id: 'JOB', tiles: 'P A E A C P A H P L', next: ['CITY1'] },
  { id: 'COURSE', tiles: 'A1 P A1 E A1 H A1 P A1 Sg', next: ['CITY1'] },
  { id: 'UNI', tiles: 'A1 A2 E A1 P A2 Z A1 L A2 P A1 E Sg', next: ['CITY1'] },
  { id: 'CITY1', tiles: 'A H P C A E A A P L B H C A E P A H C Sw', next: ['CITY2'] },
  { id: 'CITY2', tiles: 'P A E H D Z C P A L Sr', next: ['FAMILY', 'URBAN'] },
  { id: 'FAMILY', tiles: 'B A H P Z A E B A P H Z A L B A P H A', next: ['MID'] },
  { id: 'URBAN', tiles: 'C A P L A C E A P C A H E A C A P H A', next: ['MID'] },
  { id: 'MID', tiles: 'P A H E D C P A Sl', next: ['STUDY', 'WORK'] },
  { id: 'STUDY', tiles: 'A1 A2 P A1 E A2 A1 Sg', next: ['CROSS'] },
  { id: 'WORK', tiles: 'A P C A E', next: ['CROSS'] },
  { id: 'CROSS', tiles: 'A C Sv', next: ['LAKE', 'WIND'] },
  { id: 'LAKE', tiles: 'Z A H E A B A1 A D Z H A E A B L A P H A Z E A So', next: ['COUNTRY'] },
  {
    id: 'WIND',
    tiles: 'C A1 A H E A P A2 C D A A1 A L H A E P C A A2 A A So',
    next: ['COUNTRY'],
  },
  { id: 'COUNTRY', tiles: 'A P Z H A E A C P L A H B A E A D E P H A', next: ['COAST'] },
  { id: 'COAST', tiles: 'P A H Z A C P A L E D A1 A', next: ['ISLAND'] },
  {
    id: 'ISLAND',
    tiles: 'A1 P E A D A1 Z A H C A P B A2 H L A D A Z E A1 P A H C A A2 P A H Sx',
    next: [],
  },
];
