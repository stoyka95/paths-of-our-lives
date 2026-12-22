import type { Decision, GameView, WorkMode } from '@paths/engine';
import type { Beat } from '@paths/protocol';
import { describeDecision } from '../../game/describe.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { ChoiceButton } from '../../ui/ChoiceButton.tsx';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { useHotkeys } from '../../ui/useHotkeys.ts';
import { Wheel } from '../../ui/Wheel.tsx';

type Spin = Extract<Beat, { kind: 'spin' }>;

interface WheelPanelProps {
  view: GameView;
  /** Buď se čeká na hod (`decision`), nebo se kolo právě točí (`beat`). */
  decision: Decision | null;
  beat: Spin | null;
  beatId: number;
  seconds: number;
  onChoose?: ((optionId: string) => void) | undefined;
}

const MODES: readonly WorkMode[] = ['FULL', 'FLEX_HAPPINESS', 'FLEX_TOKEN'];

/** Kolo a nad ním cedule: kdo točí, jak rychle pracuje a jestli chce splácet. */
export function WheelPanel({ view, decision, beat, beatId, seconds, onChoose }: WheelPanelProps) {
  const text = useText();
  const spin = beat?.spins[0];
  const player = view.players.find((candidate) => candidate.id === (spin ?? decision)?.playerId);
  const canSpin = decision !== null && onChoose !== undefined;
  useHotkeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    onChoose?.('spin');
    return true;
  }, canSpin);

  if (!player) return null;
  const described = decision && describeDecision(text, view, decision);
  const repay = described?.choices.find((choice) => choice.id === 'repay');
  const title = beat
    ? text(keyOf('wheel', beat.purpose), { name: player.name })
    : (described?.title ?? '');
  return (
    <div className="flex min-h-0 flex-col items-center gap-5">
      <Sign
        className="w-full"
        title={title}
        badge={
          <PlayerBadge
            color={player.color}
            seat={player.seat}
            className="size-[1.5em] text-title"
          />
        }
      >
        {decision && player.career && <WorkPace current={player.workMode} onChoose={onChoose} />}
        {repay && (
          <ChoiceButton
            isCompact
            title={repay.title}
            detail={repay.detail}
            effect={repay.effect}
            icon={repay.icon}
            isLocked={repay.isLocked}
            onChoose={onChoose && (() => onChoose('repay'))}
          />
        )}
      </Sign>
      <Wheel
        className="enter w-[26rem] max-w-full"
        spin={spin ? { key: String(beatId), value: spin.value, seconds } : null}
        onSpin={canSpin ? () => onChoose('spin') : undefined}
      />
    </div>
  );
}

interface WorkPaceProps {
  current: WorkMode;
  onChoose?: ((optionId: string) => void) | undefined;
}

function WorkPace({ current, onChoose }: WorkPaceProps) {
  const text = useText();
  return (
    <fieldset>
      <legend className="mb-2 font-semibold text-body">{text('mode.title')}</legend>
      <div className="grid grid-cols-3 gap-2">
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={!onChoose}
            aria-pressed={mode === current}
            onClick={() => mode !== current && onChoose?.(`mode:${mode}`)}
            className="choice min-h-12 rounded-button border-4 border-paper bg-paper px-2 pt-1 font-semibold text-detail text-ink leading-tight"
          >
            {text(keyOf('mode', mode))}
          </button>
        ))}
      </div>
      <p className="mt-2 text-detail">{text(keyOf('mode', current, 'how'))}</p>
    </fieldset>
  );
}
