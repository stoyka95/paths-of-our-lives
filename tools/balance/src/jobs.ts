import { type BotLevel, COURSE_FIELDS, UNIVERSITY_FIELDS } from '@paths/engine';
import type { GameSpec } from './game.ts';
import type { Focus, Forced, Plan } from './strategies.ts';

export const COUNTS = [2, 4, 8] as const;
export const FOCUSES: readonly Focus[] = ['WEALTH', 'HAPPINESS', 'KNOWLEDGE'];

export interface Duel {
  id: string;
  title: string;
  /** Porovnávané volby; hraje se každá proti každé. */
  variants: readonly { id: string; label: string; force: Forced }[];
  /** Dvojic je u mnoha variant hodně, stačí jich zahrát míň. */
  share?: number;
}

const variant = (id: string, label: string, force: Forced) => ({ id, label, force });

export const DUELS: readonly Duel[] = [
  {
    id: 'path',
    title: 'Startovní cesta',
    variants: ['JOB', 'COURSE', 'UNI', 'FIRM'].map((id) => variant(id, id, { path: id })),
  },
  {
    id: 'field',
    title: 'Obor na univerzitě',
    variants: UNIVERSITY_FIELDS.map((id) => variant(id, id, { path: 'UNI', field: id })),
    share: 0.5,
  },
  {
    id: 'course',
    title: 'Obor odborného kurzu',
    variants: COURSE_FIELDS.map((id) => variant(id, id, { path: 'COURSE', field: id })),
  },
  {
    id: 'route',
    title: 'Okruh',
    variants: ['FAMILY', 'URBAN'].map((id) => variant(id, id, { route: id })),
  },
  {
    id: 'wedding',
    title: 'Svatba',
    variants: [variant('yes', 'ano', { wedding: 'yes' }), variant('no', 'ne', { wedding: 'no' })],
  },
  {
    id: 'learning',
    title: 'Zastávka Vzdělávání',
    variants: [
      variant('study', 'studium', { learning: 'study' }),
      variant('work', 'práce', { learning: 'work' }),
      variant('firm', 'firma', { learning: 'firm' }),
    ],
  },
  {
    id: 'secondRoute',
    title: 'Druhá cesta',
    variants: ['LAKE', 'WIND'].map((id) => variant(id, id, { secondRoute: id })),
  },
  {
    id: 'celebration',
    title: 'Oslava',
    variants: ['family', 'studies', 'save'].map((id) => variant(id, id, { celebration: id })),
  },
];

export interface Sizes {
  base: Record<number, number>;
  focus: Record<number, number>;
  /** Partií na každou dvojici variant. */
  duel: number;
}

export function buildJobs(sizes: Sizes, level: BotLevel, seed: string): GameSpec[] {
  const jobs: GameSpec[] = [];
  const add = (group: string, players: number, index: number, plans: Plan[]) => {
    jobs.push({ group, players, level, plans, seed: `${seed}/${group}/${index}` });
  };
  const free = (n: number): Plan[] => Array.from({ length: n }, () => ({}));

  for (const n of COUNTS) {
    for (let i = 0; i < (sizes.base[n] ?? 0); i++) add(`base:${n}`, n, i, free(n));
    for (const focus of FOCUSES) {
      for (let i = 0; i < (sizes.focus[n] ?? 0); i++) {
        const plans = free(n);
        plans[i % n] = { focus };
        add(`focus:${focus}:${n}`, n, i, plans);
      }
    }
  }

  for (const duel of DUELS) {
    duel.variants.forEach((a, ai) => {
      for (const b of duel.variants.slice(ai + 1)) {
        for (let i = 0; i < sizes.duel * (duel.share ?? 1); i++) {
          // Místa se střídají, aby pořadí tahu nezkreslilo výsledek.
          const pair = [{ force: a.force }, { force: b.force }];
          add(`duel:${duel.id}:${a.id}:${b.id}`, 2, i, i % 2 ? pair.reverse() : pair);
        }
      }
    });
  }
  return jobs;
}
