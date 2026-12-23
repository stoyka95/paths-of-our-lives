import { content } from '@paths/content';
import {
  apply,
  chooseForBot,
  createGame,
  type Decision,
  type DecisionKind,
  type GameView,
  viewFor,
} from '@paths/engine';
import { MAX_PLAYERS, PLAYER_COLORS, VEHICLES } from '@paths/protocol';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { isThrow } from '../client/shown.ts';
import { describeDecision } from '../game/describe.ts';
import { type Language, pickLanguage, translate, useLanguage } from '../i18n/index.ts';
import { type Look, LookPicker } from '../screens/lobby/LookPicker.tsx';
import { OwnResult } from '../screens/room/OwnResult.tsx';
import { Watch } from '../screens/room/Watch.tsx';
import { DecisionSign } from '../screens/table/DecisionSign.tsx';
import { DicePanel } from '../screens/table/DicePanel.tsx';
import { GoalsDialog } from '../screens/table/Goals.tsx';
import { Plates } from '../screens/table/Hud.tsx';
import { LotteryPanel } from '../screens/table/LotteryPanel.tsx';
import { Results } from '../screens/table/Results.tsx';
import { PlayerFace } from '../ui/AvatarArt.tsx';
import { starterAvatar } from '../ui/avatars.ts';
import { ChoiceButton } from '../ui/ChoiceButton.tsx';
import { DayArc } from '../ui/DayArc.tsx';
import { FlatDice } from '../ui/FlatDice.tsx';
import { PlayerPlate } from '../ui/PlayerPlate.tsx';
import { Sign } from '../ui/Sign.tsx';
import { Timer } from '../ui/Timer.tsx';
import { Wheel } from '../ui/Wheel.tsx';

interface Sample {
  view: GameView;
  decision: Decision;
}

/** Od každého druhu rozhodnutí to s nejvíc volbami. */
function collectSamples(): Sample[] {
  const best = new Map<DecisionKind, Sample>();
  visitDecisions((sample) => {
    const { kind, options } = sample.decision;
    if (options.length > (best.get(kind)?.decision.options.length ?? 0)) best.set(kind, sample);
  });
  return [...best.values()].sort((a, b) => a.decision.kind.localeCompare(b.decision.kind));
}

/** Rozhodnutí s nejdelším textem v daném jazyce. */
function findLongest(language: Language, kinds: readonly string[]): Sample | undefined {
  let longest: Sample | undefined;
  let record = 0;
  visitDecisions((sample) => {
    if (kinds.length > 0 && !kinds.includes(sample.decision.kind)) return;
    const { title, body, choices } = describeDecision(
      (key, params) => translate(language, key, params),
      sample.view,
      sample.decision,
    );
    const parts = [title, body, ...choices.flatMap((choice) => [choice.title, choice.detail])];
    const length = parts.reduce((sum, part) => sum + (part?.length ?? 0), 0);
    if (length <= record) return;
    record = length;
    longest = sample;
  });
  return longest;
}

/** Projde rozhodnutí ze skutečných partií. */
function visitDecisions(visit: (sample: Sample) => void): void {
  for (let game = 0; game < 16; game++) {
    const seats = PLAYER_COLORS.slice(0, game % 2 === 0 ? 4 : 6).map((color, i) => ({
      name: ['Ema', 'Bartoloměj', 'Kristýna', 'Jan', 'Žofie', 'Maxmilián'][i] ?? '',
      color,
      vehicle: 'ev' as const,
      avatar: starterAvatar(i),
      control: 'BOT' as const,
    }));
    const houseRules = { hardEconomy: false, chaos: true, teasing: true };
    const seed = `ui-${game}`;
    let { state } = createGame(content, { teams: false, houseRules }, seats, seed);
    for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
      const { playerId, id: decisionId } = decision;
      const view = viewFor(state, playerId);
      visit({ view, decision });
      const optionId = chooseForBot(content, view, decision, 'NORMAL', seed);
      const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
      if (!result.ok) break;
      state = result.value.state;
    }
  }
}

const noop = () => {};

/** Přehled prvků rozhraní pro kontrolu vzhledu: /dev/ui?part=decisions&lang=en, jen ve vývoji. */
export default function DevUi() {
  const samples = useMemo(collectSamples, []);
  const params = new URLSearchParams(window.location.search);
  const only = params.get('part');
  const lang = params.get('lang');
  useEffect(() => {
    if (lang) useLanguage.setState({ language: pickLanguage(lang, []) });
  }, [lang]);
  if (only === 'results') return <Finished />;
  if (only === 'longest') return <Longest />;
  if (only === 'watch') return <Waiting />;
  if (only === 'lottery') return <Lottery />;
  if (only === 'goals') return <GoalsAndPlates />;
  if (only === 'look') return <Looks isPhone={params.has('phone')} />;
  if (only === 'broken') return <Inaccessible />;
  return (
    <main data-screen="table" className="min-h-dvh bg-[#a9c79a] p-6">
      {(only === null || only === 'parts') && <Parts />}
      {(only === null || only === 'dice') && (
        <Rolling sample={samples.find(({ decision }) => decision.kind === 'PREP')} />
      )}
      {(only === null || only === 'decisions') && (
        <div className="columns-3 gap-6">
          {samples.map(({ view, decision }) => (
            <div key={decision.kind} className="mb-6 break-inside-avoid">
              {isThrow(decision) ? (
                <DicePanel
                  view={view}
                  decision={decision}
                  roll={null}
                  isDuel={decision.kind === 'DUEL_THROW'}
                  onChoose={noop}
                />
              ) : (
                <DecisionSign view={view} decision={decision} onChoose={noop} />
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

/** Výběr vzhledu tak, jak ho vidí ten, kdo přijde do místnosti, kde už sedí dva hráči. */
function Looks({ isPhone }: { isPhone: boolean }) {
  const [look, setLook] = useState<Look>({
    color: 'yellow',
    vehicle: 'coupe',
    avatar: { look: 'curls', skin: 'olive', hair: 'chestnut' },
  });
  return (
    <main
      data-screen={isPhone ? 'controller' : 'table'}
      className={`flex h-dvh flex-col justify-center bg-[#a9c79a] ${isPhone ? 'p-3' : 'items-end p-6'}`}
    >
      <Sign
        title="Žofie"
        body="ABC23"
        badge={<PlayerFace player={{ ...look, seat: 2 }} className="text-choice" />}
        className={isPhone ? 'w-full' : 'max-h-full w-[46rem]'}
      >
        <LookPicker
          look={look}
          free={PLAYER_COLORS.filter((color) => color !== 'red' && color !== 'blue')}
          onChange={(change) => setLook({ ...look, ...change })}
          hasPreview={isPhone}
        />
      </Sign>
    </main>
  );
}

/** Schválně nepřístupná stránka: dokazuje, že kontrola snímků takové chyby najde. */
function Inaccessible() {
  return (
    <main className="bg-paper p-6">
      <button type="button" className="size-12 bg-tone-sky" />
      <button type="button" className="h-6 text-ink">
        Malé tlačítko
      </button>
      <p className="text-[#b8c0c8] text-base">Bledý text na bílé</p>
      <input className="h-12 border" />
    </main>
  );
}

/** Nejdelší karta v místě, které na ni má televize nebo mobil: ?part=longest&lang=en&kind=HOUSE. */
function Longest() {
  const params = new URLSearchParams(window.location.search);
  const language = pickLanguage(params.get('lang'), []);
  const kinds = params.getAll('kind').join(',');
  const sample = useMemo(
    () => findLongest(language, kinds.split(',').filter(Boolean)),
    [language, kinds],
  );
  useEffect(() => useLanguage.setState({ language }), [language]);
  if (!sample) return null;
  const isPhone = params.has('phone');
  // Zbytek výšky patří na televizi liště a štítkům hráčů, na mobilu hlavičce a záložkám.
  return (
    <main
      data-screen={isPhone ? 'controller' : 'table'}
      className={`flex h-dvh flex-col justify-center bg-[#a9c79a] ${isPhone ? 'px-3 pt-[8.75rem] pb-[5rem]' : 'items-end px-4 pt-24 pb-36'}`}
    >
      <div className={`flex max-h-full min-h-0 flex-col ${isPhone ? '' : 'w-[38rem]'}`}>
        <DecisionSign view={sample.view} decision={sample.decision} onChoose={noop} />
      </div>
    </main>
  );
}

/** Závěrečná tabulka: ?part=results&seats=8&teams&lang=uk. */
function Finished() {
  const params = new URLSearchParams(window.location.search);
  const view = useMemo(
    () => play(Number(params.get('seats') ?? 4), params.has('teams')),
    [params.get, params.has],
  );
  const language = pickLanguage(params.get('lang'), []);
  useEffect(() => useLanguage.setState({ language }), [language]);
  if (!view.result) return null;
  const phone = params.get('phone');
  const player = view.players.find(({ id }) => id === phone);
  return (
    <main data-screen={player ? 'controller' : 'table'} className="relative h-dvh bg-[#a9c79a]">
      {player ? (
        <OwnResult view={view} result={view.result} player={player} />
      ) : (
        <Results
          view={view}
          result={view.result}
          onHome={noop}
          onAgain={noop}
          startsWithStories={params.has('stories')}
        />
      )}
    </main>
  );
}

/** Loterie před prvním točením, po prázdném čísle a s výsledkem: ?part=lottery&lang=uk. */
function Lottery() {
  const params = new URLSearchParams(window.location.search);
  const language = pickLanguage(params.get('lang'), []);
  const view = useMemo(() => play(4, false, { viewer: 'p1', round: 3 }), []);
  useEffect(() => useLanguage.setState({ language }), [language]);
  const bets = { p1: [3, 8], p2: [8], p3: [5], p4: [10] };
  const spin = { key: 'dev', value: 8, seconds: 0 };
  const isPhone = params.has('phone');
  return (
    <main
      data-screen={isPhone ? 'controller' : 'table'}
      className="flex min-h-dvh items-start justify-center gap-6 bg-[#a9c79a] p-4 *:w-[38rem] *:max-w-full"
    >
      {!isPhone && (
        <LotteryPanel
          view={view}
          spinnerId="p1"
          table={{ bets, drawn: [], bank: 80 }}
          spin={null}
          onSpin={noop}
        />
      )}
      <LotteryPanel
        view={view}
        spinnerId="p1"
        table={{ bets, drawn: [1, 7], bank: 100 }}
        spin={null}
        onSpin={noop}
      />
      {!isPhone && (
        <LotteryPanel
          view={view}
          spinnerId="p1"
          table={{ bets, drawn: [1, 7], bank: 100 }}
          spin={spin}
        />
      )}
    </main>
  );
}

/** Společné cíle a ceny s tím, kdo právě vede: ?part=goals&seats=8&lang=uk. */
function GoalsAndPlates() {
  const params = new URLSearchParams(window.location.search);
  const language = pickLanguage(params.get('lang'), []);
  const seats = Number(params.get('seats') ?? 4);
  const view = useMemo(() => play(seats, false, { viewer: 'p1', round: 12 }), [seats]);
  useEffect(() => useLanguage.setState({ language }), [language]);
  return (
    <main data-screen="table" className="min-h-dvh bg-[#a9c79a] p-6">
      <Plates view={view} isPlaying onOpen={noop} />
      <GoalsDialog view={view} onClose={noop} />
    </main>
  );
}

/** Mobil hráče, který čeká na ostatní: ?part=watch&round=6&lang=en. */
function Waiting() {
  const params = new URLSearchParams(window.location.search);
  const language = pickLanguage(params.get('lang'), []);
  const round = Number(params.get('round') ?? 6);
  const view = useMemo(() => play(4, false, { viewer: 'p1', round }), [round]);
  useEffect(() => useLanguage.setState({ language }), [language]);
  const player = view.players.find(({ id }) => id === 'p1');
  if (!player) return null;
  return (
    <main
      data-screen="controller"
      className="flex h-dvh flex-col justify-center bg-[#a9c79a] px-3 pt-[8.75rem] pb-[5rem]"
    >
      <Watch view={view} player={player} />
    </main>
  );
}

interface Until {
  viewer: string;
  round: number;
}

/** Dohraje partii boty; s `until` se zastaví, když v daném kole hraje někdo jiný než `viewer`. */
function play(count: number, teams: boolean, until?: Until): GameView {
  const seats = PLAYER_COLORS.slice(0, count).map((color, i) => ({
    name: ['Ema', 'Bartoloměj', 'Kristýna', 'Jan', 'Žofie', 'Maxmilián', 'Eva', 'Tom'][i] ?? '',
    color,
    vehicle: VEHICLES[i % VEHICLES.length] ?? 'ev',
    avatar: starterAvatar(i),
    control: 'BOT' as const,
  }));
  const houseRules = { hardEconomy: false, chaos: false, teasing: true };
  let { state } = createGame(content, { teams, houseRules }, seats, 'results');
  for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
    const { playerId, id: decisionId } = decision;
    if (until && state.round >= until.round && playerId !== until.viewer) break;
    const view = viewFor(state, playerId);
    const optionId = chooseForBot(content, view, decision, 'NORMAL', 'results');
    const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
    if (!result.ok) break;
    state = result.value.state;
  }
  return viewFor(state, until?.viewer ?? 'TABLE');
}

/** Panel ve chvíli, kdy kostky letí, a hned potom. */
function Rolling({ sample }: { sample: Sample | undefined }) {
  if (!sample) return null;
  const { view, decision } = sample;
  const { playerId } = decision;
  const roll = { playerId, value: 9, dice: [6, 3] satisfies [number, number] };
  return (
    <div className="mb-8 flex items-start gap-6">
      {[600, 0].map((seconds) => (
        <div key={seconds} className="w-[38rem]">
          <DicePanel view={view} decision={null} roll={{ ...roll, key: `${seconds}`, seconds }} />
        </div>
      ))}
    </div>
  );
}

function Parts() {
  const [spin, setSpin] = useState<{ key: string; value: number; seconds: number } | null>(null);
  const [cash, setCash] = useState(240);
  const [deadline] = useState(() => Date.now() + 20_000);
  const plate = { love: 7, rest: 5, knowledge: 9, tokens: 3, loans: 0 };
  return (
    <div className="mb-8 flex flex-col gap-6">
      <div className="deck rounded-sign px-5 py-2">
        <DayArc
          players={PLAYER_COLORS.slice(0, MAX_PLAYERS).map((color, seat) => ({
            id: color,
            color,
            seat,
            progress: [0, 0.2, 0.21, 0.22, 0.5, 0.74, 1, 1][seat] ?? 0,
          }))}
        />
      </div>
      <Row>
        <PlayerPlate
          {...plate}
          name="Ema"
          color="red"
          seat={0}
          avatar={starterAvatar(1)}
          cash={cash}
          isActive
          onOpen={() => setCash(cash - 160)}
        />
        <PlayerPlate
          {...plate}
          name="Bartoloměj"
          color="black"
          seat={3}
          avatar={starterAvatar(6)}
          cash={1240}
          loans={2}
          isBot
        />
        <PlayerPlate
          {...plate}
          name="Kristýna"
          color="white"
          seat={4}
          avatar={starterAvatar(5)}
          cash={-20}
          isRetired
        />
        <PlayerPlate
          {...plate}
          name="Maxmiliánek Dl"
          color="pink"
          seat={7}
          avatar={starterAvatar(7)}
          cash={960}
          isShort
          status="CHOOSING"
        />
      </Row>
      <Row>
        <FlatDice color="teal" roll={null} onThrow={noop} />
        <FlatDice color="red" roll={{ key: 'dev', values: [6, 3], seconds: 0 }} />
        <FlatDice color="yellow" roll={{ key: 'dev', values: [1, 2], seconds: 0 }} />
        <FlatDice color="blue" roll={{ key: 'dev', values: [4, 5], seconds: 0 }} />
      </Row>
      <Row>
        <Sign
          title="Noc muzeí"
          body="Čas běží."
          timer={<Timer deadline={deadline} total={30_000} />}
        >
          <ChoiceButton
            title="Vybraná volba"
            effect={{ cash: -20, rest: 3 }}
            isSelected
            onChoose={noop}
          />
          <ChoiceButton
            title="Běžná volba"
            effect={{ knowledge: 2, tokens: 1 }}
            hotkey="2"
            onChoose={noop}
          />
          <ChoiceButton title="Nedostupná volba" isLocked lockNote="Chybí 20K" onChoose={noop} />
        </Sign>
        <Wheel
          className="w-[26rem]"
          spin={null}
          onSpin={() => setSpin({ key: String(Date.now()), value: 7, seconds: 1.8 })}
        />
        <Wheel className="w-[26rem]" spin={spin ?? { key: 'first', value: 10, seconds: 0 }} />
      </Row>
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-4 items-start gap-4">{children}</div>;
}
