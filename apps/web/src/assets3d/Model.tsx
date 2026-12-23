import { useEffect, useMemo, useState } from 'react';
import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { surfaceCode } from '../scene/kit/Kit.ts';
import { solidMaterial } from '../scene/kit/materials.ts';
import { CAR_LIGHTS } from '../scene/palette.ts';
import { type AssetId, type AssetSpec, manifest } from './manifest.ts';

interface ModelProps {
  id: AssetId;
  tint: string;
  /** Jiný záznam než v manifestu, jen pro testy a kontrolu modelů. */
  spec?: AssetSpec;
  onReady?: (model: Object3D) => void;
}

/**
 * Ukáže hned procedurální model a soubor `.glb` ho nahradí, až se načte.
 * Když se načíst nepodaří, hra pokračuje s náhradou.
 */
export function Model({ id, tint, spec = manifest[id], onReady }: ModelProps) {
  const fallback = useMemo(() => spec.build({ tint }), [spec, tint]);
  const [loaded, setLoaded] = useState<Object3D | null>(null);

  useEffect(() => {
    setLoaded(null);
    if (spec.source.kind !== 'glb') return;
    let cancelled = false;
    modelOrFallback(spec, tint).then((model) => {
      if (!cancelled) setLoaded(model);
    });
    return () => {
      cancelled = true;
    };
  }, [spec, tint]);

  const model = loaded ?? fallback;
  useEffect(() => onReady?.(model), [model, onReady]);
  return <primitive object={model} />;
}

/** Hra se nikdy nezastaví kvůli modelu: vadný soubor nahradí procedurální verze. */
export async function modelOrFallback(spec: AssetSpec, tint: string): Promise<Object3D> {
  try {
    return await loadModel(spec, tint);
  } catch (error) {
    console.warn('Model se nenačetl, zůstává náhrada.', error);
    return spec.build({ tint });
  }
}

async function loadModel(spec: AssetSpec, tint: string): Promise<Object3D> {
  if (spec.source.kind !== 'glb') return spec.build({ tint });
  const { url, scale = 1, rotationY = 0, yOffset = 0 } = spec.source;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  scene.scale.setScalar(scale);
  scene.rotation.y = rotationY;
  scene.position.y = yOffset;
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.receiveShadow = true;
    const { material } = part;
    const isBody = material instanceof MeshStandardMaterial && material.name === spec.tintMaterial;
    // Kola a doplňky mají stín schovaný pod karoserií, kreslit ho je zbytečné.
    part.castShadow = isBody || !spec.tintMaterial;
    // Model dostane stejný materiál jako svět: má lak s odrazem a nic dalšího se nepřekládá.
    part.geometry = dressed(part.geometry, isBody ? new Color(tint) : null);
    part.material = solidMaterial;
  });
  return scene;
}

const GLOSS = surfaceCode('gloss');
const LAMP = surfaceCode('lamp');
const LIGHTS = Object.values(CAR_LIGHTS).map((hex) => new Color(hex));

/** Doplní barvu a druh povrchu, které v souboru nejsou. */
function dressed(source: BufferGeometry, tint: Color | null): BufferGeometry {
  const geometry = source.clone();
  const { count } = geometry.getAttribute('position');
  const painted = geometry.hasAttribute('color') ? geometry.getAttribute('color') : null;
  const colors = new Float32Array(count * 3);
  const effects = new Float32Array(count * 3);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    if (painted) color.setRGB(painted.getX(i), painted.getY(i), painted.getZ(i));
    else color.set(WHITE);
    const isLight = tint === null && LIGHTS.some((light) => isSame(light, color));
    if (tint) color.multiply(tint);
    colors.set([color.r, color.g, color.b], i * 3);
    effects[i * 3 + 2] = isLight ? LAMP : tint ? GLOSS : 0;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aEffect', new Float32BufferAttribute(effects, 3));
  return geometry;
}

const WHITE = '#ffffff';
/** Barvy v souboru jsou zaokrouhlené na 8 bitů. */
const CLOSE = 0.012;
const isSame = (a: Color, b: Color) =>
  Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < CLOSE * 3;
