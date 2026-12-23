import type { GameView, LotteryTable } from '@paths/engine';
import type { ReactNode } from 'react';
import { useText } from '../../i18n/index.ts';
import { money } from '../../ui/format.ts';
import { PlayerBadge } from '../../ui/PlayerBadge.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { useHotkeys } from '../../ui/useHotkeys.ts';
import { Wheel, type WheelSpin } from '../../ui/Wheel.tsx';

interface LotteryPanelProps {
  view: GameView;
  /** Kdo točí: hráč, který na políčku zastavil. */
  spinnerId: string;
  table: LotteryTable;
  spin: WheelSpin | null;
  timer?: ReactNode;
  onSpin?: (() => void) | undefined;
}

/** Loterie: kolo se sázkami všech hráčů. Točí se, dokud nepadne vsazené číslo. */
export function LotteryPanel({ view, spinnerId, table, spin, timer, onSpin }: LotteryPanelProps) {
  const text = useText();
  useHotkeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    onSpin?.();
    return true;
  }, onSpin !== undefined);
  const spinner = view.players.find(({ id }) => id === spinnerId);
  if (!spinner) return null;
  const bets = view.players.flatMap(({ id, color, seat }) =>
    (table.bets[id] ?? []).map((value) => ({ value, color, seat })),
  );
  const params = {
    name: spinner.name,
    bank: money(table.bank),
    number: table.drawn.at(-1) ?? '',
  };
  return (
    <Sign
      title={text('lottery.bank', params)}
      body={text(table.drawn.length > 0 ? 'lottery.again' : 'lottery.turn', params)}
      icon="wheel"
      timer={timer}
      badge={<PlayerBadge color={spinner.color} seat={spinner.seat} className="size-[1.5em]" />}
    >
      <Wheel
        className="mx-auto w-[31rem] max-w-[min(100%,52dvh)]"
        spin={spin}
        onSpin={onSpin}
        bets={bets}
        dead={table.drawn}
      />
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1.5">
        {view.players
          .filter(({ id }) => table.bets[id])
          .map(({ id, name, color, seat }) => (
            <li key={id} className="flex items-center gap-2 text-detail">
              <PlayerBadge color={color} seat={seat} className="size-[1.4em]" />
              <span className="pt-0.5 font-semibold">{name}</span>
              <span className="pt-0.5 font-extrabold tabular-nums">
                {table.bets[id]?.join(', ')}
              </span>
            </li>
          ))}
      </ul>
    </Sign>
  );
}
