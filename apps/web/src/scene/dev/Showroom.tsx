import type { PlayerColor, VehicleKind } from '@paths/engine';
import { Fragment, useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { Model } from '../../assets3d/Model.tsx';
import { type AssetSpec, manifest } from '../../assets3d/manifest.ts';
import { solidMaterial } from '../kit/materials.ts';
import { PLAYER_HEX } from '../palette.ts';
import type { Passenger } from '../stage/store.ts';
import { crewGeometry } from '../vehicles/vehicles.ts';

const KINDS: readonly VehicleKind[] = ['ev', 'wagon', 'van', 'coupe', 'scooter'];
const FULL: readonly Passenger[] = ['PARTNER', 'CHILD', 'CHILD', 'CHILD', 'dog', 'cat', 'parrot'];

/** Soubor schválně neexistuje: na snímku musí být vidět náhradní model. */
const MISSING: AssetSpec = {
  ...manifest['vehicle.ev'],
  source: { kind: 'glb', url: '/models/vehicles/neexistuje.glb' },
};

/** Všechna vozidla ve všech barvách, vlevo prázdná, vpravo plná. */
export function Showroom({ x, z }: { x: number; z: number }) {
  const floor = useMemo(() => new PlaneGeometry(60, 40), []);
  const colors = Object.keys(PLAYER_HEX) as PlayerColor[];
  return (
    <group position={[x, 2.5, z]}>
      <mesh geometry={floor} rotation-x={-Math.PI / 2} receiveShadow>
        <meshLambertMaterial color="#cfd6d2" />
      </mesh>
      {KINDS.map((kind, column) =>
        colors.map((color, row) => (
          <Fragment key={`${kind}-${color}`}>
            <Exhibit kind={kind} color={color} row={row} column={column} crew={[]} />
            <Exhibit kind={kind} color={color} row={row} column={column + 5.4} crew={FULL} />
          </Fragment>
        )),
      )}
    </group>
  );
}

interface ExhibitProps {
  kind: VehicleKind;
  color: PlayerColor;
  row: number;
  column: number;
  crew: readonly Passenger[];
}

function Exhibit({ kind, color, row, column, crew }: ExhibitProps) {
  const geometry = useMemo(() => crewGeometry(kind, row, crew), [kind, row, crew]);
  const isMissing = kind === 'ev' && row === 0;
  return (
    <group position={[(column - 4.7) * 1.35, 0, (row - 3.5) * 1.55]} rotation-y={-2.5}>
      <Model
        id={`vehicle.${kind}`}
        tint={PLAYER_HEX[color]}
        {...(isMissing ? { spec: MISSING } : {})}
      />
      <mesh geometry={geometry} material={solidMaterial} castShadow />
    </group>
  );
}
