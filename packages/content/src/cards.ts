import type { Card, CardOption, Effect, StyleTag } from '@paths/engine';

const option = (style: StyleTag, effect: Effect): CardOption => ({ style, effect, leisure: false });
/** Volba „volný čas“, na kterou působí Rok pohody. */
const leisure = (style: StyleTag, effect: Effect): CardOption => ({ style, effect, leisure: true });
const choice = (id: string, a: CardOption, b: CardOption): Card => ({
  kind: 'CHOICE',
  id,
  options: [a, b],
});
const project = (id: string, reward: Effect): Card => ({ kind: 'PROJECT', id, cost: 20, reward });

/** RULES.md kap. 14. */
export const cards: readonly Card[] = [
  choice('overtime', option('WORK', { cash: 45 }), option('ADVENTURE', { happiness: 2 })),
  choice(
    'language',
    option('WORK', { cash: -20, knowledge: 3 }),
    option('SAVER', { knowledge: 2 }),
  ),
  choice(
    'festival',
    leisure('ADVENTURE', { cash: -20, happiness: 3 }),
    option('WORK', { cash: 35 }),
  ),
  choice('friendmove', option('SOCIAL', { happiness: 2 }), option('SAVER', { cash: 35 })),
  choice(
    'conference',
    option('WORK', { cash: -25, happiness: 1, knowledge: 3 }),
    option('SAVER', { knowledge: 2 }),
  ),
  choice(
    'marathon',
    option('ADVENTURE', { happiness: 2 }),
    option('SOCIAL', { happiness: 1, knowledge: 1 }),
  ),
  choice(
    'oldcar',
    option('SAVER', { cash: -5, knowledge: 2 }),
    leisure('ADVENTURE', { cash: -25, happiness: 3 }),
  ),
  choice(
    'inheritance',
    option('SAVER', { cash: 40 }),
    option('SOCIAL', { happiness: 1, knowledge: 1 }),
  ),
  choice(
    'backpack',
    leisure('ADVENTURE', { cash: -35, happiness: 4 }),
    option('SAVER', { cash: 35 }),
  ),
  choice(
    'mentoring',
    option('SOCIAL', { happiness: 1, knowledge: 1 }),
    option('WORK', { cash: 40 }),
  ),
  choice(
    'library',
    option('SOCIAL', { cash: -15, happiness: 2, knowledge: 1 }),
    option('WORK', { cash: -15, knowledge: 3 }),
  ),
  choice('investtip', option('WORK', { knowledge: 2 }), option('SAVER', { cash: 35 })),
  choice(
    'neighbour',
    leisure('SOCIAL', { cash: -10, happiness: 3 }),
    option('SAVER', { knowledge: 2 }),
  ),
  choice(
    'hackathon',
    option('WORK', { knowledge: 2 }),
    leisure('ADVENTURE', { cash: -15, happiness: 3 }),
  ),
  choice('charity', option('SOCIAL', { cash: -15, happiness: 3 }), option('WORK', { cash: 35 })),
  choice(
    'freelance',
    option('WORK', { cash: 45 }),
    option('SOCIAL', { cash: 10, happiness: 1, tokens: 1 }),
  ),
  choice(
    'cooking',
    leisure('SOCIAL', { cash: -10, happiness: 2, knowledge: 1 }),
    option('SAVER', { cash: 35 }),
  ),
  choice(
    'concert',
    leisure('ADVENTURE', { cash: -20, happiness: 3 }),
    option('SAVER', { cash: 35 }),
  ),
  choice(
    'burnout',
    leisure('ADVENTURE', { cash: -10, happiness: 2, tokens: 1 }),
    option('WORK', { cash: 45 }),
  ),
  choice(
    'museum',
    option('ADVENTURE', { happiness: 1, knowledge: 1 }),
    option('WORK', { cash: 15, knowledge: 1 }),
  ),
  choice('flea', option('SAVER', { cash: 35 }), option('SOCIAL', { happiness: 2 })),
  choice('thesis', option('WORK', { knowledge: 2 }), option('SOCIAL', { cash: 20, knowledge: 1 })),
  choice(
    'camper',
    leisure('ADVENTURE', { cash: -25, happiness: 3, tokens: 1 }),
    option('SAVER', { cash: 35 }),
  ),
  choice(
    'volunteer',
    option('SOCIAL', { happiness: 2 }),
    option('WORK', { happiness: 1, knowledge: 1 }),
  ),
  project('cafe', { cash: 60, happiness: 1 }),
  project('band', { happiness: 4 }),
  project('roadtrip', { happiness: 3, knowledge: 1 }),
  project('commgarden', { happiness: 2, knowledge: 2 }),
  project('workshop', { cash: 20, knowledge: 3 }),
  ...[1, 2, 3, 4, 5].map((n): Card => ({ kind: 'HOBBY', id: `hobby${n}` })),
];

/** Domácí pravidlo Škádlivé akce. */
export const teaseCards: readonly Card[] = [
  { kind: 'TEASE', id: 'tease_coffee', effect: 'COFFEE' },
  { kind: 'TEASE', id: 'tease_shortcut', effect: 'SHORTCUT' },
  { kind: 'TEASE', id: 'tease_bill', effect: 'BILL' },
];
