import type { DreamDef, ExpenseDef, GoalDef, HobbyDef, HouseDef, PetDef } from '@paths/engine';

/** RULES.md kap. 18. */
export const goals: readonly GoalDef[] = [
  { id: 'homes', pillar: 'WEALTH', target: 2 },
  { id: 'toplevel', pillar: 'WEALTH', target: 6 },
  { id: 'savings', pillar: 'WEALTH', target: 500 },
  { id: 'fullcar', pillar: 'HAPPINESS', target: 3 },
  { id: 'joy', pillar: 'HAPPINESS', target: 30 },
  { id: 'balance', pillar: 'HAPPINESS', target: 2 },
  { id: 'wisdom', pillar: 'KNOWLEDGE', target: 28 },
  { id: 'degrees', pillar: 'KNOWLEDGE', target: 2 },
  { id: 'careers', pillar: 'KNOWLEDGE', target: 2 },
];

/** RULES.md kap. 14. */
export const expenses: readonly ExpenseDef[] = [
  { id: 'incometax', fixed: 0, salaryPercent: 50, perChild: 0 },
  { id: 'carservice', fixed: 25, salaryPercent: 0, perChild: 0 },
  { id: 'insurance', fixed: 15, salaryPercent: 0, perChild: 5 },
  { id: 'energy', fixed: 30, salaryPercent: 0, perChild: 0 },
  { id: 'dentist', fixed: 20, salaryPercent: 0, perChild: 5 },
  { id: 'backtax', fixed: 10, salaryPercent: 30, perChild: 0 },
  { id: 'phone', fixed: 35, salaryPercent: 0, perChild: 0 },
  { id: 'fine', fixed: 15, salaryPercent: 0, perChild: 0 },
];

/** RULES.md kap. 14. */
export const houses: readonly HouseDef[] = [
  { id: 'studio', district: 'center', price: 80, happiness: 1, knowledge: 0 },
  { id: 'container', district: 'countryside', price: 90, happiness: 1, knowledge: 1 },
  { id: 'coop', district: 'center', price: 110, happiness: 1, knowledge: 1 },
  { id: 'campusflat', district: 'campus', price: 120, happiness: 0, knowledge: 2 },
  { id: 'cottage', district: 'countryside', price: 130, happiness: 3, knowledge: 0 },
  { id: 'loft', district: 'center', price: 160, happiness: 2, knowledge: 1 },
  { id: 'rowhouse', district: 'suburb', price: 180, happiness: 3, knowledge: 0 },
  { id: 'smart', district: 'techpark', price: 200, happiness: 1, knowledge: 3 },
  { id: 'family', district: 'suburb', price: 220, happiness: 4, knowledge: 0 },
  { id: 'farm', district: 'countryside', price: 240, happiness: 3, knowledge: 2 },
  { id: 'penthouse', district: 'finance', price: 300, happiness: 4, knowledge: 1 },
  { id: 'villa', district: 'coast', price: 360, happiness: 6, knowledge: 0 },
];

/** RULES.md kap. 11. */
export const hobbies: readonly HobbyDef[] = [
  { id: 'podcast', effect: { cash: 10 }, everyPayday: true },
  { id: 'garden', effect: { happiness: 1 }, everyPayday: false },
  { id: 'indie', effect: { knowledge: 1 }, everyPayday: false },
  { id: 'ceramics', effect: { happiness: 1 }, everyPayday: false },
  { id: 'tutoring', effect: { knowledge: 1 }, everyPayday: false },
  { id: 'investblog', effect: { cash: 10 }, everyPayday: true },
];

/** RULES.md kap. 8.5. */
export const pets: readonly PetDef[] = [
  { id: 'dog', effect: { cash: -20, happiness: 3 } },
  { id: 'cat', effect: { cash: -10, happiness: 2 } },
  { id: 'parrot', effect: { cash: -10, happiness: 1, knowledge: 1 } },
  { id: 'turtle', effect: { cash: -5, happiness: 1, tokens: 1 } },
];

/** RULES.md kap. 12; podmínky vyhodnocuje engine. */
export const dreams: readonly DreamDef[] = [
  { id: 'magnate', points: 18 },
  { id: 'threejobs', points: 18 },
  { id: 'bigfamily', points: 10 },
  { id: 'twodegrees', points: 8 },
  { id: 'debtfree', points: 18 },
  { id: 'top', points: 10 },
  { id: 'flexlife', points: 8 },
  { id: 'zoo', points: 14 },
  { id: 'networker', points: 10 },
  { id: 'million', points: 8 },
  { id: 'polymath', points: 12 },
  { id: 'fullhouse', points: 12 },
  { id: 'early', points: 14 },
  { id: 'collector', points: 10 },
];
