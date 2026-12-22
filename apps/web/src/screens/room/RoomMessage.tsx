import type { RoomStatus } from '../../client/room.ts';
import { keyOf, type Text, useText } from '../../i18n/index.ts';
import { Icon } from '../../ui/Icon.tsx';

/** Proč se do místnosti nejde dostat; `null`, když je všechno v pořádku. */
export function problemOf(text: Text, code: string, room: RoomStatus): string | null {
  if (room.closed) return text(keyOf('closed', room.closed));
  if (room.lobby || !room.error) return null;
  const key = keyOf('error', room.error);
  return text(key, { code });
}

/** Celá obrazovka s jednou větou a cestou ven. */
export function RoomMessage({ message }: { message: string }) {
  const text = useText();
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-6 p-6 lg:p-16">
      <Icon name="fork" className="size-16 text-sign-blue" />
      <p className="max-w-[36ch] text-balance font-bold text-2xl leading-snug lg:text-4xl">
        {message}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="key key-main min-h-14 rounded-button bg-sign-yellow px-6 pt-1 font-bold text-lg"
        >
          {text('state.retry')}
        </button>
        <a
          href="/"
          className="key inline-flex min-h-14 items-center rounded-button bg-paper px-6 pt-1 font-bold text-lg"
        >
          {text('screen.back')}
        </a>
      </div>
    </main>
  );
}
