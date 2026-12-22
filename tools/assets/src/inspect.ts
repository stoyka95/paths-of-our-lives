import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { type GltfNode, readGlb } from './glb.ts';

/** Co musí model splnit (DESIGN.md kap. 9). */
export interface Contract {
  size: readonly [x: number, y: number, z: number];
  /** Uzly, které scéna sama hýbe, například kola. */
  anchors: readonly string[];
  tintMaterial?: string | undefined;
  maxTriangles: number;
  scale?: number | undefined;
  rotationY?: number | undefined;
  yOffset?: number | undefined;
}

const TOLERANCE = 0.05;
const MAX_BYTES = 200 * 1024;
const TRIANGLES = 4;
const MESHOPT = ['EXT_meshopt_compression', 'KHR_meshopt_compression'];

export interface Inspection {
  size: [number, number, number];
  triangles: number;
  bytes: number;
  problems: string[];
}

function matrixOf({ matrix, translation, rotation, scale }: GltfNode): Matrix4 {
  if (matrix) return new Matrix4().fromArray(matrix);
  return new Matrix4().compose(
    new Vector3(...(translation ?? [0, 0, 0])),
    new Quaternion(...(rotation ?? [0, 0, 0, 1])),
    new Vector3(...(scale ?? [1, 1, 1])),
  );
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Přečte model a vrátí všechny odchylky najednou, aby se neopravoval po jedné. */
export function inspect(file: Buffer, contract: Contract): Inspection {
  const { gltf } = readGlb(file);
  const { nodes = [], meshes = [], materials = [], accessors = [], images = [] } = gltf;
  const problems: string[] = [];
  const box = new Box3();
  const names = new Set<string>();
  let triangles = 0;

  const visit = (index: number, parent: Matrix4): void => {
    const node = nodes[index];
    if (!node) return;
    if (node.name) names.add(node.name);
    const world = parent.clone().multiply(matrixOf(node));
    for (const { attributes, indices, mode = TRIANGLES } of meshes[node.mesh ?? -1]?.primitives ??
      []) {
      if (mode !== TRIANGLES) problems.push('Plochy musí být samostatné trojúhelníky.');
      const position = accessors[attributes.POSITION ?? -1];
      const count = indices === undefined ? position?.count : accessors[indices]?.count;
      triangles += (count ?? 0) / 3;
      const { min, max } = position ?? {};
      if (!min || !max) problems.push(`Díl ${node.name ?? index} nemá zapsané rozměry.`);
      else {
        const own = new Box3(new Vector3().fromArray(min), new Vector3().fromArray(max));
        box.union(own.applyMatrix4(world));
      }
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  const { scale = 1, rotationY = 0, yOffset = 0 } = contract;
  const root = new Matrix4().compose(
    new Vector3(0, yOffset, 0),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rotationY),
    new Vector3(scale, scale, scale),
  );
  for (const index of gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []) visit(index, root);

  const size = box.isEmpty() ? new Vector3() : box.getSize(new Vector3());
  for (const [i, axis] of (['x', 'y', 'z'] as const).entries()) {
    const wanted = contract.size[i] ?? 0;
    if (Math.abs(size[axis] - wanted) > wanted * TOLERANCE) {
      problems.push(`Rozměr ${axis} je ${round(size[axis])}, má být ${wanted} (odchylka do 5 %).`);
    }
  }
  if (!box.isEmpty()) {
    const center = box.getCenter(new Vector3());
    const isCentered =
      Math.abs(center.x) < size.x * TOLERANCE && Math.abs(center.z) < size.z * TOLERANCE;
    if (!isCentered) problems.push('Střed modelu není v počátku.');
    if (Math.abs(box.min.y) > 0.02) {
      problems.push(`Model nestojí na zemi, spodek je v ${round(box.min.y)}.`);
    }
  }
  for (const anchor of contract.anchors) {
    if (!names.has(anchor)) problems.push(`Chybí kotva ${anchor}.`);
  }
  if (contract.tintMaterial && !materials.some(({ name }) => name === contract.tintMaterial)) {
    problems.push(`Chybí materiál ${contract.tintMaterial}, který se barví podle hráče.`);
  }
  if (triangles > contract.maxTriangles) {
    problems.push(`Má ${triangles} trojúhelníků, limit je ${contract.maxTriangles}.`);
  }
  const isCompressed = gltf.extensionsUsed?.some((name) => MESHOPT.includes(name));
  if (file.length > MAX_BYTES && !isCompressed) {
    problems.push(`Soubor má ${Math.round(file.length / 1024)} KB, nad 200 KB je nutný Meshopt.`);
  }
  if (images.length > 0) {
    problems.push('Obsahuje textury, které hra zatím nenačítá. Barvy patří do vrcholů.');
  }
  return {
    size: [round(size.x), round(size.y), round(size.z)],
    triangles,
    bytes: file.length,
    problems,
  };
}
