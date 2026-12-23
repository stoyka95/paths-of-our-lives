import { content } from '@paths/content';
import { describe, expect, test } from 'vitest';
import { setCareer } from '../src/careers.ts';
import { addStyle, type Context } from '../src/context.ts';
import type { Player, StyleTag } from '../src/index.ts';
import { advance } from '../src/machine.ts';
import { enterTile } from '../src/tiles.ts';
import { answer, optionIds, rigSpin, sandbox, seat } from './helpers.ts';

function land(ctx: Context, player: Player, node: string): void {
  player.position = node;
  ctx.state.arrivedIds = [player.id];
  enterTile(ctx, player);
}

const card = (id: string, option: 'a' | 'b') => (ctx: Context, player: Player) => {
  ctx.state.actionDeck.draw.unshift(id);
  land(ctx, player, 'JOB:02');
  answer(ctx, player, option);
};

const SOURCES: [string, StyleTag, (ctx: Context, player: Player) => void][] = [
  ['karta SAVER', 'SAVER', card('flea', 'a')],
  ['karta WORK', 'WORK', card('investtip', 'a')],
  ['karta ADVENTURE', 'ADVENTURE', card('marathon', 'a')],
  ['karta SOCIAL', 'SOCIAL', card('flea', 'b')],
  [
    'žádost o povýšení',
    'WORK',
    (ctx, player) => {
      setCareer(ctx, player, 'sales', 1);
      land(ctx, player, 'JOB:05');
      rigSpin(ctx, player, 2);
      answer(ctx, player, 'promote');
    },
  ],
  [
    'změna profese',
    'ADVENTURE',
    (ctx, player) => {
      setCareer(ctx, player, 'sales', 2);
      land(ctx, player, 'JOB:05');
      answer(ctx, player, 'change');
      const offer = ctx.state.pending[0]?.data.offers?.[0] as string;
      answer(ctx, player, offer);
    },
  ],
  [
    'pozdní studium',
    'ADVENTURE',
    (ctx, player) => {
      land(ctx, player, 'MID:09');
      answer(ctx, player, 'study');
    },
  ],
  [
    'dítě',
    'SOCIAL',
    (ctx, player) => {
      land(ctx, player, 'CITY1:11');
      answer(ctx, player, 'child');
    },
  ],
  [
    'mazlíček',
    'SOCIAL',
    (ctx, player) => {
      land(ctx, player, 'CITY2:06');
      answer(ctx, player, optionIds(ctx, player)[0] ?? '');
    },
  ],
  [
    'dokončený vlastní projekt',
    'SOCIAL',
    (ctx, player) => {
      const guest = seat(ctx, 1);
      ctx.state.actionDeck.draw.unshift('band');
      land(ctx, player, 'JOB:02');
      answer(ctx, player, guest.id);
      advance(ctx);
      answer(ctx, guest, 'yes');
      for (const each of ctx.state.players) each.lastMeetingRound = ctx.state.round;
      ctx.state.batchQueue = [[]];
      advance(ctx);
    },
  ],
];

describe('11 perky: získání', () => {
  test.each(SOURCES)('%s dá bod stylu %s a třetí bod perk', (_name, style, act) => {
    const ctx = sandbox();
    const player = seat(ctx);
    player.stylePoints[style] = 2;
    act(ctx, player);
    expect(player.stylePoints[style]).toBe(3);
    expect(player.perk).toBe(style);
    expect(ctx.events).toContainEqual({ type: 'PERK_UNLOCKED', playerId: player.id, perk: style });
  });

  test('každý hráč má za hru jen jeden perk, stejný ale mohou mít dva hráči', () => {
    const ctx = sandbox();
    const [first, second] = [seat(ctx, 0), seat(ctx, 1)];
    for (let i = 0; i < 3; i++) addStyle(ctx, first, 'ADVENTURE');
    for (let i = 0; i < 3; i++) addStyle(ctx, first, 'SOCIAL');
    for (let i = 0; i < 3; i++) addStyle(ctx, second, 'ADVENTURE');
    expect([first.perk, second.perk]).toEqual(['ADVENTURE', 'ADVENTURE']);
    expect(ctx.events.filter((event) => event.type === 'PERK_UNLOCKED')).toHaveLength(2);
  });
});

describe('11 perky: účinek', () => {
  test('Minimalista platí na výdajích 75 %', () => {
    const amount = (perk: StyleTag | null): number => {
      const ctx = sandbox();
      const player = seat(ctx);
      player.cash = 500;
      player.perk = perk;
      land(ctx, player, 'JOB:03');
      const drawn = ctx.events.find((event) => event.type === 'EXPENSE_DRAWN');
      if (drawn?.type !== 'EXPENSE_DRAWN') throw new Error('Karta chybí.');
      expect(content.expenses.map((item) => item.id)).toContain(drawn.expenseId);
      return drawn.amount;
    };
    expect(amount('SAVER')).toBe(Math.floor((amount(null) * 75 + 50) / 100));
  });

  test('Dobrodruh dostane +1 H na křižovatce při zastavení i průjezdu', () => {
    for (const [from, value] of [
      ['CITY1:19', 5], // zastaví na svatbě
      ['CITY2:11', 3], // vyjede ze zastávky na okruh, křižovatka na trase není
      ['URBAN:18', 4], // projede spojením cest MID:01
    ] as const) {
      const ctx = sandbox();
      const player = seat(ctx);
      player.perk = 'ADVENTURE';
      player.position = from;
      player.tokens = 0;
      for (const each of ctx.state.players) each.lastMeetingRound = ctx.state.round;
      ctx.state.phase = 'PREP';
      ctx.state.batch = [player.id];
      ctx.state.spins = {
        [player.id]: { rolled: value, adjusted: value, force: 'NORMAL', sums: [] },
      };
      advance(ctx);
      const bonus = ctx.events.filter(
        (event) =>
          event.type === 'CHANGED' && event.playerId === player.id && event.reason === 'adventure',
      );
      expect(bonus, from).toHaveLength(from === 'CITY2:11' ? 0 : 1);
    }
  });
});
