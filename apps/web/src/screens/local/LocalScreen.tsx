import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { useEffect, useMemo, useState } from 'react';
import { LocalClient } from '../../client/LocalClient.ts';
import { loadGame, saveGame } from '../../game/savedGame.ts';
import { useText } from '../../i18n/index.ts';
import { layoutOf } from '../../scene/road/layout.ts';
import { useStage } from '../../scene/stage/store.ts';
import { Traffic } from '../../scene/stage/traffic.ts';
import { GameTable } from '../table/GameTable.tsx';
import { Stage } from '../table/Stage.tsx';
import { Lobby, type LobbyRules } from './Lobby.tsx';
import { defaultName, FIRST_SEATS, type LobbySeat, MAX_SEATS, toGame } from './setup.ts';

interface Running {
  client: LocalClient;
  isTurbo: boolean;
  seats: number;
}

const NO_RULES: LobbyRules = {
  teams: false,
  houseRules: { turbo: false, hardEconomy: false, chaos: false, teasing: false },
};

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
          isLocal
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

/** `?seed=` umožní zopakovat partii při zkoušení. */
function seedOf(): string {
  return new URLSearchParams(window.location.search).get('seed') ?? crypto.randomUUID();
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

const PARADE_NODE = 'COUNTRY:08';

/** Auta hráčů vedle sebe, aby bylo hned vidět, kdo v čem pojede. */
function Parade({ seats, traffic }: { seats: readonly LobbySeat[]; traffic: Traffic }) {
  useEffect(() => {
    traffic.finish();
    seats.forEach((seat, i) => {
      traffic.park(`p${seat.key}`, i, PARADE_NODE);
    });
    useStage.setState({
      cars: seats.map(({ key, color, vehicle }, seat) => ({
        id: `p${key}`,
        seat,
        color,
        vehicle,
        passengers: [],
      })),
      shot: { mode: 'TILE', node: PARADE_NODE },
      progress: 0.4,
      activeIds: [],
      targets: [],
    });
  }, [seats, traffic]);
  return null;
}
