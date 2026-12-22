import type { VehicleKind } from '@paths/engine';
import { Group, Mesh, type Object3D } from 'three';
import { solidMaterial } from '../scene/kit/materials.ts';
import { VEHICLES, vehicleGeometry, wheelGeometry } from '../scene/vehicles/vehicles.ts';

export type AssetId = `vehicle.${VehicleKind}`;

export interface ProceduralParams {
  /** Barva hráče pro materiál nebo díl `Body`. */
  tint: string;
}

export type AssetSource =
  | { kind: 'procedural' }
  | { kind: 'glb'; url: string; scale?: number; rotationY?: number; yOffset?: number };

export interface AssetSpec {
  source: AssetSource;
  /** Záloha pro chybějící nebo rozbitý soubor `.glb`, proto ji má každý model. */
  build: (params: ProceduralParams) => Object3D;
  /** Závazný obal; skript `pnpm assets:check` ho ověřuje. */
  size: readonly [x: number, y: number, z: number];
  /** Materiál v `.glb`, který se přebarví barvou hráče. */
  tintMaterial?: string;
}

const vehicle = (kind: VehicleKind, height: number): AssetSpec => ({
  source: { kind: 'procedural' },
  size: [0.76, height, 1.32],
  tintMaterial: 'Body',
  build: ({ tint }) => {
    const group = new Group();
    const body = new Mesh(vehicleGeometry(kind, tint), solidMaterial);
    body.name = 'Body';
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    for (const wheel of VEHICLES[kind].wheels) {
      const mesh = new Mesh(wheelGeometry(wheel.radius), solidMaterial);
      mesh.name = wheel.name;
      mesh.position.set(wheel.x, wheel.radius, wheel.z);
      group.add(mesh);
    }
    return group;
  },
});

/** Jediné místo, kde se mění zdroj modelu (DESIGN.md kap. 9). */
export const manifest: Readonly<Record<AssetId, AssetSpec>> = {
  'vehicle.ev': vehicle('ev', 0.6),
  'vehicle.wagon': vehicle('wagon', 0.64),
  'vehicle.van': vehicle('van', 0.7),
  'vehicle.coupe': {
    ...vehicle('coupe', 0.5),
    source: { kind: 'glb', url: '/models/vehicles/coupe.glb' },
  },
  'vehicle.scooter': vehicle('scooter', 0.62),
};
