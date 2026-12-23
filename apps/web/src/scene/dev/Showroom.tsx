import type { PlayerColor, VehicleKind } from '@paths/engine';
import { VEHICLES } from '@paths/protocol';
import { useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { Model } from '../../assets3d/Model.tsx';
import { type AssetSpec, manifest } from '../../assets3d/manifest.ts';
import { starterAvatar } from '../../ui/avatars.ts';
import { solidMaterial } from '../kit/materials.ts';
import { PLAYER_HEX } from '../palette.ts';
import type { Passenger } from '../stage/store.ts';
import { crewGeometry } from '../vehicles/vehicles.ts';

const FULL: readonly Passenger[] = ['PARTNER', 'CHILD', 'CHILD', 'CHILD', 'dog', 'cat', 'parrot'];

/** Soubor schválně neexistuje: na snímku musí být vidět náhradní model. */
const MISSING: AssetSpec = {
  ...manifest['vehicle.ev'],
  source: { kind: 'glb', url: '/models/vehicles/neexistuje.glb' },
};

const COLUMNS = 6;
const STEP = { x: 1.5, z: 1.95 } as const;
/** Auta jsou zvětšená, aby na snímku byly vidět i spáry a průniky. */
const SCALE = 1.46;
/** Šikmo zepředu a šikmo zezadu. */
const TURNS = [-2.5, 0.64] as const;
const COLORS = Object.keys(PLAYER_HEX) as PlayerColor[];

/**
 * Všechna vozidla zblízka: v zadních dvou řadách zepředu, v předních zezadu. `isCrewed`
 * říká, která polovina veze plnou posádku; druhá je prázdná.
 */
export function Showroom({ x, z, isCrewed }: { x: number; z: number; isCrewed: boolean }) {
  const floor = useMemo(() => new PlaneGeometry(60, 40), []);
  const rows = VEHICLES.length / COLUMNS;
  return (
    <group position={[x, 2.5, z]}>
      <mesh geometry={floor} rotation-x={-Math.PI / 2} receiveShadow>
        <meshLambertMaterial color="#cfd6d2" />
      </mesh>
      <group scale={SCALE}>
        {TURNS.map((turn, half) =>
          VEHICLES.map((kind, i) => (
            <Exhibit
              key={`${kind}-${turn}`}
              kind={kind}
              // Každé auto je na snímku ve dvou barvách, dohromady v celé nabídce.
              color={COLORS[(i + half * VEHICLES.length) % COLORS.length] ?? 'red'}
              seat={i}
              row={Math.floor(i / COLUMNS) + half * rows}
              column={i % COLUMNS}
              turn={turn}
              crew={(half === 1) === isCrewed ? [] : FULL}
            />
          )),
        )}
        <Exhibit
          kind="ev"
          color="red"
          seat={0}
          row={0}
          column={COLUMNS}
          turn={TURNS[0]}
          crew={[]}
          spec={MISSING}
        />
      </group>
    </group>
  );
}

interface ExhibitProps {
  kind: VehicleKind;
  color: PlayerColor;
  seat: number;
  row: number;
  column: number;
  turn: number;
  crew: readonly Passenger[];
  spec?: AssetSpec;
}

function Exhibit({ kind, color, seat, row, column, turn, crew, spec }: ExhibitProps) {
  const geometry = useMemo(
    () => crewGeometry(kind, seat, starterAvatar(seat), crew),
    [kind, seat, crew],
  );
  return (
    <group
      position={[(column - (COLUMNS - 1) / 2) * STEP.x, 0, (row - 1.3) * STEP.z]}
      rotation-y={turn}
    >
      <Model id={`vehicle.${kind}`} tint={PLAYER_HEX[color]} {...(spec ? { spec } : {})} />
      <mesh geometry={geometry} material={solidMaterial} castShadow />
    </group>
  );
}
