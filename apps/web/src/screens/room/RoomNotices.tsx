import { useEffect } from 'react';
import { type Room, useRoom } from '../../client/room.ts';
import { keyOf, useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { IconName } from '../../ui/icons.ts';
import { Sign } from '../../ui/Sign.tsx';

const ERROR_MS = 4000;

/** Zprávy o spojení nad hrou; stav hry pod nimi zůstává vidět. */
export function RoomNotices({ code }: { code: string }) {
  const text = useText();
  const { status, error } = useRoom();
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => useRoom.setState({ error: null }), ERROR_MS);
    return () => clearTimeout(timer);
  }, [error]);
  if (status === 'LOST') return <Notice icon="phone">{text('state.lost')}</Notice>;
  if (error) return <Notice icon="receipt">{text(keyOf('error', error), { code })}</Notice>;
  return null;
}

function Notice({ icon, children }: { icon: IconName; children: string }) {
  return (
    <p
      role="status"
      className="enter fixed top-3 left-1/2 z-20 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-button border-2 border-ink bg-sign-yellow px-4 py-2.5 font-semibold text-body text-ink"
    >
      <Icon name={icon} className="size-[1.3em] shrink-0" />
      <span className="pt-[0.12em] leading-snug">{children}</span>
    </p>
  );
}

/** Pozastavená hra; pokračovat ji nechá jen ten, kdo ji založil. */
export function PausedSign({ room }: { room: Room | null }) {
  const text = useText();
  const isPaused = useRoom((state) => state.isPaused);
  const isHost = useRoom((state) => state.isHost);
  if (!isPaused) return null;
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-ink/45 p-6">
      <Sign
        title={text('hud.paused')}
        body={isHost ? undefined : text('hud.paused.how')}
        icon="sun"
        className="w-[34rem] max-w-full"
      >
        {isHost && (
          <button
            type="button"
            onClick={() => void room?.ask('game:pause', { paused: false })}
            className="key key-main min-h-18 rounded-button bg-sign-yellow px-6 pt-1 font-extrabold text-choice text-ink"
          >
            {text('menu.unpause')}
          </button>
        )}
      </Sign>
    </div>
  );
}
