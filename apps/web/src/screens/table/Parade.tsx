import type { PlayerColor, VehicleKind } from '@paths/engine';
import { useEffect } from 'react';
import { useStage } from '../../scene/stage/store.ts';
import type { Traffic } from '../../scene/stage/traffic.ts';

export interface ParadeCar {
  key: string | number;
  color: PlayerColor;
  vehicle: VehicleKind;
}

// Rovné místo, kde před auty nestojí lampa ani strom.
const PARADE_NODE = 'COUNTRY:12';

/** Auta hráčů vedle sebe, aby bylo hned vidět, kdo v čem pojede. */
export function Parade({ seats, traffic }: { seats: readonly ParadeCar[]; traffic: Traffic }) {
  useEffect(() => {
    traffic.finish();
    seats.forEach((seat, i) => {
      traffic.park(`p${seat.key}`, i, PARADE_NODE);
    });
    useStage.setState({
      houses: [],
      dice: null,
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
