import { content } from '@paths/content';
import { apply, chooseForBot, createGame, type GameView, viewFor } from '@paths/engine';
import { PLAYER_COLORS } from '@paths/protocol';
import { beforeAll, expect, test } from 'vitest';
import { tellStories } from '../../src/game/story.ts';
import { loadLanguage, type Text, translate } from '../../src/i18n/index.ts';

beforeAll(() => loadLanguage('en'));

const TEXTS: readonly Text[] = [
  (key, params) => translate('cs', key, params),
  (key, params) => translate('en', key, params),
];

function playToEnd(count: number, seed: string): GameView {
  const seats = PLAYER_COLORS.slice(0, count).map((color, i) => ({
    name: `Hráč ${i + 1}`,
    color,
    vehicle: 'ev' as const,
    control: 'BOT' as const,
  }));
  const houseRules = { hardEconomy: false, chaos: false, teasing: true };
  let { state } = createGame(content, { teams: false, houseRules }, seats, seed);
  for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
    const { playerId, id: decisionId } = decision;
    const optionId = chooseForBot(content, viewFor(state, playerId), decision, 'NORMAL', seed);
    const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
    if (!result.ok) throw new Error(result.error);
    state = result.value.state;
  }
  return viewFor(state, 'TABLE');
}

// Celá věta: začíná velkým písmenem, končí tečkou nebo vykřičníkem a nic v ní nechybí.
const SENTENCE = /^\p{Lu}.*[^\s:.][.!]$/u;

test('20 partií má v obou jazycích úplné věty, zastávky na cestě a různé přezdívky', () => {
  for (let game = 0; game < 20; game++) {
    const view = playToEnd(2 + (game % 7), `story-${game}`);
    if (!view.result) throw new Error('Partie neskončila.');
    for (const text of TEXTS) {
      const stories = tellStories(text, view, view.result, 3);
      expect(stories).toHaveLength(view.players.length);
      for (const { lines, stations, nickname } of stories) {
        expect(lines).toHaveLength(4);
        const all = [...lines, ...stations.map(({ label }) => label)];
        expect(
          all.filter((line) => !SENTENCE.test(line) || /[{}]|undefined|NaN/.test(line)),
        ).toEqual([]);
        expect(stations.every(({ at }) => at >= 0 && at <= 1)).toBe(true);
        expect(nickname).not.toBe('');
      }
      const names = stories
        .map(({ nickname }) => nickname)
        .filter((name) => name !== text('nick.calm'));
      expect(new Set(names).size).toBe(names.length);
    }
  }
});
