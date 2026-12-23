import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import {
  type Action,
  apply,
  type Decision,
  type GameState,
  type Player,
  viewFor,
} from '../src/index.ts';
import { act, newGame, pick, playOut } from './helpers.ts';

const first = (state: GameState) => state.pending[0] as Decision;

describe('2 příprava hry', () => {
  function setup(path: string, field?: string) {
    let { state } = newGame(2);
    const mine = () => state.pending.find((decision) => decision.playerId === 'p0') as Decision;
    state = act(state, pick(mine(), mine().defaultOptionId)).state;
    state = act(state, pick(mine(), path)).state;
    if (field) state = act(state, pick(mine(), field)).state;
    while (state.pending[0]?.playerId === 'p1' && !state.setupCareers) {
      state = act(state, { type: 'TIMEOUT', decisionId: first(state).id }).state;
    }
    return state;
  }

  test('práce, kurz, univerzita a vlastní firma', () => {
    const job = setup('JOB').players[0] as Player;
    expect([job.cash, job.tokens, job.love, job.rest, job.nextNode]).toEqual([
      50,
      4,
      3,
      3,
      'JOB:01',
    ]);
    const course = setup('COURSE', 'GASTRO').players[0] as Player;
    expect([course.cash, course.studying, course.nextNode]).toEqual([10, 'GASTRO', 'COURSE:01']);
    const uni = setup('UNI', 'MED').players[0] as Player;
    expect([uni.cash, uni.loans.length, uni.nextNode]).toEqual([30, 8, 'UNI:01']);
    const firm = setup('FIRM', 'eshop').players[0] as Player;
    expect([firm.career?.careerId, firm.career?.level, firm.nextNode]).toEqual([
      'eshop',
      1,
      'JOB:01',
    ]);
    expect([firm.cash, firm.loans.length, firm.tokens, firm.knowledge]).toEqual([40, 1, 4, 5]);
  });

  test('sny: 8 hráčů, stejný nejvýš dvakrát, jinak bez opakování', () => {
    for (let i = 0; i < 50; i++) {
      const offered = newGame(8, `sny${i}`).state.players.flatMap((p) => p.dream.offered);
      const counts = new Map<string, number>();
      for (const id of offered) counts.set(id, (counts.get(id) ?? 0) + 1);
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
      const seven = newGame(7, `sny${i}`).state.players.flatMap((p) => p.dream.offered);
      expect(new Set(seven).size).toBe(14);
    }
  });
});

describe('4 automat', () => {
  test.each([2, 4, 5, 8])('partie %i hráčů se dohraje jen přes TIMEOUT', (n) => {
    let { state } = newGame(n, `timeout${n}`);
    while (state.phase !== 'FINISHED') {
      state = act(state, { type: 'TIMEOUT', decisionId: first(state).id }).state;
      expect(state.round).toBeLessThan(60);
    }
    expect(state.result).not.toBeNull();
  });

  test('neplatná akce vrátí chybu a stav nezmění', () => {
    const { state } = newGame(2);
    const before = JSON.stringify(state);
    const decision = first(state);
    const attempts: [Action, string][] = [
      [{ type: 'TIMEOUT', decisionId: 'nic' }, 'STALE_DECISION'],
      [{ ...pick(decision, 'nic') }, 'ILLEGAL_OPTION'],
      [
        {
          type: 'DECIDE',
          playerId: 'p1',
          decisionId: decision.id,
          optionId: decision.defaultOptionId,
        },
        'NOT_YOUR_DECISION',
      ],
      [{ type: 'SET_CONTROL', playerId: 'p9', control: 'BOT' }, 'UNKNOWN_PLAYER'],
    ];
    for (const [action, error] of attempts) {
      expect(apply(content, state, action)).toEqual({ ok: false, error });
    }
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('5 žetony', () => {
  function rolled(value: number): GameState {
    for (let i = 0; i < 300; i++) {
      let { state } = newGame(2, `hod${i}`);
      while (first(state).kind !== 'ADJUST') {
        state = act(state, { type: 'TIMEOUT', decisionId: first(state).id }).state;
      }
      if (first(state).data.rolled === value) return state;
    }
    throw new Error('Hod nenalezen.');
  }

  test('5 pohyb: součet dvou kostek, který hráč uvidí po jedné', () => {
    let { state } = newGame(4, 'kostky');
    let count = 0;
    for (let i = 0; i < 300 && state.pending.length > 0; i++) {
      const result = act(state, { type: 'TIMEOUT', decisionId: first(state).id });
      state = result.state;
      for (const event of result.events) {
        if (event.type !== 'SPUN') continue;
        if (event.purpose !== 'MOVE' && event.purpose !== 'DUEL') {
          expect(event.dice).toBeUndefined();
          continue;
        }
        const [a, b] = event.dice ?? [0, 0];
        for (const die of [a, b]) {
          expect(die).toBeGreaterThanOrEqual(1);
          expect(die).toBeLessThanOrEqual(6);
        }
        expect(event.value).toBe(a + b);
        count++;
      }
    }
    expect(count).toBeGreaterThan(20);
  });

  test('z 2 jde dolů na 1, z 12 jde na 13, jeden žeton za tah', () => {
    const low = rolled(2);
    expect(first(low).options.map((option) => option.id)).toEqual([
      'keep',
      'minus',
      'plus',
      'reroll',
    ]);
    expect(act(low, pick(first(low), 'minus')).events).toContainEqual({
      type: 'SPIN_ADJUSTED',
      playerId: 'p0',
      value: 1,
    });
    const state = rolled(12);
    const { events, state: next } = act(state, pick(first(state), 'plus'));
    expect(events).toContainEqual({ type: 'SPIN_ADJUSTED', playerId: 'p0', value: 13 });
    const moved = events.find((event) => event.type === 'MOVED');
    expect(moved?.type === 'MOVED' && moved.path.length).toBeGreaterThan(1);
    expect(next.pending.some((d) => d.kind === 'ADJUST' && d.playerId === 'p0')).toBe(false);
  });

  test('po novém hodu už výsledek upravit nejde', () => {
    const state = rolled(4);
    const tokens = state.players[0]?.tokens ?? 0;
    const { events } = act(state, pick(first(state), 'reroll'));
    const own = events.filter((event) => 'playerId' in event && event.playerId === 'p0');
    expect(own.some((event) => event.type === 'MOVED')).toBe(true);
    expect(own).toContainEqual({
      type: 'CHANGED',
      playerId: 'p0',
      effect: { tokens: -1 },
      reason: 'token',
    });
    expect(tokens).toBeGreaterThan(0);
  });
});

test('7 (architektura) cizí pohled neobsahuje sen, náhodu ani balíček', () => {
  for (const n of [3, 6]) {
    playOut(newGame(n, 'tajnosti'), 'tajnosti', (state) => {
      if (state.phase === 'FINISHED') return;
      for (const viewer of ['TABLE', 'p1'] as const) {
        const view = viewFor(state, viewer);
        expect(view).not.toHaveProperty('rng');
        expect(view).not.toHaveProperty('actionDeck');
        expect(view).not.toHaveProperty('nextTrendRound');
        for (const player of view.players) {
          if (player.id !== viewer) expect(player.dream).toBeNull();
        }
        for (const decision of view.pending) {
          if (decision.kind === 'DREAM' && decision.playerId !== viewer) {
            expect(Object.keys(decision).sort()).toEqual(['hidden', 'id', 'kind', 'playerId']);
          }
        }
      }
    });
  }
});
