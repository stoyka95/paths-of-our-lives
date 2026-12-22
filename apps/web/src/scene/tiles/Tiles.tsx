import type { Board } from '@paths/engine';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  InstancedBufferAttribute,
  type InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';
import { Kit } from '../kit/Kit.ts';
import { shared } from '../kit/materials.ts';
import { TILE_HEX } from '../palette.ts';
import { layoutOf, placed } from '../road/layout.ts';
import { ATLAS_COLUMNS, atlasCell, iconAtlas, symbolOf, tileNodes } from './tiles.ts';

const RADIUS = 1.12;
const HEIGHT = 0.07;
const BASE_Y = 0.12;
const STOP_SCALE = 1.22;

const ROUND = 26;

/** Deska bez spodní stěny, tu nikdo neuvidí. */
function disc(bottom: number, top: number, height: number, segments: number, turn = 0) {
  const kit = new Kit({ shadeGround: false });
  kit.at(0, -height / 2, 0, turn, () => {
    kit.cylinder(0, 0, 0, bottom, top, height, segments, '#ffffff');
  });
  return kit.build();
}

const plate = disc(RADIUS, RADIUS, HEIGHT, ROUND);
const rim = disc(RADIUS + 0.2, RADIUS + 0.13, HEIGHT * 0.7, ROUND);
const stopPlate = disc(RADIUS, RADIUS, HEIGHT, 8, Math.PI / 8);
const stopRim = disc(RADIUS + 0.2, RADIUS + 0.13, HEIGHT * 0.7, 8, Math.PI / 8);

/** Materiál, který desku zvětšuje podle vzdálenosti kamery. */
function plateLike(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlate = shared.uPlate;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPlate;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz *= uPlate;');
  };
  return material;
}

const plateMaterial = plateLike(new MeshStandardMaterial({ roughness: 0.6 }));
const rimMaterial = plateLike(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }));
const stopMaterial = plateLike(new MeshStandardMaterial({ color: TILE_HEX.STOP, roughness: 0.6 }));
const helper = new Object3D();
const color = new Color();

/** Desky políček. Ikony míří vždy k severu, protože kamera stojí na jihu. */
export function Tiles({ board }: { board: Board }) {
  const layout = layoutOf(board);
  const nodes = useMemo(() => tileNodes(board), [board]);
  const stops = nodes.filter((node) => node.type === 'STOP');
  const plain = nodes.filter((node) => node.type !== 'STOP');
  const place = (id: string, scale: number, y: number) => {
    const spot = placed(layout, id);
    helper.position.set(spot.x, y, spot.z);
    helper.rotation.set(0, 0, 0);
    helper.scale.set(scale, 1, scale);
    helper.updateMatrix();
    return helper.matrix;
  };

  const symbols = useMemo(
    () => [
      ...nodes.map((node) => ({ node, symbol: symbolOf(node), bonus: false })),
      ...nodes
        .filter((node) => node.bonusKnowledge > 0)
        .map((node) => ({
          node,
          symbol: node.bonusKnowledge === 2 ? ('bonus2' as const) : ('bonus1' as const),
          bonus: true,
        })),
    ],
    [nodes],
  );
  const iconGeometry = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const cells = new Float32Array(symbols.flatMap(({ symbol }) => atlasCell(symbol)));
    geometry.setAttribute('aCell', new InstancedBufferAttribute(cells, 2));
    return geometry;
  }, [symbols]);
  const iconMaterial = useMemo(() => {
    const material = new MeshStandardMaterial({
      map: iconAtlas(),
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uPlate = shared.uPlate;
      shader.vertexShader = shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz *= uPlate;')
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec2 aCell;\nuniform float uPlate;',
        )
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>\nvMapUv = (uv + aCell) / ${ATLAS_COLUMNS.toFixed(1)};`,
        );
    };
    return material;
  }, []);

  const plates = useRef<InstancedMesh>(null);
  const rims = useRef<InstancedMesh>(null);
  const stopPlates = useRef<InstancedMesh>(null);
  const stopRims = useRef<InstancedMesh>(null);
  const icons = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    plain.forEach((node, i) => {
      plates.current?.setMatrixAt(i, place(node.id, 1, BASE_Y + HEIGHT / 2 + 0.02));
      plates.current?.setColorAt(i, color.set(TILE_HEX[node.type]));
      rims.current?.setMatrixAt(i, place(node.id, 1, BASE_Y + HEIGHT / 2 - 0.01));
    });
    stops.forEach((node, i) => {
      stopPlates.current?.setMatrixAt(i, place(node.id, STOP_SCALE, BASE_Y + HEIGHT / 2 + 0.02));
      stopRims.current?.setMatrixAt(i, place(node.id, STOP_SCALE, BASE_Y + HEIGHT / 2 - 0.01));
    });
    symbols.forEach(({ node, bonus }, i) => {
      const spot = placed(layout, node.id);
      const isStop = node.type === 'STOP';
      const size = bonus ? 0.92 : isStop ? 1.9 : 1.55;
      const reach = bonus ? 0.72 : 0;
      helper.position.set(spot.x + reach, BASE_Y + HEIGHT + 0.035, spot.z + reach);
      helper.scale.set(size, 1, size);
      helper.rotation.set(0, 0, 0);
      if (node.bonusKnowledge > 0 && !bonus) {
        helper.position.x -= 0.14;
        helper.position.z -= 0.14;
        helper.scale.setScalar(1.4);
      }
      helper.updateMatrix();
      icons.current?.setMatrixAt(i, helper.matrix);
    });
    for (const mesh of [plates, rims, stopPlates, stopRims, icons]) {
      if (!mesh.current) continue;
      mesh.current.instanceMatrix.needsUpdate = true;
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  });

  return (
    <group>
      <instancedMesh ref={rims} args={[rim, rimMaterial, plain.length]} receiveShadow />
      <instancedMesh ref={plates} args={[plate, plateMaterial, plain.length]} receiveShadow />
      <instancedMesh ref={stopRims} args={[stopRim, rimMaterial, stops.length]} receiveShadow />
      <instancedMesh
        ref={stopPlates}
        args={[stopPlate, stopMaterial, stops.length]}
        receiveShadow
      />
      <instancedMesh
        ref={icons}
        args={[iconGeometry, iconMaterial, symbols.length]}
        receiveShadow
      />
    </group>
  );
}
