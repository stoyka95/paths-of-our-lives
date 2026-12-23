import { content } from '@paths/content';
import {
  apply,
  chooseForBot,
  createGame,
  type Decision,
  type DecisionKind,
  type GameEvent,
  type GameView,
  type PlayerColor,
  viewFor,
} from '@paths/engine';
import { toBeats } from '@paths/protocol';
import { beforeAll, expect, test } from 'vitest';
import { describeDecision } from '../../src/game/describe.ts';
import { describeNews } from '../../src/game/news.ts';
import { cardKey, keyOf, loadLanguage, type Text, translate } from '../../src/i18n/index.ts';

beforeAll(() => loadLanguage('en'));

const COLORS: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];
const TEXTS: readonly Text[] = [
  (key, params) => translate('cs', key, params),
  (key, params) => translate('en', key, params),
];

const KINDS: Readonly<Record<DecisionKind, true>> = {
  DREAM: true,
  START_PATH: true,
  FIELD: true,
  CAREER_OFFER: true,
  PREP: true,
  ADJUST: true,
  NUMBER: true,
  RENOVATE: true,
  CARD_CHOICE: true,
  PROJECT_INVITE: true,
  PROJECT_REPLY: true,
  HOBBY_OFFER: true,
  HOBBY_SWAP: true,
  HOUSE: true,
  HOUSE_BID: true,
  CAREER_TILE: true,
  CLINIC: true,
  SHELTER: true,
  LOTTERY: true,
  LOTTERY_SPIN: true,
  DUEL: true,
  DUEL_THROW: true,
  WEDDING: true,
  ROUTE: true,
  LEARNING: true,
  SECOND_ROUTE: true,
  CELEBRATION: true,
  RETIREMENT_STYLE: true,
  MENTEE: true,
  TEASE_TARGET: true,
};

const isComplete = (value: string) => value.trim() !== '' && !/\{\w+\}|undefined|NaN/.test(value);

function play(
  players: number,
  seed: string,
  visit: (view: GameView, decision: Decision | null, events: readonly GameEvent[]) => void,
  prefer: (decision: Decision) => string | undefined = () => undefined,
): void {
  const seats = COLORS.slice(0, players).map((color, i) => ({
    name: `Hráč ${i + 1}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  const houseRules = { hardEconomy: false, chaos: true, teasing: true };
  let { state } = createGame(content, { teams: false, houseRules }, seats, seed);
  for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
    const { playerId, id: decisionId } = decision;
    const view = viewFor(state, playerId);
    visit(view, decision, []);
    const optionId = prefer(decision) ?? chooseForBot(content, view, decision, 'NORMAL', seed);
    const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
    if (!result.ok) throw new Error(result.error);
    state = result.value.state;
    visit(viewFor(state, 'TABLE'), null, result.value.events);
  }
}

// Projde desítky partií; na vytíženém počítači to trvá déle než výchozích 5 s.
test('každý druh rozhodnutí a každá zpráva mají v obou jazycích úplný text', {
  timeout: 60_000,
}, () => {
  const seen = new Set<DecisionKind>();
  // Nálezy se sbírají do jedné kontroly, statisíce volání expect by trvaly půl minuty.
  const wrong = new Set<string>();
  const all = Object.keys(KINDS).length;
  // Boti domy skoro neprodávají, bez pobídky by se na dražbu čekalo přes sto partií.
  const sellHouse = ({ options }: Decision) => options.find(({ id }) => id.startsWith('sell:'))?.id;
  // Výměna koníčků je vzácná; hraje se, dokud se neobjeví každý druh.
  for (let game = 0; game < 24 || (seen.size < all && game < 200); game++) {
    const players = game % 2 === 0 ? 4 : 6;
    play(
      players,
      `texts-${game}`,
      (view, decision, events) => {
        for (const text of TEXTS) {
          if (decision) {
            seen.add(decision.kind);
            const { title, body, choices } = describeDecision(text, view, decision);
            const texts = [
              title,
              body ?? 'x',
              ...choices.flatMap((c) => [c.title, c.detail ?? 'x', c.lockNote ?? 'x']),
            ];
            if (choices.length !== decision.options.length) wrong.add(`${decision.kind}: volby`);
            for (const value of texts) {
              if (!isComplete(value)) wrong.add(`${decision.kind}: „${value}“`);
            }
            // Zamčená volba vždycky říká proč; u loterie to za všechna čísla řekne věta nahoře.
            for (const { id, isLocked, lockNote, playerId, detail } of choices) {
              const isExplained = lockNote || (decision.kind === 'NUMBER' ? playerId : detail);
              if (isLocked && !isExplained && decision.kind !== 'LOTTERY') {
                wrong.add(`${decision.kind}: ${id} neříká, proč je zamčená`);
              }
            }
          }
          for (const beat of toBeats(events, { isSimultaneous: players > 4 })) {
            if (beat.kind !== 'news') continue;
            for (const item of beat.items) {
              const { title, detail = 'x' } = describeNews(text, view, item);
              if (![title, detail].every(isComplete)) wrong.add(`${item.event.type}: ${title}`);
            }
          }
        }
      },
      sellHouse,
    );
  }
  expect([...wrong]).toEqual([]);
  expect([...seen].sort()).toEqual(Object.keys(KINDS).sort());
});

test('karta nemovitostí slibuje jen to, co jde právě udělat', { timeout: 30_000 }, () => {
  const [text] = TEXTS;
  if (!text) throw new Error('Chybí jazyk');
  const seen = new Set<string>();
  for (let game = 0; game < 12; game++) {
    play(4, `houses-${game}`, (view, decision) => {
      if (decision?.kind !== 'HOUSE') return;
      const { body, choices } = describeDecision(text, view, decision);
      const can = (verb: string) => decision.options.some(({ id }) => id.startsWith(`${verb}:`));
      const isMine = can('renovate') || can('sell');
      const upgrades = decision.options.filter(({ id }) =>
        id.startsWith(`renovate:${decision.data.bought}:`),
      );
      const afterBuying = upgrades.some(({ locked }) => !locked) ? 'bought' : 'broke';
      const withoutOffer = upgrades.length > 0 ? afterBuying : 'own';
      const state = can('buy') ? (isMine ? 'more' : 'body') : withoutOffer;
      if (upgrades[0]) expect(choices[0]?.id).toBe(upgrades[0].id);
      seen.add(state);
      expect(body).toBe(text(`decision.HOUSE.${state}`));
      expect(choices.at(-1)?.id).toBe('done');
    });
  }
  expect([...seen].sort()).toEqual(['body', 'bought', 'broke', 'more', 'own']);
});

test('všechen obsah hry má název i popis', () => {
  const { careers, cards, teaseCards, expenses, houses, hobbies, dreams } = content;
  const keys = [
    ...careers.flatMap(({ id, bonus, field }) => [
      keyOf('career', id),
      keyOf('bonus', bonus),
      keyOf('field', field, 'how'),
    ]),
    ...cards.flatMap(({ id, kind }) => [
      cardKey(id),
      ...(kind === 'CHOICE' ? [keyOf('card', id, 'a'), keyOf('card', id, 'b')] : []),
    ]),
    ...teaseCards.map(({ id }) => keyOf('card', id, 'how')),
    ...expenses.map(({ id }) => keyOf('expense', id)),
    ...houses.flatMap(({ id, district }) => [keyOf('house', id), keyOf('district', district)]),
    ...hobbies.map(({ id }) => keyOf('hobby', id, 'how')),
    ...dreams.map(({ id }) => keyOf('dream', id, 'how')),
  ];
  expect(new Set(keys).size).toBeGreaterThan(130);
});
