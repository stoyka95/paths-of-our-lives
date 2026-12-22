import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { useMemo, useState } from 'react';
import { LocalClient } from '../../client/LocalClient.ts';
import { loadGame, saveGame } from '../../game/savedGame.ts';
import { useText } from '../../i18n/index.ts';
import { layoutOf } from '../../scene/road/layout.ts';
import { Traffic } from '../../scene/stage/traffic.ts';
import { GameTable } from '../table/GameTable.tsx';
import { type LobbyRules, NO_RULES } from '../table/noRules.ts';
import { Parade } from '../table/Parade.tsx';
import { Stage } from '../table/Stage.tsx';
import { Lobby } from './Lobby.tsx';
import { defaultName, FIRST_SEATS, type LobbySeat, MAX_SEATS, toGame } from './setup.ts';

interface Running {
  client: LocalClient;
  isTurbo: boolean;
  seats: number;
}

const goHome = () => window.location.assign('/');

/** Hra na jednom zařízení: lobby a potom hra nad toutéž scénou. */
export default function LocalScreen() {
  const text = useText();
  const [game, setGame] = useState<Running | null>(resumeFromAddress);
  const [seats, setSeats] = useState<LobbySeat[]>(() => [...FIRST_SEATS]);
  const [rules, setRules] = useState<LobbyRules>(NO_RULES);

  const isTurbo = game?.isTurbo ?? false;
  const board = useMemo(() => boardFor(content, isTurbo), [isTurbo]);
  const traffic = useMemo(() => new Traffic(layoutOf(board)), [board]);

  const start = () => {
    const { options, seats: inputs } = toGame(seats, rules, (seat, i) =>
      defaultName(text, seat, i),
    );
    const client = LocalClient.start({ options, seats: inputs, seed: seedOf() }, saveGame);
    setGame({ client, isTurbo: options.houseRules.turbo, seats: inputs.length });
  };

  return (
    <Stage board={board} traffic={traffic} seats={game?.seats ?? MAX_SEATS}>
      {game ? (
        <GameTable
          client={game.client}
          board={board}
          traffic={traffic}
          viewer="LOCAL"
          onHome={goHome}
          onAgain={() => {
            game.client.close();
            setGame(null);
          }}
        />
      ) : (
        <>
          <Parade seats={seats} traffic={traffic} />
          <Lobby
            seats={seats}
            rules={rules}
            onSeats={setSeats}
            onRules={setRules}
            onStart={start}
          />
        </>
      )}
    </Stage>
  );
}

/** `randomUUID` prohlížeč na adrese v místní síti (bez HTTPS) nenabízí. */
function randomSeed(): string {
  return crypto.getRandomValues(new Uint32Array(4)).join('-');
}

/** `?seed=` umožní zopakovat partii při zkoušení. */
function seedOf(): string {
  return new URLSearchParams(window.location.search).get('seed') ?? randomSeed();
}

function resumeFromAddress(): Running | null {
  if (!new URLSearchParams(window.location.search).has('continue')) return null;
  const saved = loadGame();
  if (!saved) return null;
  return {
    client: LocalClient.resume(saved, saveGame),
    isTurbo: saved.state.config.houseRules.turbo,
    seats: saved.state.players.length,
  };
}
