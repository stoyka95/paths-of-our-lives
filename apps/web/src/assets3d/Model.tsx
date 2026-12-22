import { useEffect, useMemo, useState } from 'react';
import { Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';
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
    if (isBody) {
      const tinted = material.clone();
      tinted.color = new Color(tint);
      part.material = tinted;
    }
  });
  return scene;
}
