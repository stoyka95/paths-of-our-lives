import { content } from '@paths/content';
import { boardFor } from '@paths/engine';
import { PLAYER_COLORS } from '@paths/protocol';
import { useEffect, useMemo, useState } from 'react';
import { GameScene } from '../scene/GameScene.tsx';
import { layoutOf } from '../scene/road/layout.ts';
import { SceneReady } from '../scene/SceneReady.tsx';
import { FULLY_GROWN } from '../scene/stage/growth.ts';
import { useStage } from '../scene/stage/store.ts';
import { Traffic } from '../scene/stage/traffic.ts';
import { starterAvatar, starterVehicle } from '../ui/avatars.ts';

const SPOTS = ['COUNTRY:03', 'COUNTRY:07', 'COUNTRY:12', 'COAST:03', 'COAST:07'];

/** Živá mapa za úvodní cedulí; postupně se rozední do plného dne. */
export default function TitleScene() {
  const board = useMemo(() => boardFor(content), []);
  const traffic = useMemo(() => new Traffic(layoutOf(board)), [board]);
  const [isReady, setReady] = useState(false);
  useEffect(() => {
    const cars = SPOTS.map((node, seat) => {
      const id = `title-${seat}`;
      traffic.park(id, seat, node);
      return {
        id,
        seat,
        color: PLAYER_COLORS[seat] ?? 'red',
        vehicle: starterVehicle(seat),
        avatar: starterAvatar(seat),
        passengers: [],
      };
    });
    useStage.setState({
      cars,
      activeIds: [],
      shot: { mode: 'TITLE' },
      progress: 0.3,
      growth: FULLY_GROWN,
    });
  }, [traffic]);
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 transition-opacity duration-700 ${isReady ? '' : 'opacity-0'}`}
    >
      <GameScene board={board} traffic={traffic} seats={4}>
        <SceneReady onReady={() => setReady(true)} />
      </GameScene>
    </div>
  );
}
