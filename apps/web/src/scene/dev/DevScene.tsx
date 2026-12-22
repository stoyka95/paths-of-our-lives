import { useMemo } from 'react';
import { GameScene } from '../GameScene.tsx';
import { SceneReady } from '../SceneReady.tsx';
import { sceneClock } from '../stage/clock.ts';
import type { Quality } from '../stage/quality.ts';
import { useStage } from '../stage/store.ts';
import { fixtures } from './fixtures.ts';
import { Overload } from './Overload.tsx';
import { SceneStats } from './SceneStats.tsx';
import { Showroom } from './Showroom.tsx';

/** Pevné stavy scény pro snímky: /dev/scene?fixture=<název>&time=<sekundy>&quality=<úroveň>. */
export default function DevScene() {
  const fixture = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get('fixture') ?? 'overview-8';
    if (name === 'broken-blank') return null;
    if (name === 'broken-console') console.error('Schválně vyvolaná chyba pro ověření snímků.');
    const build = fixtures[name] ?? fixtures['overview-8'];
    if (!build) throw new Error(`Neznámý scénář: ${name}`);
    const time = params.get('time');
    sceneClock.frozen = time === null ? null : Number(time);
    const state = build();
    useStage.setState({
      cars: state.cars,
      shot: state.shot,
      progress: state.progress,
      activeIds: state.activeIds,
      quality: (params.get('quality') as Quality | null) ?? 'high',
      isQualityAuto: false,
    });
    return state;
  }, []);

  if (!fixture) return <Blank />;
  const isShowroom = window.location.search.includes('fixture=vehicles');
  const stand = isShowroom ? fixture.traffic.layout['COUNTRY:08'] : undefined;
  const isOverloaded = window.location.search.includes('broken-overload');
  return (
    <div className="h-dvh w-dvw">
      <GameScene board={fixture.board} traffic={fixture.traffic} seats={fixture.cars.length}>
        <SceneReady />
        <SceneStats />
        {isOverloaded && <Overload />}
        {stand && <Showroom x={stand.x + 3.2} z={stand.z} />}
      </GameScene>
    </div>
  );
}

/** Schválně prázdné plátno: skript na snímky ho musí poznat jako chybu. */
function Blank() {
  window.__sceneReady = true;
  return <canvas className="h-dvh w-dvw" />;
}
