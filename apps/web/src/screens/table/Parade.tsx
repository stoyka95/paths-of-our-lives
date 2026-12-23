import type { Avatar, PlayerColor, VehicleKind } from '@paths/engine';
import { useEffect } from 'react';
import { useStage } from '../../scene/stage/store.ts';
import type { Traffic } from '../../scene/stage/traffic.ts';

export interface ParadeCar {
  key: string | number;
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
}

// Rovné místo, kde před auty nestojí lampa ani strom.
const PARADE_NODE = 'COUNTRY:12';
const ASIDE_NODE = 'COUNTRY:08';

interface ParadeProps {
  seats: readonly ParadeCar[];
  /** Klíč auta, na které se scéna dívá zblízka, protože si hráč vybírá vzhled. */
  focus?: string | number | null;
  traffic: Traffic;
}

/** Auta hráčů vedle sebe, aby bylo hned vidět, kdo v čem pojede. */
export function Parade({ seats, focus = null, traffic }: ParadeProps) {
  useEffect(() => {
    traffic.finish();
    seats.forEach((seat, i) => {
      // Vybírá-li si někdo vzhled, stojí na svém místě sám a ostatní mu ho nezakrývají.
      const isAside = focus !== null && seat.key !== focus;
      traffic.park(`p${seat.key}`, i, isAside ? ASIDE_NODE : PARADE_NODE);
    });
    useStage.setState({
      houses: [],
      dice: null,
      cars: seats.map(({ key, color, vehicle, avatar }, seat) => ({
        id: `p${key}`,
        seat,
        color,
        vehicle,
        avatar,
        passengers: [],
      })),
      shot:
        focus === null
          ? { mode: 'TILE', node: PARADE_NODE }
          : { mode: 'SHOWCASE', playerId: `p${focus}` },
      progress: 0.4,
      activeIds: [],
      targets: [],
    });
  }, [seats, focus, traffic]);
  return null;
}
