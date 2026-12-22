import type { GameView } from '@paths/engine';
import type { Beat } from '@paths/protocol';
import { keyOf, useText } from '../../i18n/index.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { Wheel } from '../../ui/Wheel.tsx';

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
  if (!player || !spin || beat.purpose === 'MOVE') return null;
  return (
    <div className="flex min-h-0 flex-col items-center gap-5">
      <Sign
        className="w-full"
        title={text(keyOf('wheel', beat.purpose), { name: player.name })}
        icon="wheel"
        badge={<PlayerBadge color={player.color} seat={player.seat} className="size-[1.5em]" />}
      />
      <Wheel
        className="enter w-[26rem] max-w-[min(100%,62vw)]"
        spin={{ key: String(beatId), value: spin.value, seconds }}
      />
    </div>
  );
}
