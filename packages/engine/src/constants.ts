import type { FirmRisk, FirmYear, StyleTag, ThrowForce, TrendId } from './types.ts';

// Čísla z RULES.md; v závorce kapitola.
export const START_CASH = 50; // 2
export const START_TOKENS = 3; // 2
/** Co si odnese ten, kdo jde rovnou pracovat, a ten, kdo rovnou podniká. */
export const START_BONUS = {
  JOB: { tokens: 1, love: 3, rest: 3 },
  FIRM: { tokens: 1, knowledge: 5 },
} as const; // 2
export const MAX_TOKENS = 6; // 5
export const TOKEN_PRICE = 30; // 4.1
export const NUMBER = { PRICE: 60, PER_ROUND: 5 } as const; // 4.1
export const MAX_LEVEL = 6; // 6
export const STIPEND = 20; // 6
export const CHILD_UPKEEP = 5; // 6
export const PROMOTION_BONUS = { FULL: 50, FLEX: 10, TOP: 20, STUDENT: 20 } as const; // 6
export const LOAN_SIZE = 50; // 7
export const LOAN_REPAYMENT = 60; // 7
export const LOAN_LIMIT_FOR_HOUSE = 6; // 7
export const PROJECT_DECLINED = 10; // 8.2
export const KEEP_HOBBY = 20; // 8.2
export const COURSE_PRICE = 20; // 8.4
/** S touhle hotovostí si hráč vždy vybere aspoň jednu firmu. */
export const FIRM_CASH = 80; // 8.4
export const FIRM_OFFERS = 3; // 8.4
/** Základní šance v % podle úrovně, ze které se hráč hlásí výš. */
export const PROMOTION_CHANCE = [60, 40, 10, -30, -50] as const; // 6
export const PRACTICE_COUNTED = 4; // 6
export const KNOWLEDGE_STEP = 12; // 6
export const KNOWLEDGE_COUNTED = 3; // 6
export const TIPS = 15; // 9
export const SIDE_JOBS = 20; // 9
export const MAX_PASSENGERS = 6; // 8.5
export const CHILD_LOVE = 4; // 8.5
export const SHELTER_OFFER = 2; // 8.5
export const BABYSITTING = { cash: 15 } as const; // 8.5
export const VOLUNTEERING = { tokens: 1 } as const; // 8.5
export const BABY_GIFT = { INTIMATE: 5, PARTY: 2 } as const; // 8.5
export const LOTTERY_BET = 10; // 8.6
export const LOTTERY_GROWTH = 10; // 8.6
export const LOTTERY_BASE = { INTIMATE: 40, PARTY: 80 } as const; // 8.6
export const DUEL = { STAKE: 40, PRIZE: 60, WATCHING_REST: 1 } as const; // 8.10
export const WEDDING_PRICE = 40; // 8.8
export const WEDDING_GIFT = { INTIMATE: 10, PARTY: 4 } as const; // 8.8
export const LATE_TUITION = 180; // 8.8
export const KEEP_WORKING = 80; // 8.8
/** Znalosti pro toho, kdo na zastávce Vzdělávání nestuduje. */
export const LEARNING_KNOWLEDGE = 2; // 8.8
export const CELEBRATION = { PRICE: 20, POINTS: 3, SAVED: 70 } as const; // 8.8
export const GOAL_POINTS = { FIRST: 6, LATER: 3 } as const; // 18
export const TEASE_DAMAGE = 10; // 14
export const STYLE_POINTS_FOR_PERK = 3; // 11
export const TREND_LENGTH = 3; // 11
export const FINAL_STRETCH_ROUNDS = 3; // 13
export const ARRIVAL_REWARD = [60, 40, 20] as const; // 13
export const RESORT_CASH = 60; // 13
export const WEDDING_LOVE = 5; // 8.8
export const VILLA_REST = 3; // 13
export const MENTEE_GIFT = 5; // 13
export const CASH_PER_POINT = 25; // 15

export const TRENDS: readonly TrendId[] = [
  'HOUSING_BOOM',
  'TECH_LEAP',
  'WELLNESS_YEAR',
  'TAX_HOLIDAY',
  'INFLATION',
];
export const STYLES: readonly StyleTag[] = ['SAVER', 'WORK', 'ADVENTURE', 'SOCIAL'];
export const COURSE_FIELDS = ['CRAFT', 'GASTRO', 'RESCUE'] as const;
export const UNIVERSITY_FIELDS = [
  'MED',
  'TECH',
  'ENG',
  'ECON',
  'LAW',
  'ART',
  'SCI',
  'EDU',
] as const;

/** Od kterého čísla na kole je rok krizový, slabý, běžný a skvělý; procenta tržeb. RULES.md kap. 10. */
export const FIRM_YEARS: Readonly<
  Record<FirmRisk, readonly { from: number; year: FirmYear; percent: number }[]>
> = {
  STEADY: [
    { from: 9, year: 'GREAT', percent: 140 },
    { from: 3, year: 'NORMAL', percent: 100 },
    { from: 1, year: 'WEAK', percent: 60 },
  ],
  NORMAL: [
    { from: 9, year: 'GREAT', percent: 180 },
    { from: 4, year: 'NORMAL', percent: 100 },
    { from: 2, year: 'WEAK', percent: 50 },
    { from: 1, year: 'CRISIS', percent: 0 },
  ],
  WILD: [
    { from: 10, year: 'GREAT', percent: 300 },
    { from: 8, year: 'GREAT', percent: 180 },
    { from: 5, year: 'NORMAL', percent: 100 },
    { from: 2, year: 'WEAK', percent: 40 },
    { from: 1, year: 'CRISIS', percent: 0 },
  ],
};

/** Volba hodu v přípravě tahu. Normální hod je výchozí a má nejkratší označení. */
export const THROW_OPTIONS = {
  spin: 'NORMAL',
  'spin:SOFT': 'SOFT',
  'spin:HARD': 'HARD',
} as const satisfies Record<string, ThrowForce>;
