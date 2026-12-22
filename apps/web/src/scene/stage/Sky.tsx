import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { BackSide, type Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { shared } from '../kit/materials.ts';
import { SKY_GLSL, skyUniforms } from '../kit/skyShader.ts';

const geometry = new SphereGeometry(1, 24, 12);
const RADIUS = 900;

const material = new ShaderMaterial({
  uniforms: { ...skyUniforms, uTime: shared.uTime, uNight: shared.uNight },
  side: BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: /* glsl */ `
    varying vec3 vWay;
    void main() {
      vWay = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      // Leží přesně na konci dohledu, takže se počítá jen tam, kde nic jiného není.
      gl_Position.z = gl_Position.w * 0.99999;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWay;
    uniform float uTime;
    uniform float uNight;
    ${SKY_GLSL}
    float grain(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      vec4 h = fract(sin(vec4(
        dot(i, vec2(127.1, 311.7)),
        dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)),
        dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)),
        dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)))) * 43758.5453);
      return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
    }
    float puffs(vec2 p) {
      return grain(p) * 0.55 + grain(p * 2.3 + 7.0) * 0.28 + grain(p * 5.1 + 3.0) * 0.17;
    }
    void main() {
      vec3 way = normalize(vWay);
      vec3 sky = skyAt(way);
      if (way.y > 0.015) {
        // Mraky leží na rovině nad krajinou, proto se k obzoru zmenšují.
        vec2 at = way.xz / (way.y + 0.16) * 1.25 + vec2(uTime * 0.006, uTime * 0.002);
        float cover = puffs(at);
        float body = smoothstep(0.5, 0.63, cover);
        float lit = clamp(0.62 + (cover - puffs(at + uSunWay.xz * 0.16)) * 3.2, 0.0, 1.0);
        vec3 shade = mix(uHaze * 0.86, uZenith, 0.25);
        vec3 cloud = mix(shade, min(uSunColor * 1.08, vec3(1.0)), lit);
        float veil = smoothstep(0.015, 0.11, way.y);
        sky = mix(sky, cloud, body * veil * mix(0.94, 0.75, uNight));
      }
      gl_FragColor = vec4(sky, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Obloha s mraky. Jde za kamerou, takže se k ní nedá dojet. */
export function Sky() {
  const mesh = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position);
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      scale={RADIUS}
      // Až po krajině: zakryté body oblohy se pak vůbec nepočítají.
      renderOrder={1}
      frustumCulled={false}
    />
  );
}
