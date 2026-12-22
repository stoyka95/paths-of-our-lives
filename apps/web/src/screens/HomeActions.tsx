import { CODE_LENGTH } from '@paths/protocol';
import { type ReactNode, useState } from 'react';
import { hasSavedGame } from '../game/savedGame.ts';
import { type TextKey, useText } from '../i18n/index.ts';
import { Icon } from '../ui/Icon.tsx';
import type { IconName } from '../ui/icons.ts';
import { NO_RULES } from './table/noRules.ts';

const LOOK =
  'key flex min-h-16 w-full items-center gap-4 rounded-button px-5 pt-0.5 text-left font-bold text-ink text-lg lg:text-2xl';

/** Všechny způsoby, jak začít: bez výkladu, každý má jedno tlačítko. */
export function HomeActions() {
  const text = useText();
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState<TextKey | null>(null);

  // Spojení se serverem se stahuje až tehdy, když je opravdu potřeba.
  const open = async (addressOf: (code: string) => string) => {
    setBusy(true);
    const { Room, useRoom } = await import('../client/room.ts');
    const room = new Room();
    const code = await room.create(NO_RULES);
    const { error } = useRoom.getState();
    room.close();
    setBusy(false);
    if (code) window.location.assign(addressOf(code));
    else setProblem(error === 'SERVER_FULL' ? 'error.SERVER_FULL' : 'error.NO_SERVER');
  };

  return (
    <div className="mt-8 flex flex-col gap-3.5">
      {hasSavedGame() && (
        <a href="/local?continue" className={`${LOOK} key-main bg-sign-yellow`}>
          <Label icon="flag">{text('home.continue')}</Label>
        </a>
      )}
      <JoinByCode />
      <button
        type="button"
        disabled={isBusy}
        onClick={() => open((code) => `/table/${code}`)}
        className={`${LOOK} bg-paper disabled:opacity-60`}
      >
        <Label icon="phone">{text('home.tv')}</Label>
      </button>
      <a href="/local" className={`${LOOK} bg-paper`}>
        <Label icon="dice">{text('home.newGame')}</Label>
      </a>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => open((code) => `/play/${code}?map`)}
        className={`${LOOK} bg-paper disabled:opacity-60`}
      >
        <Label icon="map">{text('home.online')}</Label>
      </button>
      {problem && (
        <p role="alert" className="font-semibold text-lg text-sign-yellow lg:text-xl">
          {text(problem)}
        </p>
      )}
    </div>
  );
}

function Label({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <>
      <Icon name={icon} className="size-7 shrink-0 text-sign-blue" />
      <span className="pt-1 leading-tight">{children}</span>
    </>
  );
}

/** Na mobilu je připojení kódem to nejčastější, proto je tam první. */
function JoinByCode() {
  const text = useText();
  const [code, setCode] = useState('');
  return (
    <form
      className="flex gap-2.5 max-lg:order-first"
      onSubmit={(event) => {
        event.preventDefault();
        window.location.assign(`/play/${code}`);
      }}
    >
      <input
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        placeholder={text('home.code')}
        aria-label={text('home.code')}
        maxLength={CODE_LENGTH}
        minLength={CODE_LENGTH}
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="h-16 w-0 min-w-0 flex-1 rounded-button bg-paper px-4 pt-1 font-extrabold text-ink text-lg tracking-widest placeholder:font-semibold placeholder:text-ink-soft placeholder:tracking-normal lg:text-2xl"
      />
      <button
        type="submit"
        className="key key-main min-h-16 rounded-button bg-sign-yellow px-6 pt-1 font-extrabold text-ink text-lg lg:text-2xl"
      >
        {text('home.go')}
      </button>
    </form>
  );
}
