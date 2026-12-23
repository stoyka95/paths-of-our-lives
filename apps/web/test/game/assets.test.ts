import { content } from '@paths/content';
import { boardFor, createGame, netWorth, nodeOf, type PlayerView, viewFor } from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { describeAssets, ownedBy, stepsToPayday } from '../../src/game/assets.ts';
import { type Text, translate } from '../../src/i18n/index.ts';

const text: Text = (key, params) => translate('cs', key, params);
const board = boardFor(content);
const { state } = createGame(
  content,
  { teams: false, houseRules: { hardEconomy: false, chaos: false, teasing: true } },
  (['red', 'blue'] as const).map((color) => ({
    name: color,
    color,
    vehicle: 'ev' as const,
    control: 'HUMAN' as const,
  })),
  'assets',
);
const view = viewFor(state, 'TABLE');
const [starter] = view.players;
if (!starter) throw new Error('Hra nemá hráče.');

const owner: PlayerView = {
  ...starter,
  cash: 120,
  partner: true,
  children: 2,
  career: { careerId: content.careers[0]?.id ?? '', level: 2, practice: 0 },
  houses: [
    { houseId: content.houses[0]?.id ?? '', paidPrice: 100, boughtAtRound: 0, renovation: null },
    { houseId: 'family', paidPrice: 200, boughtAtRound: 0, renovation: null },
  ],
  loans: [{ takenAtRound: 0 }],
};

describe('co mám a co vlastním', () => {
  test('panel vypíše každý dům s cenou, rodinu, dluh a jmění', () => {
    const { assets, worth } = describeAssets(text, view, owner);
    expect(assets.filter(({ icon }) => icon === 'house')).toHaveLength(2);
    expect(assets.find(({ id }) => id === 'family')?.title).toContain('2');
    expect(assets.find(({ id }) => id === 'loans')?.value).toMatch(/^-/);
    expect(worth).toBe(`${netWorth(content, view, owner)}K`);
  });

  test('každý řádek má vlastní označení, i když se dům jmenuje jako rodina', () => {
    const ids = describeAssets(text, view, owner).assets.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('štítek počítá spolucestující a domy', () => {
    expect(ownedBy(text, owner)).toMatchObject({ houses: 2, family: 3, level: 2 });
    expect(ownedBy(text, starter)).toMatchObject({ career: null, houses: 0, family: 0 });
  });

  test('nejbližší výplata je opravdu tolik políček daleko a v cíli už žádná není', () => {
    const steps = stepsToPayday(board, starter);
    expect(steps).toBeGreaterThan(0);
    const end = board.order.find((id) => nodeOf(board, id).next.length === 0) ?? '';
    expect(stepsToPayday(board, { ...starter, position: end, nextNode: null })).toBeNull();
  });
});
