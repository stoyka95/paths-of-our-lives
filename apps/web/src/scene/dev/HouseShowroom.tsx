import type { PlayerColor, Renovation } from '@paths/engine';
import { useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { flagGeometry } from '../houses/flag.ts';
import { houseGeometry, houseModel } from '../houses/model.ts';
import { castSolids } from '../kit/Kit.ts';
import { solidMaterial } from '../kit/materials.ts';
import { PLAYER_HEX } from '../palette.ts';

const STATES: readonly (Renovation | null)[] = [null, 'SOLAR', 'GARDEN', 'LIBRARY'];
const COLORS = Object.keys(PLAYER_HEX) as PlayerColor[];
const CELL = { w: 9.4, d: 9.2 } as const;
/** Kolik jednotek se vejde do záběru políčka. */
const VIEW = { w: 18.2, d: 15.5 } as const;
/** Přední řada je kameře blíž; menší měřítko vyrovná perspektivu, aby se vešly všechny stavy. */
const FRONT_SCALE = 0.56;

interface HouseShowroomProps {
  x: number;
  z: number;
  houseIds: readonly string[];
}

/** Každý dům ve čtyřech stavech vedle sebe: bez renovace, panely, zahrada, pracovna. */
export function HouseShowroom({ x, z, houseIds }: HouseShowroomProps) {
  const floor = useMemo(() => new PlaneGeometry(80, 60), []);
  const perRow = houseIds.length > 4 ? 2 : 1;
  const rows = Math.ceil(houseIds.length / perRow);
  const columns = perRow * STATES.length;
  const scale = Math.min(VIEW.w / (columns * CELL.w), VIEW.d / (rows * CELL.d));
  const sizes = Array.from(
    { length: rows },
    (_, row) => 1 - (1 - FRONT_SCALE) * (row / Math.max(1, rows - 1)),
  );
  const depth = sizes.reduce((sum, size) => sum + size * CELL.d, 0);
  const rowZ = (row: number) =>
    sizes.slice(0, row).reduce((sum, size) => sum + size * CELL.d, 0) +
    ((sizes[row] ?? 1) * CELL.d - depth) / 2;
  return (
    <group position={[x, 2.5, z]}>
      <mesh geometry={floor} rotation-x={-Math.PI / 2} receiveShadow>
        <meshLambertMaterial color="#b9d6a4" />
      </mesh>
      <group scale={scale}>
        {houseIds.flatMap((houseId, i) =>
          STATES.map((renovation, state) => {
            const column = (i % perRow) * STATES.length + state;
            const row = Math.floor(i / perRow);
            const color = COLORS[(i + state) % COLORS.length] ?? 'red';
            return (
              <Exhibit
                key={`${houseId}-${renovation}`}
                houseId={houseId}
                renovation={renovation}
                color={color}
                size={sizes[row] ?? 1}
                x={(column - (columns - 1) / 2) * CELL.w * (sizes[row] ?? 1)}
                z={rowZ(row)}
              />
            );
          }),
        )}
      </group>
    </group>
  );
}

interface ExhibitProps {
  houseId: string;
  renovation: Renovation | null;
  color: PlayerColor;
  size: number;
  x: number;
  z: number;
}

function Exhibit({ houseId, renovation, color, size, x, z }: ExhibitProps) {
  const geometry = houseGeometry({
    houseId,
    color,
    renovations: renovation ? [renovation] : [],
    rotation: 0,
  });
  const [flagX, flagZ] = houseModel(houseId).flag;
  return (
    <group position={[x, 0, z]} scale={size}>
      <mesh geometry={geometry} material={solidMaterial} {...castSolids} receiveShadow />
      <mesh
        geometry={flagGeometry([{ color, seat: COLORS.indexOf(color) }])}
        material={solidMaterial}
        position={[flagX, 0, flagZ]}
        castShadow
      />
    </group>
  );
}
