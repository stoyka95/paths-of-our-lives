import { CODE_LENGTH } from '@paths/protocol';
import { type ReactNode, useState } from 'react';
import { hasSavedGame } from '../game/savedGame.ts';
import { type TextKey, useText } from '../i18n/index.ts';
import { Icon } from '../ui/Icon.tsx';
import type { IconName } from '../ui/icons.ts';
import { toneColor, toneOf } from '../ui/tones.ts';
import { NO_RULES } from './table/noRules.ts';

const LOOK =
  'key flex min-h-17 w-full items-center gap-4 rounded-[1.3rem] px-3.5 text-left font-semibold text-ink text-lg lg:text-xl';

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
        <a href="/local?continue" className={`${LOOK} key-main`}>
          <Label icon="flag">{text('home.continue')}</Label>
        </a>
      )}
      <JoinByCode />
      <button
        type="button"
        disabled={isBusy}
        onClick={() => open((code) => `/table/${code}`)}
        className={`${LOOK} disabled:opacity-60`}
      >
        <Label icon="phone">{text('home.tv')}</Label>
      </button>
      <a href="/local" className={LOOK}>
        <Label icon="dice">{text('home.newGame')}</Label>
      </a>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => open((code) => `/play/${code}?map`)}
        className={`${LOOK} disabled:opacity-60`}
      >
        <Label icon="map">{text('home.online')}</Label>
      </button>
      {problem && (
        <p role="alert" className="font-semibold text-lg text-love lg:text-xl">
          {text(problem)}
        </p>
      )}
    </div>
  );
}

function Label({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <>
      <span
        className="tile flex size-11 shrink-0 items-center justify-center rounded-[0.85rem]"
        style={{ '--tone': toneColor(toneOf(icon)) }}
      >
        <Icon name={icon} className="size-6" />
      </span>
      <span className="leading-tight">{children}</span>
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
        className="field h-16 w-0 min-w-0 flex-1 px-5 font-bold text-lg tracking-widest placeholder:font-medium placeholder:text-ink-soft placeholder:tracking-normal lg:text-xl"
      />
      <button type="submit" className="key key-main min-h-16 px-7 font-semibold text-lg lg:text-xl">
        {text('home.go')}
      </button>
    </form>
  );
}
