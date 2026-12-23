import type { Board, NodeType } from '@paths/engine';
import { PLAYER_COLORS } from '@paths/protocol';
import { useMemo } from 'react';
import { GameScene } from '../GameScene.tsx';
import { HOUSE_IDS } from '../houses/model.ts';
import { SceneReady } from '../SceneReady.tsx';
import { sceneClock } from '../stage/clock.ts';
import { FIRST_ROUND } from '../stage/growth.ts';
import type { Quality } from '../stage/quality.ts';
import { type Celebrations, type DiceView, type Landing, useStage } from '../stage/store.ts';
import type { Traffic } from '../stage/traffic.ts';
import { fixtures } from './fixtures.ts';
import { HouseShowroom } from './HouseShowroom.tsx';
import { Overload } from './Overload.tsx';
import { SceneStats } from './SceneStats.tsx';
import { Showroom } from './Showroom.tsx';

/** Které domy ukazuje výstavka: všechny, nebo tři zblízka. */
const HOUSE_ROOMS: Readonly<Record<string, readonly string[]>> = {
  'houses-1': HOUSE_IDS,
  'houses-2': HOUSE_IDS.slice(0, 3),
  'houses-3': HOUSE_IDS.slice(3, 6),
  'houses-4': HOUSE_IDS.slice(6, 9),
  'houses-5': HOUSE_IDS.slice(9),
  'houses-evening': HOUSE_IDS,
};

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
      houses: state.houses,
      shot: state.shot,
      progress: state.progress,
      growth: state.growth,
      activeIds: state.activeIds,
      // ?young: město z prvního kola, kde řada parcel na dům teprve čeká.
      ...(params.has('young') ? { growth: FIRST_ROUND } : {}),
      quality: (params.get('quality') as Quality | null) ?? 'high',
      sharpness: params.has('soft') ? 0.85 : 1,
      isQualityAuto: false,
      dice: diceFrom(params.get('dice')),
      celebrations: celebrationFrom(params.get('party')),
      landings: params.has('land') ? everyLanding(state) : [],
    });
    return state;
  }, []);

  if (!fixture) return <Blank />;
  const name = new URLSearchParams(window.location.search).get('fixture') ?? '';
  const stand = fixture.traffic.layout['COUNTRY:08'];
  const homes = HOUSE_ROOMS[name];
  const isOverloaded = window.location.search.includes('broken-overload');
  return (
    <main className="h-dvh w-dvw">
      <GameScene board={fixture.board} traffic={fixture.traffic} seats={fixture.cars.length}>
        <SceneReady />
        <SceneStats />
        {isOverloaded && <Overload />}
        {stand && name.startsWith('vehicles') && (
          <Showroom x={stand.x + 3.2} z={stand.z} isCrewed={name === 'vehicles-crew'} />
        )}
        {stand && homes && <HouseShowroom x={stand.x + 3.2} z={stand.z} houseIds={homes} />}
      </GameScene>
    </main>
  );
}

const LOUD: readonly NodeType[] = [
  'PAYDAY',
  'ACTION',
  'HOUSE',
  'CAREER',
  'CLINIC',
  'SHELTER',
  'DUEL',
  'LOTTERY',
  'EXPENSE',
  'STOP',
];

/** `land` rozezní políčka před autem najednou, každé jiným druhem; stáří určuje `time`. */
function everyLanding({ board, traffic }: { board: Board; traffic: Traffic }): Landing[] {
  const from = traffic.poseOf('p0', 0);
  if (!from) return [];
  return board.order
    .flatMap((id) => traffic.layout[id] ?? [])
    .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))
    .slice(0, LOUD.length)
    .map(({ x, z }, i) => ({ type: LOUD[i] ?? 'STOP', x, z, at: 0 }));
}

/** `party=hearts` nechá slavit prvního hráče; stáří oslavy určuje `time`. */
function celebrationFrom(kind: string | null): Celebrations | null {
  if (kind !== 'hearts' && kind !== 'confetti') return null;
  return { key: 1, parties: [{ playerId: 'p0', kind }] };
}

/** `dice=teal` čeká na hod, `dice=teal-5-4` ukáže výsledek a `dice=teal-5-4-0.7` let. */
function diceFrom(value: string | null): DiceView | null {
  const [name, first, second, age] = (value ?? '').split('-');
  const color = PLAYER_COLORS.find((candidate) => candidate === name);
  if (!color) return null;
  const values = first && second ? ([Number(first), Number(second)] as const) : null;
  return { key: 'dev', color, values, seed: 3, age: age ? Number(age) : 9 };
}

/** Schválně prázdné plátno: skript na snímky ho musí poznat jako chybu. */
function Blank() {
  window.__sceneReady = true;
  return (
    <main>
      <canvas className="h-dvh w-dvw" />
    </main>
  );
}
