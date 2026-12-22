import type { BufferGeometry } from 'three';

/** Z formátu glTF jen to, co kontrola a zápis potřebují. */
export interface Gltf {
  asset: { version: string; generator?: string; copyright?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: { name?: string; primitives: GltfPrimitive[] }[];
  materials?: { name?: string; [key: string]: unknown }[];
  accessors?: GltfAccessor[];
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; target?: number }[];
  buffers?: { byteLength: number; uri?: string }[];
  images?: { mimeType?: string; bufferView?: number; uri?: string }[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
}

export interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
  matrix?: number[];
}

interface GltfPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
}

interface GltfAccessor {
  bufferView?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: string;
  min?: number[];
  max?: number[];
}

const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;
const TYPES = { byte: 5120, ubyte: 5121, ushort: 5123, float: 5126 } as const;
const VERTEX_TARGET = 34962;
const INDEX_TARGET = 34963;

export function readGlb(file: Buffer): { gltf: Gltf; binary: Buffer } {
  if (file.length < 20 || file.readUInt32LE(0) !== MAGIC) throw new Error('Soubor není GLB.');
  const jsonLength = file.readUInt32LE(12);
  if (file.readUInt32LE(16) !== JSON_CHUNK) throw new Error('GLB nezačíná popisem JSON.');
  const gltf: Gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  const start = 20 + jsonLength;
  const hasBinary = file.length > start + 8 && file.readUInt32LE(start + 4) === BINARY_CHUNK;
  return { gltf, binary: hasBinary ? file.subarray(start + 8) : Buffer.alloc(0) };
}

const padded = (data: Buffer, fill: number): Buffer =>
  Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4, fill)]);

export function writeGlb(gltf: Gltf, binary: Buffer): Buffer {
  const json = padded(Buffer.from(JSON.stringify(gltf)), 0x20);
  const data = padded(binary, 0);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(MAGIC, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + data.length, 8);
  header.writeUInt32LE(json.length, 12);
  header.writeUInt32LE(JSON_CHUNK, 16);
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(data.length, 0);
  middle.writeUInt32LE(BINARY_CHUNK, 4);
  return Buffer.concat([header, json, middle, data]);
}

export interface Part {
  geometry: BufferGeometry;
  material: string;
}

/** Skládá soubor z geometrií; normály a barvy zmenší na bajty, na pohled je to totéž. */
export class GlbWriter {
  private readonly chunks: Buffer[] = [];
  private readonly gltf: Required<
    Pick<Gltf, 'nodes' | 'meshes' | 'materials' | 'accessors' | 'bufferViews'>
  > = { nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [] };
  private offset = 0;

  material(name: string, roughness: number, metalness = 0): void {
    this.gltf.materials.push({
      name,
      pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        roughnessFactor: roughness,
        metallicFactor: metalness,
      },
    });
  }

  mesh(name: string, parts: readonly Part[]): number {
    const primitives = parts.map(({ geometry, material }) => ({
      attributes: {
        POSITION: this.floats(geometry),
        NORMAL: this.bytes(geometry, 'normal', TYPES.byte, 127),
        COLOR_0: this.bytes(geometry, 'color', TYPES.ubyte, 255),
      },
      indices: this.indices(geometry),
      material: this.gltf.materials.findIndex((known) => known.name === material),
    }));
    return this.gltf.meshes.push({ name, primitives }) - 1;
  }

  /** `isTurned` otočí díl čelem vzad, například levá kola lícem ven. */
  node(name: string, mesh: number, translation?: [number, number, number], isTurned = false): void {
    this.gltf.nodes.push({
      name,
      mesh,
      ...(translation ? { translation } : {}),
      ...(isTurned ? { rotation: [0, 1, 0, 0] } : {}),
    });
  }

  build(copyright: string): Buffer {
    const binary = Buffer.concat(this.chunks);
    return writeGlb(
      {
        asset: { version: '2.0', generator: 'tools/assets', copyright },
        extensionsUsed: ['KHR_mesh_quantization'],
        extensionsRequired: ['KHR_mesh_quantization'],
        scene: 0,
        scenes: [{ nodes: this.gltf.nodes.map((_, i) => i) }],
        ...this.gltf,
        buffers: [{ byteLength: binary.length }],
      },
      binary,
    );
  }

  private view(data: Buffer, target: number): number {
    const chunk = padded(data, 0);
    this.gltf.bufferViews.push({
      buffer: 0,
      byteOffset: this.offset,
      byteLength: data.length,
      target,
    });
    this.chunks.push(chunk);
    this.offset += chunk.length;
    return this.gltf.bufferViews.length - 1;
  }

  private floats(geometry: BufferGeometry): number {
    const position = geometry.getAttribute('position');
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) throw new Error('Prázdná geometrie.');
    const data = Buffer.alloc(position.count * 12);
    for (let i = 0; i < position.count * 3; i++) data.writeFloatLE(position.array[i] ?? 0, i * 4);
    return this.accessor({
      bufferView: this.view(data, VERTEX_TARGET),
      componentType: TYPES.float,
      count: position.count,
      type: 'VEC3',
      min: box.min.toArray(),
      max: box.max.toArray(),
    });
  }

  /** Trojice bajtů doplněná na čtyři, jak žádá zarovnání vrcholů. */
  private bytes(geometry: BufferGeometry, name: string, type: number, scale: number): number {
    const values = geometry.getAttribute(name);
    const isColor = type === TYPES.ubyte;
    const data = Buffer.alloc(values.count * 4);
    for (let i = 0; i < values.count; i++) {
      for (const [axis, value] of [values.getX(i), values.getY(i), values.getZ(i)].entries()) {
        const whole = Math.round(Math.max(isColor ? 0 : -1, Math.min(1, value)) * scale);
        if (isColor) data.writeUInt8(whole, i * 4 + axis);
        else data.writeInt8(whole, i * 4 + axis);
      }
      if (isColor) data.writeUInt8(255, i * 4 + 3);
    }
    const view = this.view(data, VERTEX_TARGET);
    const info = this.gltf.bufferViews[view];
    if (info) Object.assign(info, { byteStride: 4 });
    return this.accessor({
      bufferView: view,
      componentType: type,
      normalized: true,
      count: values.count,
      type: isColor ? 'VEC4' : 'VEC3',
    });
  }

  private indices(geometry: BufferGeometry): number {
    const { index } = geometry;
    if (!index) throw new Error('Geometrie nemá indexy.');
    const data = Buffer.alloc(index.count * 2);
    for (let i = 0; i < index.count; i++) data.writeUInt16LE(index.getX(i), i * 2);
    return this.accessor({
      bufferView: this.view(data, INDEX_TARGET),
      componentType: TYPES.ushort,
      count: index.count,
      type: 'SCALAR',
    });
  }

  private accessor(accessor: GltfAccessor): number {
    return this.gltf.accessors.push(accessor) - 1;
  }
}
