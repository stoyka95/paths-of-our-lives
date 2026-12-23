import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import { checkGoals } from '../src/goals.ts';
import { type GoalId, goalProgress, type Player } from '../src/index.ts';
import { scoreGame } from '../src/scoring.ts';
import { newGame, playOut, sandbox, seat } from './helpers.ts';

describe('18 společné cíle', () => {
  test('vylosuje se jeden z každého pilíře, stejný seed dá stejné', () => {
    const drawn = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { goals } = newGame(3, `cíle${i}`).state;
      expect(goals).toEqual(newGame(3, `cíle${i}`).state.goals);
      const pillars = goals.map(({ id }) => content.goals.find((goal) => goal.id === id)?.pillar);
      expect(pillars).toEqual(['WEALTH', 'HAPPINESS', 'KNOWLEDGE']);
      for (const { id } of goals) drawn.add(id);
    }
    expect(drawn.size).toBe(content.goals.length);
  });

  const cases: [GoalId, Partial<Player>, Partial<Player>][] = [
    [
      'homes',
      { houses: [] },
      {
        houses: ['loft', 'villa'].map((houseId) => ({
          houseId,
          paidPrice: 100,
          boughtAtRound: 1,
          renovation: null,
        })),
      },
    ],
    [
      'toplevel',
      { career: { careerId: 'climate', level: 4, practice: 0 } },
      { career: { careerId: 'climate', level: 5, practice: 0 } },
    ],
    ['savings', { cash: 600, loans: [{ takenAtRound: 1 }] }, { cash: 500 }],
    ['fullcar', { children: 1, pets: ['dog'] }, { children: 1, pets: ['dog'], partner: true }],
    ['joy', { love: 20, rest: 17 }, { love: 20, rest: 18 }],
    ['balance', { partner: true }, { partner: true, hobbyId: 'garden' }],
    ['wisdom', { knowledge: 31 }, { knowledge: 32 }],
    ['degrees', { degrees: ['CRAFT'] }, { degrees: ['CRAFT', 'SCI'] }],
    ['careers', { careersHeld: ['climate'] }, { careersHeld: ['climate', 'nurse'] }],
  ];
  test.each(cases)('podmínka %s', (id, before, after) => {
    const player = seat(sandbox());
    const goal = content.goals.find((candidate) => candidate.id === id);
    if (!goal) throw new Error(id);
    expect(goalProgress(goal, { ...player, ...before }).done).toBe(false);
    expect(goalProgress(goal, { ...player, ...after }).done).toBe(true);
  });

  test('první kolo dává 6 všem, další 3, a body se neztrácejí', () => {
    const ctx = sandbox(4);
    ctx.state.goals = [{ id: 'joy', reached: [] }];
    seat(ctx, 0).love = 38;
    seat(ctx, 1).rest = 39;
    checkGoals(ctx);
    seat(ctx, 0).love = 0;
    seat(ctx, 2).love = 40;
    checkGoals(ctx);
    checkGoals(ctx);
    expect(ctx.state.goals[0]?.reached).toEqual([
      { playerId: 'p0', points: 6 },
      { playerId: 'p1', points: 6 },
      { playerId: 'p2', points: 3 },
    ]);
    expect(ctx.events.filter((event) => event.type === 'GOAL_REACHED')).toHaveLength(3);
    const { players } = scoreGame(content, ctx.state);
    expect(Object.values(players).map((result) => result.goalPoints)).toEqual([6, 6, 3, 0]);
  });

  test('v celé partii se body z událostí shodují s výsledkem', () => {
    const { state, events } = playOut(newGame(4, 'celá'), 'celá');
    for (const player of state.players) {
      const sum = events
        .filter((event) => event.type === 'GOAL_REACHED' && event.playerId === player.id)
        .reduce((total, event) => total + (event.type === 'GOAL_REACHED' ? event.points : 0), 0);
      expect(state.result?.players[player.id]?.goalPoints).toBe(sum);
    }
  });
});
