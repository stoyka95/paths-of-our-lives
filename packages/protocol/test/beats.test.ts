import { content } from '@paths/content';
import {
  apply,
  chooseForBot,
  createGame,
  type GameEvent,
  type PlayerColor,
  viewFor,
} from '@paths/engine';
import { describe, expect, test } from 'vitest';
import { type Beat, type Change, secondsOf, toBeats } from '../src/index.ts';

const ONE_BY_ONE = { isSimultaneous: false };
const TOGETHER = { isSimultaneous: true };
const kinds = (beats: readonly Beat[]) => beats.map((beat) => beat.kind);

const COLORS: readonly PlayerColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'purple',
  'orange',
  'teal',
  'pink',
];

function* play(players: number, seed: string) {
  const seats = COLORS.slice(0, players).map((color, i) => ({
    name: `Hráč ${i + 1}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  const houseRules = { hardEconomy: false, chaos: true, teasing: true };
  let { state, events } = createGame(content, { teams: false, houseRules }, seats, seed);
  yield { state, events };
  for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
    const view = viewFor(state, decision.playerId);
    const optionId = chooseForBot(content, view, decision, 'NORMAL', seed);
    const { playerId, id: decisionId } = decision;
    const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
    if (!result.ok) throw new Error(result.error);
    ({ state, events } = result.value);
    yield { state, events };
  }
}

function changesOf(beat: Beat): readonly Change[] {
  if (beat.kind === 'drive') return beat.passing;
  if (beat.kind === 'quiet') return beat.changes;
  return beat.kind === 'news' ? beat.items.flatMap((item) => item.changes) : [];
}

describe('8 (design) převod událostí na scény', () => {
  test('výplata cestou patří k jízdě, povýšení na políčku ke zprávě', () => {
    const events: GameEvent[] = [
      { type: 'MOVED', playerId: 'p0', path: ['JOB:01', 'JOB:02', 'JOB:03'] },
      {
        type: 'CHANGED',
        playerId: 'p0',
        effect: { cash: 40 },
        reason: 'payday',
        atNode: 'JOB:03',
      },
      { type: 'PROMOTED', playerId: 'p0', level: 3 },
      { type: 'CHANGED', playerId: 'p0', effect: { cash: 50, knowledge: 2 }, reason: 'promotion' },
    ];
    const beats = toBeats(events, ONE_BY_ONE);
    expect(kinds(beats)).toEqual(['drive', 'news']);
    expect(beats[0]).toMatchObject({ passing: [{ node: 'JOB:03', effect: { cash: 40 } }] });
    expect(beats[1]).toMatchObject({ items: [{ changes: [{ reason: 'promotion' }] }] });
  });

  test('o krizi ve firmě se mluví, až auto dojede, a výplaty zůstanou u jízdy', () => {
    const pay = (atNode: string, cash: number): GameEvent => ({
      type: 'CHANGED',
      playerId: 'p0',
      effect: { cash },
      reason: 'payday',
      atNode,
    });
    const beats = toBeats(
      [
        { type: 'MOVED', playerId: 'p0', path: ['JOB:01', 'JOB:02', 'JOB:03'] },
        { type: 'FIRM_YEAR', playerId: 'p0', year: 'CRISIS', level: 1 },
        pay('JOB:02', -5),
        { type: 'LOAN_TAKEN', playerId: 'p0', count: 1 },
        pay('JOB:03', 60),
        { type: 'CARD_DRAWN', playerId: 'p0', cardId: 'festival' },
      ],
      ONE_BY_ONE,
    );
    expect(kinds(beats)).toEqual(['drive', 'news', 'news']);
    expect(beats[0]).toMatchObject({ passing: [{ loans: 1 }, { effect: { cash: 60 } }] });
    expect(beats[1]).toMatchObject({ items: [{ event: { type: 'FIRM_YEAR' }, changes: [] }] });
  });

  test('dvojčata jsou jedna zpráva a dary se sečtou do jedné události', () => {
    const child: GameEvent = { type: 'PASSENGER_ADDED', playerId: 'p0', passenger: 'CHILD' };
    const gift = (playerId: string, cash: number): GameEvent => ({
      type: 'CHANGED',
      playerId,
      effect: { cash },
      reason: 'gift',
    });
    const beats = toBeats(
      [
        child,
        child,
        { type: 'CHANGED', playerId: 'p0', effect: { love: 6 }, reason: 'family' },
        gift('p1', -5),
        gift('p2', -5),
        gift('p0', 10),
      ],
      ONE_BY_ONE,
    );
    expect(beats).toMatchObject([
      { kind: 'news', items: [{ count: 2 }] },
      { kind: 'news', items: [{ changes: [{}, {}, {}] }] },
    ]);
  });

  test('v párty režimu jedou auta společně a zprávy kola jsou v jednom přehledu', () => {
    const beats = toBeats(
      [
        { type: 'MOVED', playerId: 'p0', path: ['JOB:01', 'JOB:02'] },
        { type: 'MOVED', playerId: 'p1', path: ['JOB:01', 'JOB:03'] },
        { type: 'PROMOTED', playerId: 'p0', level: 2 },
        { type: 'CARD_DRAWN', playerId: 'p1', cardId: 'festival' },
      ],
      TOGETHER,
    );
    expect(kinds(beats)).toEqual(['drive', 'news']);
    expect(beats).toMatchObject([{ moves: [{}, {}] }, { items: [{}, {}] }]);
  });

  test('sázka v loterii se jen odečte, ceduli dostane až losování s výhrou', () => {
    const bet = (playerId: string): GameEvent => ({
      type: 'CHANGED',
      playerId,
      effect: { cash: -10 },
      reason: 'lottery',
    });
    expect(kinds(toBeats([bet('a')], ONE_BY_ONE))).toEqual(['quiet']);
    const events: GameEvent[] = [
      bet('b'),
      { type: 'LOTTERY_DRAWN', numbers: [7], picks: { a: [7], b: [2] }, winners: [] },
      { type: 'CHANGED', playerId: 'a', effect: { cash: 60 }, reason: 'lottery' },
    ];
    const beats = toBeats(events, ONE_BY_ONE);
    expect(kinds(beats)).toEqual(['quiet', 'news']);
    expect(beats.flatMap(changesOf).map(({ playerId }) => playerId)).toEqual(['b', 'a']);
  });

  test('v souboji se hází kostkami a výsledek je jedna zpráva pro oba', () => {
    const roll = (playerId: string, value: number): GameEvent => ({
      type: 'SPUN',
      playerId,
      value,
      purpose: 'DUEL',
      dice: [1, 1],
    });
    const events: GameEvent[] = [
      roll('a', 9),
      { type: 'DUEL_WON', winnerId: 'b', loserId: 'a', high: 9, low: 5 },
      { type: 'CHANGED', playerId: 'b', effect: { cash: 40 }, reason: 'duel' },
      { type: 'CHANGED', playerId: 'a', effect: { cash: -40 }, reason: 'duel' },
    ];
    for (const isSimultaneous of [false, true]) {
      const beats = toBeats(events, { isSimultaneous });
      expect(kinds(beats)).toEqual(['spin', 'news']);
      expect(beats.flatMap(changesOf)).toHaveLength(2);
    }
  });

  test.each([3, 6])('celá partie %i botů: scény obsahují každou změnu hodnot právě jednou', (n) => {
    const options = { isSimultaneous: n > 4 };
    const before = new Map<
      string,
      { cash: number; love: number; rest: number; k: number; loans: number }
    >();
    let seconds = 0;
    for (const { state, events } of play(n, `beats-${n}`)) {
      const beats = toBeats(events, options);
      for (const beat of beats) seconds += secondsOf(beat, options);
      for (const change of beats.flatMap(changesOf)) {
        const player = before.get(change.playerId);
        if (!player) throw new Error('Změna před začátkem hry.');
        player.cash += (change.effect.cash ?? 0) + 50 * Math.max(0, change.loans);
        player.love += change.effect.love ?? 0;
        player.rest += change.effect.rest ?? 0;
        player.k += change.effect.knowledge ?? 0;
        player.loans += change.loans;
      }
      for (const { id, cash, love, rest, knowledge, loans } of state.players) {
        const now = { cash, love, rest, k: knowledge, loans: loans.length };
        if (before.has(id)) expect(before.get(id), `kolo ${state.round}, ${id}`).toEqual(now);
        before.set(id, now);
      }
    }
    expect(seconds).toBeGreaterThan(60);
  });
});
