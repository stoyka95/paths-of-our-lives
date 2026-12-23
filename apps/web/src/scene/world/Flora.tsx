import { useFrame } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry,
  type Camera,
  Color,
  Frustum,
  type InstancedMesh,
  Matrix4,
  Object3D,
  Sphere,
  Vector3,
} from 'three';
import { leafMaterial, solidMaterial } from '../kit/materials.ts';
import type { Plant } from './city.ts';

/** Tvar rostliny až do dané vzdálenosti od kamery. */
export interface Level {
  build: () => BufferGeometry;
  until: number;
  /** Tvar s větvičkami nebo stébly, které potřebují vlastní materiál. */
  isLeafy?: boolean;
}

interface FloraProps {
  plants: readonly Plant[];
  /** Od nejbližší úrovně po nejvzdálenější. */
  levels: readonly Level[];
  tint: readonly [string, string];
  /** Drobnosti u země stín nevrhají, nebyl by vidět. */
  flat?: boolean;
}

/** O kolik dál za okrajem obrazu se kreslí: nízké slunce vrhá do záběru i stíny zvenku. */
const MARGIN = 9;
/** Po jak dlouhém posunu kamery se výběr přepočítá; menší než rezerva na okraji. */
const STEP = 1.5;
const TURN = 0.9995;

const helper = new Object3D();
const color = new Color();
const other = new Color();
const frustum = new Frustum();
const projection = new Matrix4();
const sphere = new Sphere(new Vector3(), MARGIN);
const facing = new Vector3();

/**
 * Rostliny jednoho druhu. Kreslí jen ty v záběru a vzdálené jednodušším tvarem,
 * proto smí být stromy u silnice podrobné a les přitom velký.
 */
export const Flora = memo(function Flora({ plants, levels, tint, flat = false }: FloraProps) {
  const shapes = useMemo(() => levels.map(({ build }) => build()), [levels]);
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const seen = useRef({ at: new Vector3(Number.POSITIVE_INFINITY), way: new Vector3(), lens: 0 });

  const { matrices, colors } = useMemo(() => {
    const matrices = new Float32Array(plants.length * 16);
    const colors = new Float32Array(plants.length * 3);
    plants.forEach((plant, i) => {
      helper.position.set(plant.x, plant.y, plant.z);
      helper.rotation.y = plant.rotation;
      helper.scale.setScalar(plant.scale);
      helper.updateMatrix();
      helper.matrix.toArray(matrices, i * 16);
      color.set(tint[0]).lerp(other.set(tint[1]), plant.tint);
      color.multiplyScalar(0.92 + plant.tint * 0.13).toArray(colors, i * 3);
    });
    return { matrices, colors };
  }, [plants, tint]);

  useLayoutEffect(() => {
    // Barvy se zakládají předem, jinak by se shader při prvním stromu překládal znovu.
    for (const mesh of meshes.current) {
      mesh?.setColorAt(0, color);
      if (mesh) mesh.count = 0;
    }
    seen.current.at.setScalar(Number.POSITIVE_INFINITY);
  }, []);

  const select = (camera: Camera) => {
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    const counts = levels.map(() => 0);
    plants.forEach((plant, i) => {
      sphere.center.set(plant.x, plant.y + 1.5, plant.z);
      if (!frustum.intersectsSphere(sphere)) return;
      const distance = camera.position.distanceTo(sphere.center);
      const level = levels.findIndex(({ until }) => distance < until);
      const mesh = meshes.current[level];
      if (!mesh?.instanceColor) return;
      const slot = counts[level] ?? 0;
      counts[level] = slot + 1;
      mesh.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), slot * 16);
      mesh.instanceColor.array.set(colors.subarray(i * 3, i * 3 + 3), slot * 3);
    });
    meshes.current.forEach((mesh, level) => {
      if (!mesh?.instanceColor) return;
      mesh.count = counts[level] ?? 0;
      mesh.visible = mesh.count > 0;
      for (const [buffer, size] of [
        [mesh.instanceMatrix, 16],
        [mesh.instanceColor, 3],
      ] as const) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, mesh.count * size);
        buffer.needsUpdate = true;
      }
    });
  };

  useFrame(({ camera }) => {
    camera.getWorldDirection(facing);
    const { at, way, lens } = seen.current;
    const nextLens = camera.projectionMatrix.elements[0] ?? 0;
    const isSame = at.distanceTo(camera.position) < STEP && way.dot(facing) > TURN;
    if (isSame && lens === nextLens) return;
    at.copy(camera.position);
    way.copy(facing);
    seen.current.lens = nextLens;
    camera.updateMatrixWorld();
    select(camera);
  });

  return shapes.map((shape, level) => (
    <instancedMesh
      key={shape.uuid}
      ref={(mesh) => {
        meshes.current[level] = mesh;
      }}
      args={[shape, levels[level]?.isLeafy ? leafMaterial : solidMaterial, plants.length]}
      castShadow={!flat}
      receiveShadow
      // Záběr už hlídá výběr výše.
      frustumCulled={false}
    />
  ));
});
