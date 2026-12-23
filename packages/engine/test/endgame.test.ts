import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import type { Context } from '../src/context.ts';
import { dreamProgress } from '../src/dreams.ts';
import type { DreamId, Phase, Player } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { arrive } from '../src/retirement.ts';
import { scoreGame } from '../src/scoring.ts';
import { answer, pendingOf, sandbox, seat } from './helpers.ts';

function retired(player: Player, round = 1, rank: number | null = 1): void {
  player.retirement = { round, rank, style: 'RESORT', menteeId: null, menteeRewarded: false };
  player.position = 'ISLAND:32';
}

describe('13 důchod', () => {
  test('odměna klesá podle pořadí, sídlo počítá cestující', () => {
    const ctx = sandbox(4);
    const rewards = ctx.state.players.map((player) => {
      arrive(ctx, player);
      answer(ctx, player, 'RESORT');
      return player.cash - 50;
    });
    expect(rewards).toEqual([120, 100, 80, 60]);

    const villa = sandbox();
    const player = seat(villa);
    Object.assign(player, { partner: true, children: 2, pets: ['dog'] });
    arrive(villa, player);
    answer(villa, player, 'VILLA');
    expect([player.cash, player.love, player.rest]).toEqual([50, 4, 3]);
  });

  test('v párty režimu sdílejí pořadí hráči ze stejného kola', () => {
    const ctx = sandbox(5);
    arrive(ctx, seat(ctx, 0));
    arrive(ctx, seat(ctx, 1));
    ctx.state.round = 2;
    arrive(ctx, seat(ctx, 2));
    expect(ctx.state.players.slice(0, 3).map((p) => p.retirement?.rank)).toEqual([1, 1, 3]);
  });

  test('komorní hra končí, až dojede poslední', () => {
    const ctx = sandbox(2);
    for (const player of ctx.state.players) retired(player);
    ctx.state.batchQueue = [];
    advance(ctx);
    expect(ctx.state.phase).toBe('FINISHED');
  });

  test('Závěrečná rovinka trvá přesně 3 kola a zbylí odejdou bez pořadí', () => {
    const ctx = sandbox(5);
    ctx.state.phase = 'INTERACT';
    ctx.state.batchQueue = [];
    for (let i = 0; i < 3; i++) retired(seat(ctx, i));
    // Pomalí hráči: vrací se na začátek, aby nestihli dojet.
    const slow = [seat(ctx, 3), seat(ctx, 4)];
    advance(ctx);
    expect(ctx.state.finalStretch).toEqual({ roundsLeft: 3 });
    const first = ctx.state.round;
    const phase = (): Phase => ctx.state.phase;
    while (phase() !== 'FORCED_RETIREMENT') {
      for (const player of slow) player.position = 'CITY1:01';
      const next = ctx.state.pending[0];
      if (!next) throw new Error('Hra se zasekla.');
      const player = ctx.state.players.find((p) => p.id === next.playerId) as Player;
      answer(ctx, player, next.defaultOptionId);
      advance(ctx);
    }
    expect(ctx.state.round - first).toBe(2);
    expect(slow.map((player) => player.retirement?.rank)).toEqual([null, null]);
    for (const player of slow) answer(ctx, player, 'RESORT');
    advance(ctx);
    expect(ctx.state.phase).toBe('FINISHED');
  });

  test('pohyb v rovince je dvojnásobný', () => {
    const ctx = sandbox(5);
    ctx.state.finalStretch = { roundsLeft: 3 };
    ctx.state.batchQueue = [[seat(ctx).id]];
    ctx.state.phase = 'INTERACT';
    const player = seat(ctx);
    player.position = 'COUNTRY:01';
    player.tokens = 0;
    for (const other of ctx.state.players) other.lastMeetingRound = ctx.state.round;
    advance(ctx);
    answer(ctx, player, 'spin');
    const rolled = ctx.state.spins[player.id]?.rolled ?? 0;
    advance(ctx);
    const moved = ctx.events.find((event) => event.type === 'MOVED');
    expect(moved?.type === 'MOVED' && moved.path.length - 1).toBe(rolled * 2);
  });
});

describe('15 vyúčtování', () => {
  function choose(ctx: Context, dreams: DreamId[]): void {
    ctx.state.players.forEach((player, i) => {
      player.dream.chosen = dreams[i] ?? 'zoo';
    });
  }

  test('příklad z pravidel: W 33, L 26, O 18, K 30', () => {
    const ctx = sandbox();
    const player = seat(ctx);
    ctx.state.round = 12;
    Object.assign(player, {
      cash: 640,
      love: 26,
      rest: 18,
      knowledge: 30,
      partner: true,
      children: 2,
      loans: [{ takenAtRound: 3 }],
      houses: [{ houseId: 'loft', paidPrice: 160, boughtAtRound: 2, renovation: 'SOLAR' }],
    });
    choose(ctx, ['zoo', 'zoo']);
    const result = scoreGame(content, ctx.state).players[player.id];
    expect(result).toMatchObject({
      netWorth: 836,
      wealthPoints: 33,
      love: 26,
      rest: 18,
      knowledge: 30,
    });
    expect(result?.total).toBe(107 + 2 * 6 + 2 * 4);
  });

  test('ceny při shodě dostanou všichni, záporné jmění dává záporné body', () => {
    const ctx = sandbox();
    choose(ctx, ['zoo', 'zoo']);
    seat(ctx, 0).loans = [{ takenAtRound: 1 }, { takenAtRound: 1 }];
    seat(ctx, 0).cash = 0;
    const { players, winners } = scoreGame(content, ctx.state);
    expect(players.p0?.wealthPoints).toBe(-5);
    expect(players.p0?.prizes.map(({ prize }) => prize)).toEqual(['LOVE', 'REST', 'EDUCATION']);
    expect(players.p1?.prizes).toHaveLength(4);
    expect(winners).toEqual(['p1']);
  });

  test('ceny v párty režimu bez mezer: po dvou prvních je druhá', () => {
    const ctx = sandbox(5);
    choose(ctx, ['zoo', 'zoo', 'zoo', 'zoo', 'zoo']);
    [9, 9, 7, 5, 3].forEach((value, i) => {
      seat(ctx, i).knowledge = value;
    });
    const { players } = scoreGame(content, ctx.state);
    const won = ctx.state.players.map(
      (p) => players[p.id]?.prizes.find(({ prize }) => prize === 'EDUCATION')?.cash ?? 0,
    );
    expect(won).toEqual([150, 150, 100, 50, 0]);
  });

  test('úplná shoda znamená sdílené vítězství, týmy sčítají protější místa', () => {
    const ctx = sandbox(4, { teams: true });
    choose(ctx, ['zoo', 'zoo', 'zoo', 'zoo']);
    seat(ctx, 3).knowledge = 50;
    expect(scoreGame(content, ctx.state).winners).toEqual(['p1', 'p3']);
    const { ranking } = scoreGame(content, ctx.state);
    expect(ranking).toEqual(['p1', 'p3', 'p0', 'p2']);
    const even = sandbox(2);
    choose(even, ['zoo', 'zoo']);
    expect(scoreGame(content, even.state).winners).toEqual(['p0', 'p1']);
  });
});

describe('12 sny', () => {
  const house = (houseId: string, renovation: 'GARDEN' | null = null) => ({
    houseId,
    paidPrice: 100,
    boughtAtRound: 1,
    renovation,
  });
  type Case = [DreamId, Partial<Player>, Partial<Player>];
  const cases: Case[] = [
    [
      'magnate',
      { houses: ['studio', 'loft', 'villa'].map((id) => house(id, 'GARDEN')) },
      { houses: [house('studio', 'GARDEN'), house('loft', 'GARDEN'), house('villa')] },
    ],
    ['threejobs', { careersHeld: ['a', 'b', 'c'] }, { careersHeld: ['a', 'b'] }],
    ['bigfamily', { children: 3, degrees: ['CRAFT'] }, { children: 3, degrees: ['MED'] }],
    ['twodegrees', { degrees: ['CRAFT', 'MED'] }, { degrees: ['MED'] }],
    ['debtfree', { love: 4, rest: 5 }, { love: 4, rest: 5, everLoan: true }],
    [
      'top',
      { career: { careerId: 'sales', level: 6, practice: 0 } },
      { career: { careerId: 'sales', level: 5, practice: 0 } },
    ],
    ['flexlife', { flexPaydays: 16 }, { flexPaydays: 15 }],
    ['zoo', { pets: ['dog', 'cat', 'dog'] }, { pets: ['dog', 'cat'] }],
    ['networker', { projectsDone: 2 }, { projectsDone: 1 }],
    ['million', { cash: 1000 }, { cash: 1200, loans: [{ takenAtRound: 1 }] }],
    ['polymath', { knowledge: 40 }, { knowledge: 39 }],
    [
      'fullhouse',
      { partner: true, children: 2, pets: ['dog'] },
      { partner: false, children: 4, pets: ['dog', 'cat'] },
    ],
    [
      'early',
      {
        retirement: {
          round: 9,
          rank: 1,
          style: 'VILLA',
          menteeId: null,
          menteeRewarded: false,
        },
      },
      {
        retirement: {
          round: 9,
          rank: null,
          style: 'VILLA',
          menteeId: null,
          menteeRewarded: false,
        },
      },
    ],
    [
      'collector',
      { houses: [house('studio'), house('villa'), house('farm')] },
      { houses: [house('studio'), house('loft'), house('coop')] },
    ],
  ];

  test('doktorát se do dvojího diplomu počítá', () => {
    const ctx = sandbox();
    Object.assign(seat(ctx), { degrees: ['MED'], doctorates: ['MED'] });
    expect(dreamProgress(content, ctx.state, seat(ctx), 'twodegrees').done).toBe(true);
  });

  test('každý sen má případ splnění i nesplnění', () => {
    expect(cases.map(([id]) => id).sort()).toEqual(content.dreams.map((d) => d.id).sort());
  });

  test.each(cases)('%s', (id, yes, no) => {
    for (const [patch, expected] of [
      [yes, true],
      [no, false],
    ] as const) {
      const ctx = sandbox();
      Object.assign(seat(ctx), patch);
      seat(ctx, 1).love = 5;
      expect(dreamProgress(content, ctx.state, seat(ctx), id).done).toBe(expected);
    }
  });

  test('Bez dluhů: v párty režimu stačí druhé nejvyšší Štěstí', () => {
    const ctx = sandbox(5);
    seat(ctx, 1).love = 8;
    seat(ctx, 0).rest = 5;
    expect(dreamProgress(content, ctx.state, seat(ctx), 'debtfree').done).toBe(true);
    seat(ctx, 2).rest = 6;
    expect(dreamProgress(content, ctx.state, seat(ctx), 'debtfree').done).toBe(false);
  });
});

test('13 důchodové kolo: svěřenec dostane 5K z banky', () => {
  const ctx = sandbox(2);
  retired(seat(ctx, 0));
  seat(ctx, 1).position = 'MID:02';
  ctx.state.batchQueue = [[seat(ctx, 0).id]];
  ctx.state.phase = 'INTERACT';
  advance(ctx);
  expect(pendingOf(ctx, seat(ctx, 0)).kind).toBe('MENTEE');
  answer(ctx, seat(ctx, 0), seat(ctx, 1).id);
  ctx.state.batchQueue = [[]];
  advance(ctx);
  expect(seat(ctx, 1).cash).toBe(55);
});
