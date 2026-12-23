import type { StyleTag, ThrowForce, TrendId } from './types.ts';

// Čísla z RULES.md; v závorce kapitola.
export const START_CASH = 50; // 2
export const START_TOKENS = 3; // 2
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
export const BUSINESS_PRICE = 60; // 8.4
export const BUSINESS_INCOME = 15; // 6
export const PROMOTION_ROLL = 6; // 8.4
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
export const WEDDING_PRICE = 20; // 8.8
export const WEDDING_GIFT = { INTIMATE: 10, PARTY: 4 } as const; // 8.8
export const LATE_TUITION = 100; // 8.8
export const KEEP_WORKING = 80; // 8.8
export const CELEBRATION = { PRICE: 20, POINTS: 3, SAVED: 50 } as const; // 8.8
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
export const UNIVERSITY_FIELDS = ['MED', 'TECH', 'ECON', 'ART', 'SCI'] as const;

/** Volba hodu v přípravě tahu. Normální hod je výchozí a má nejkratší označení. */
export const THROW_OPTIONS = {
  spin: 'NORMAL',
  'spin:SOFT': 'SOFT',
  'spin:HARD': 'HARD',
} as const satisfies Record<string, ThrowForce>;
