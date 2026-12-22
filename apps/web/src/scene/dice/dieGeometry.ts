import { type BufferGeometry, CircleGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PIPS } from '../../ui/pips.ts';
import { FACES } from './throw.ts';

const STEP = 0.24;
const PIP_RADIUS = 0.088;
const FRONT = new Vector3(0, 0, 1);

export const bodyGeometry = (): BufferGeometry => new RoundedBoxGeometry(1, 1, 1, 5, 0.15);

/** Všechna oka jako jedna geometrie těsně nad stěnami. */
export function pipGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const [value, normal] of Object.entries(FACES)) {
    const turn = new Matrix4().makeRotationFromQuaternion(
      new Quaternion().setFromUnitVectors(FRONT, normal),
    );
    for (const [column, row] of PIPS[Number(value)] ?? []) {
      const radius = value === '1' ? PIP_RADIUS * 1.5 : PIP_RADIUS;
      const pip = new CircleGeometry(radius, 20);
      pip.translate(column * STEP, row * STEP, 0.502);
      parts.push(pip.applyMatrix4(turn));
    }
  }
  return mergeGeometries(parts);
}
