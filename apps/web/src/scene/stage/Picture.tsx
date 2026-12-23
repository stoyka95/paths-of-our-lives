import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, SMAA, Vignette } from '@react-three/postprocessing';
import type { EffectComposer as Composer } from 'postprocessing';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  type Camera,
  CustomToneMapping,
  Material,
  Mesh,
  NoToneMapping,
  PlaneGeometry,
  Scene,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import '../kit/grade.ts';
import { bakeSurfaces } from '../kit/surfaces.ts';
import { Grade } from './Grade.tsx';

/** Do té doby se zvolí kvalita, připojí efekty a na místo se postaví auta. */
const FRAMES_FIRST = 3;
/** Mapa se připojí najednou, stačí nechat rozběhnout auta. */
const FRAMES_NEXT = 1;

interface PictureProps {
  hasEffects: boolean;
  /** Mapa už stojí; do té doby jsou ve scéně jen vzorky materiálů. */
  hasTown: boolean;
  /** Překlad běží na pozadí, může se začít skládat mapa. */
  onWarm: () => void;
}

/**
 * Převod barev a v nejvyšší kvalitě i zastínění koutů a doladění obrazu.
 * Než se shadery přeloží, nekreslí se nic: první snímek by na ně čekal a celá stránka by se
 * i s nabídkou na několik sekund zasekla.
 */
export function Picture({ hasEffects, hasTown, onWarm }: PictureProps) {
  const { gl, scene, camera } = useThree();
  const composer = useRef<Composer>(null);
  const frames = useRef(0);
  const isWarming = useRef(!hasTown);
  const [isReady, setReady] = useState(false);

  useLayoutEffect(() => {
    gl.toneMapping = hasEffects ? NoToneMapping : CustomToneMapping;
  }, [gl, hasEffects]);

  useFrame(
    () => {
      if (isReady) return;
      if (isWarming.current && hasTown) {
        isWarming.current = false;
        frames.current = 0;
      }
      frames.current += 1;
      if (frames.current === (isWarming.current ? FRAMES_FIRST : FRAMES_NEXT)) {
        prepare(gl, scene, camera, composer.current);
        if (isWarming.current) onWarm();
      } else if (isWarming.current) return;
      else if (frames.current > FRAMES_NEXT && isCompiled(gl)) {
        bakeSurfaces(gl);
        setReady(true);
      }
    },
    // Kladné pořadí přebírá kreslení od knihovny, takže se zatím nekreslí.
    isReady ? 0 : 1,
  );

  if (!hasEffects) return null;
  return (
    <EffectComposer ref={composer} multisampling={0} enabled={isReady}>
      <N8AO aoRadius={2.2} distanceFalloff={0.6} intensity={2.4} quality="low" halfRes />
      <SMAA />
      <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.95} luminanceSmoothing={0.35} />
      <Grade />
      <Vignette offset={0.35} darkness={0.32} />
    </EffectComposer>
  );
}

/** Zadá grafické kartě překlad všech shaderů najednou. Na výsledek se nečeká. */
function prepare(gl: WebGLRenderer, scene: Scene, camera: Camera, composer: Composer | null): void {
  if (!composer) {
    gl.compile(scene, camera);
    return;
  }
  const quads = new Scene();
  const plane = new PlaneGeometry();
  // Průchody kreslí trojúhelník bez normál; s nimi by se přeložila jiná varianta a práce propadla.
  plane.deleteAttribute('normal');
  for (const material of materialsIn(composer.passes)) quads.add(new Mesh(plane, material));
  // Varianta shaderu závisí i na tom, jestli se kreslí na obrazovku, nebo do mezikroku.
  const target = new WebGLRenderTarget(1, 1);
  gl.compile(quads, camera);
  gl.setRenderTarget(target);
  gl.compile(quads, camera);
  gl.compile(scene, camera);
  gl.setRenderTarget(null);
  target.dispose();
  plane.dispose();
}

const MAX_DEPTH = 3;

/** Průchody drží materiály v různě pojmenovaných vlastnostech, proto se projdou všechny. */
function materialsIn(value: unknown, depth = 0, found = new Set<Material>()): Set<Material> {
  if (value instanceof Material) found.add(value);
  else if (depth <= MAX_DEPTH && (Array.isArray(value) || isPlainHolder(value, depth))) {
    for (const inner of Object.values(value)) materialsIn(inner, depth + 1, found);
  }
  return found;
}

/** Samotná scéna a kamera se přeskočí, ty se překládají zvlášť. */
const isPlainHolder = (value: unknown, depth: number): value is object =>
  typeof value === 'object' &&
  value !== null &&
  !(value instanceof Element) &&
  (depth <= 1 || !('isScene' in value || 'isCamera' in value));

/** Starší prohlížeče na dotaz neodpoví; tam se shadery dopřeloží při prvním použití. */
const isCompiled = (gl: WebGLRenderer): boolean =>
  (gl.info.programs ?? []).every((program) => {
    const isReady: unknown = Reflect.get(program, 'isReady');
    return typeof isReady !== 'function' || isReady.call(program) === true;
  });
