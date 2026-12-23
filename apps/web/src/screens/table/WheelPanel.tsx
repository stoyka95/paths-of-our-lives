import type { GameView } from '@paths/engine';
import type { Beat } from '@paths/protocol';
import { keyOf, useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { Wheel } from '../../ui/Wheel.tsx';

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Desítka znamená dvojčata. */
const TWINS = 10;

interface WheelPanelProps {
  view: GameView;
  beat: Extract<Beat, { kind: 'spin' }>;
  beatId: number;
  seconds: number;
}

/** Kolo štěstí: jen zvláštní chvíle, kdy se rozhoduje o povýšení, dvojčatech nebo důchodu. */
export function WheelPanel({ view, beat, beatId, seconds }: WheelPanelProps) {
  const text = useText();
  const [spin] = beat.spins;
  const player = view.players.find((candidate) => candidate.id === spin?.playerId);
  if (!player || !spin || beat.purpose === 'MOVE' || beat.purpose === 'DUEL') return null;
  const need = spin.need ?? (beat.purpose === 'CHILD' ? TWINS : null);
  return (
    <div className="flex min-h-0 flex-col items-center gap-5">
      <Sign
        className="w-full"
        title={text(keyOf('wheel', beat.purpose), { name: player.name, need: need ?? '' })}
        icon="wheel"
        badge={<PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em]" />}
      />
      <Wheel
        className="enter w-[26rem] max-w-[min(100%,62vw)]"
        lucky={need === null ? undefined : NUMBERS.filter((number) => number >= need)}
        spin={{ key: String(beatId), value: spin.value, seconds }}
      />
    </div>
  );
}
