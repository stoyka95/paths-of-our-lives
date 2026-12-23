import type { PlayerColor } from '@paths/engine';
import { useEffect, useRef } from 'react';
import { useText } from '../../i18n/index.ts';
import { PlayerFace } from '../../ui/AvatarArt.tsx';
import { Sign } from '../../ui/Sign.tsx';
import { type Look, LookPicker } from './LookPicker.tsx';

interface LookSignProps {
  name: string;
  seat: number;
  look: Look;
  free: readonly PlayerColor[];
  onChange: (change: Partial<Look>) => void;
  onDone: () => void;
}

/** Karta pro změnu vzhledu; stojí na místě lobby, aby vlevo zůstalo vidět auto. */
export function LookSign({ name, seat, look, free, onChange, onDone }: LookSignProps) {
  const text = useText();
  const card = useRef<HTMLDivElement>(null);
  // Karta nahradila tu, na které hráč klepl; klávesnice by jinak zůstala bez místa.
  useEffect(() => card.current?.querySelector('h2')?.focus(), []);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: jen zkratka, zavřít jde i tlačítkem
    <div
      ref={card}
      className="flex max-h-full w-[46rem] max-w-full"
      onKeyDown={(event) => event.key === 'Escape' && onDone()}
    >
      <Sign
        title={name}
        body={text('look.how')}
        badge={<PlayerFace player={{ ...look, seat }} className="text-choice" />}
        className="w-full"
      >
        <LookPicker look={look} free={free} onChange={onChange} />
        <button
          type="button"
          onClick={onDone}
          className="key key-main min-h-18 shrink-0 rounded-button bg-brass px-6 pt-1.5 font-extrabold text-choice text-ink"
        >
          {text('look.done')}
        </button>
      </Sign>
    </div>
  );
}
