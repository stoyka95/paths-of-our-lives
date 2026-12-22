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
import { type ReactNode, useMemo, useState } from 'react';
import { DecisionSign } from '../screens/table/DecisionSign.tsx';
import { DicePanel } from '../screens/table/DicePanel.tsx';
import { ChoiceButton } from '../ui/ChoiceButton.tsx';
import { DayArc } from '../ui/DayArc.tsx';
import { FlatDice } from '../ui/FlatDice.tsx';
import { PlayerPlate } from '../ui/PlayerPlate.tsx';
import { PLAYER_COLORS } from '../ui/players.ts';
import { Sign } from '../ui/Sign.tsx';
import { Timer } from '../ui/Timer.tsx';
import { Wheel } from '../ui/Wheel.tsx';

interface Sample {
  view: GameView;
  decision: Decision;
}

/** Ze skutečných partií vybere od každého druhu rozhodnutí to s nejvíc volbami. */
function collectSamples(): Sample[] {
  const best = new Map<DecisionKind, Sample>();
  for (let game = 0; game < 16; game++) {
    const seats = PLAYER_COLORS.slice(0, game % 2 === 0 ? 4 : 6).map((color, i) => ({
      name: ['Ema', 'Bartoloměj', 'Kristýna', 'Jan', 'Žofie', 'Maxmilián'][i] ?? '',
      color,
      vehicle: 'ev' as const,
      control: 'BOT' as const,
    }));
    const houseRules = { turbo: false, hardEconomy: false, chaos: true, teasing: true };
    const seed = `ui-${game}`;
    let { state } = createGame(content, { teams: false, houseRules }, seats, seed);
    for (let decision = state.pending[0]; decision; decision = state.pending[0]) {
      const { playerId, id: decisionId, kind } = decision;
      const view = viewFor(state, playerId);
      const known = best.get(kind)?.decision.options.length ?? 0;
      if (decision.options.length > known) best.set(kind, { view, decision });
      const optionId = chooseForBot(content, view, decision, 'NORMAL', seed);
      const result = apply(content, state, { type: 'DECIDE', playerId, decisionId, optionId });
      if (!result.ok) break;
      state = result.value.state;
    }
  }
  return [...best.values()].sort((a, b) => a.decision.kind.localeCompare(b.decision.kind));
}

const noop = () => {};

/** Přehled prvků rozhraní pro kontrolu vzhledu: /dev/ui, jen ve vývoji. */
export default function DevUi() {
  const samples = useMemo(collectSamples, []);
  const only = new URLSearchParams(window.location.search).get('part');
  return (
    <main data-screen="table" className="min-h-dvh bg-[#a9c79a] p-6">
      {only !== 'decisions' && <Parts />}
      {only !== 'parts' && (
        <div className="columns-3 gap-6">
          {samples.map(({ view, decision }) => (
            <div key={decision.kind} className="mb-6 break-inside-avoid">
              {decision.kind === 'PREP' ? (
                <DicePanel view={view} decision={decision} roll={null} onChoose={noop} />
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

function Parts() {
  const [spin, setSpin] = useState<{ key: string; value: number; seconds: number } | null>(null);
  const [cash, setCash] = useState(240);
  const [deadline] = useState(() => Date.now() + 20_000);
  const plate = { happiness: 12, knowledge: 9, tokens: 3, loans: 0 };
  return (
    <div className="mb-8 flex flex-col gap-6">
      <div className="rounded-sign bg-sign-blue px-5 py-2 text-paper">
        <DayArc
          players={PLAYER_COLORS.map((color, seat) => ({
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
          cash={cash}
          isActive
          onOpen={() => setCash(cash - 160)}
        />
        <PlayerPlate
          {...plate}
          name="Bartoloměj"
          color="green"
          seat={3}
          cash={1240}
          loans={2}
          isBot
        />
        <PlayerPlate {...plate} name="Kristýna" color="purple" seat={4} cash={-20} isRetired />
        <PlayerPlate
          {...plate}
          name="Maxmiliánek Dl"
          color="pink"
          seat={7}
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
            effect={{ cash: -20, happiness: 3 }}
            isSelected
            onChoose={noop}
          />
          <ChoiceButton
            title="Běžná volba"
            effect={{ knowledge: 2, tokens: 1 }}
            hotkey="2"
            onChoose={noop}
          />
          <ChoiceButton title="Nedostupná volba" detail="Chybí peníze" isLocked onChoose={noop} />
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
