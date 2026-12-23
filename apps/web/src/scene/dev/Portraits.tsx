import type { AvatarLook, VehicleKind } from '@paths/engine';
import { AVATAR_LOOKS, VEHICLES as KINDS } from '@paths/protocol';
import { useEffect, useState } from 'react';
import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  type Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { manifest } from '../../assets3d/manifest.ts';
import { Kit } from '../kit/Kit.ts';
import { drawFigure } from '../vehicles/figures.ts';
import { VEHICLES, vehicleGeometry, wheelGeometry } from '../vehicles/vehicles.ts';

/**
 * Ateliér: vyfotí postavy a auta pro rozhraní, kam se Three.js nesmí dostat. Každý obrázek
 * jsou vrstvy pod sebou: díly k přebarvení jsou bílé, poslední vrstva má vše ostatní a odlesky.
 * Obrázky z této stránky ukládá `pnpm portraits`.
 */
export interface Portrait {
  /** Cesta pod `public/portraits` bez přípony. */
  name: string;
  image: string;
}

declare global {
  interface Window {
    __portraits?: Portrait[];
  }
}

interface Subject {
  name: string;
  model: Object3D;
  /** Bílé díly, každý bude mít vlastní vrstvu a barvu. */
  tinted: readonly Mesh[];
  camera: PerspectiveCamera;
  size: readonly [number, number];
}

const OVERSAMPLE = 3;
const BLACK = new Color('#000000');
const WHITE = new Color('#ffffff');
const QUALITY = 0.86;

export default function Portraits() {
  const [portraits, setPortraits] = useState<Portrait[]>([]);
  useEffect(() => {
    void shootAll().then((all) => {
      setPortraits(all);
      window.__portraits = all;
    });
  }, []);
  return (
    <main className="flex flex-wrap gap-2 bg-sky p-4">
      {portraits.map(({ name, image }) => (
        <img key={name} src={image} alt={name} className="h-64 bg-ink-soft" />
      ))}
    </main>
  );
}

async function shootAll(): Promise<Portrait[]> {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  const environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  const portraits: Portrait[] = [];
  const subjects = [
    ...AVATAR_LOOKS.map(personOf),
    ...(await Promise.all(KINDS.map((kind) => carOf(kind)))),
  ];
  for (const subject of subjects) portraits.push(shoot(renderer, environment, subject));
  renderer.dispose();
  return portraits;
}

const matte = (roughness: number, coat = 0) =>
  new MeshPhysicalMaterial({
    vertexColors: true,
    roughness,
    clearcoat: coat,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.75,
  });

function personOf(look: AvatarLook): Subject {
  const kits = { skin: new Kit({ shadeGround: false }), hair: new Kit({ shadeGround: false }) };
  const rest = new Kit({ shadeGround: false });
  drawFigure({ ...kits, rest }, { look, skin: 'light', hair: 'brown' }, FIGURE);
  const [skin, hair] = [
    new Mesh(kits.skin.build(), matte(0.62)),
    new Mesh(kits.hair.build(), matte(0.5, 0.25)),
  ];
  const model = new Group().add(skin, hair, new Mesh(rest.build(), matte(0.55, 0.15)));
  model.rotation.y = Math.PI + 0.3;
  const camera = new PerspectiveCamera(20, 1, 0.1, 50);
  camera.position.set(0, 2.6, 8.6);
  camera.lookAt(0, 2.12, 0);
  return { name: `people/${look}`, model, tinted: [skin, hair], camera, size: [224, 224] };
}

const FIGURE = { size: 10, isDriving: false, isFine: true, isBlank: true } as const;

async function carOf(kind: VehicleKind): Promise<Subject> {
  const { source } = manifest[`vehicle.${kind}`];
  const parts = source.kind === 'glb' ? await fromFile(source.url) : fromKit(kind);
  const model = new Group().add(...parts.all);
  model.rotation.y = Math.PI + 0.62;
  const camera = new PerspectiveCamera(14.4, 1.6, 0.1, 50);
  camera.position.set(0, 1.5, 4.5);
  // Místo nahoře potřebuje ochranný rám teréňáku.
  camera.lookAt(0, 0.36, 0);
  return { name: `cars/${kind}`, model, tinted: parts.tinted, camera, size: [400, 250] };
}

interface CarParts {
  all: Object3D[];
  tinted: Mesh[];
}

async function fromFile(url: string): Promise<CarParts> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const tinted: Mesh[] = [];
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const isBody = (part.material as Material).name === 'Body';
    part.material = isBody ? matte(0.32, 1) : matte(0.45, 0.3);
    if (isBody) tinted.push(part);
  });
  return { all: [scene], tinted };
}

/** Skútr nemá soubor: díly v barvě hráče pozná podle barvy, kterou sám dostal. */
function fromKit(kind: VehicleKind): CarParts {
  const mark = '#12fe34';
  const geometry = vehicleGeometry(kind, mark).toNonIndexed();
  const [painted, plain] = splitByColor(geometry, new Color(mark));
  const body = new Mesh(painted, matte(0.32, 1));
  const wheels = VEHICLES[kind].wheels.map(({ x, z, radius }) => {
    const wheel = new Mesh(wheelGeometry(radius), matte(0.6));
    wheel.position.set(x, radius, z);
    return wheel;
  });
  return { all: [body, new Mesh(plain, matte(0.45, 0.3)), ...wheels], tinted: [body] };
}

function splitByColor(source: BufferGeometry, mark: Color): [BufferGeometry, BufferGeometry] {
  const colors = source.getAttribute('color');
  const isMarked = (i: number) =>
    Math.abs(colors.getX(i) - mark.r) + Math.abs(colors.getY(i) - mark.g) < 0.02;
  const pick = (wanted: boolean): BufferGeometry => {
    const vertices = Array.from({ length: colors.count }, (_, i) => i).filter(
      (i) => isMarked(i - (i % 3)) === wanted,
    );
    const geometry = source.clone();
    for (const name of ['position', 'normal', 'color']) {
      const from = source.getAttribute(name);
      geometry.setAttribute(
        name,
        new Float32BufferAttribute(
          vertices.flatMap((i) =>
            wanted && name === 'color' ? [1, 1, 1] : [from.getX(i), from.getY(i), from.getZ(i)],
          ),
          3,
        ),
      );
    }
    geometry.deleteAttribute('aEffect');
    return geometry;
  };
  return [pick(true), pick(false)];
}

function shoot(
  renderer: WebGLRenderer,
  environment: Scene['environment'],
  { name, model, tinted, camera, size: [width, height] }: Subject,
): Portrait {
  const scene = new Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.32;
  const key = new DirectionalLight('#fff1dc', 2.1);
  key.position.set(-4, 7, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  const rim = new DirectionalLight('#cfe4ff', 1.3);
  rim.position.set(5, 5, -5);
  scene.add(model, key, rim, new HemisphereLight('#f3f8ff', '#a89e92', 0.85));
  const meshes: Mesh[] = [];
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.castShadow = true;
    part.receiveShadow = true;
    meshes.push(part);
  });
  renderer.setSize(width * OVERSAMPLE, height * OVERSAMPLE, false);

  /** Vyfotí jen vybrané díly; ostatní je zakrývají, ale samy vidět nejsou. */
  const expose = (shown: (mesh: Mesh) => boolean): Pixels => {
    for (const mesh of meshes) {
      (mesh.material as MeshPhysicalMaterial).colorWrite = shown(mesh);
      // Zákryt se musí zapsat dřív než to, co zakrývá.
      mesh.renderOrder = shown(mesh) ? 1 : 0;
    }
    renderer.render(scene, camera);
    return develop(renderer.domElement, width, height);
  };
  const paint = (mesh: Mesh, color: Color) =>
    (mesh.material as MeshPhysicalMaterial).color.copy(color);

  const overlay = expose((mesh) => !tinted.includes(mesh));
  const layers = tinted.map((mesh) => {
    const lit = expose((other) => other === mesh);
    // Černý díl odráží jen světla: odlesky patří navrch, barva je překrýt nesmí.
    paint(mesh, BLACK);
    const shine = expose((other) => other === mesh);
    paint(mesh, WHITE);
    return separate(lit, shine, overlay);
  });
  return { name, image: stack([...layers, overlay], width, height) };
}

type Pixels = Float32Array;

/** Zmenší snímek na výslednou velikost; barvy vrací vynásobené průhledností. */
function develop(source: HTMLCanvasElement, width: number, height: number): Pixels {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Chybí 2D kontext.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  const pixels = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = (data[i + 3] ?? 0) / 255;
    for (let c = 0; c < 3; c++) pixels[i + c] = ((data[i + c] ?? 0) / 255) * alpha;
    pixels[i + 3] = alpha;
  }
  return pixels;
}

/** Rozdělí osvětlený bílý díl na stínování, které se násobí barvou, a bílé odlesky navrch. */
function separate(lit: Pixels, shine: Pixels, overlay: Pixels): Pixels {
  const layer = new Float32Array(lit.length);
  for (let i = 0; i < lit.length; i += 4) {
    const alpha = lit[i + 3] ?? 0;
    let gloss = 0;
    for (let c = 0; c < 3; c++) {
      layer[i + c] = lit[i + c] ?? 0;
      gloss += (shine[i + c] ?? 0) / 3;
    }
    layer[i + 3] = alpha;
    const strength = gloss * 0.55;
    for (let c = 0; c < 4; c++) overlay[i + c] = (overlay[i + c] ?? 0) + strength;
  }
  return layer;
}

/** Vrstvy pod sebou v jednom souboru, aby se obrázek stáhl najednou. */
function stack(layers: readonly Pixels[], width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height * layers.length;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Chybí 2D kontext.');
  layers.forEach((pixels, row) => {
    const image = context.createImageData(width, height);
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = Math.min(1, pixels[i + 3] ?? 0);
      for (let c = 0; c < 3; c++) {
        image.data[i + c] = alpha > 0 ? Math.min(255, ((pixels[i + c] ?? 0) / alpha) * 255) : 0;
      }
      image.data[i + 3] = alpha * 255;
    }
    context.putImageData(image, 0, row * height);
  });
  return canvas.toDataURL('image/webp', QUALITY);
}
