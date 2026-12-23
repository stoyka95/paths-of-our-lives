import { Color, Vector3 } from 'three';

/** Barvy oblohy; nastavuje je světlo dne, čte je obloha, okna, laky i voda. */
export const skyUniforms = {
  uHaze: { value: new Color('#d3e9f6') },
  uZenith: { value: new Color('#5aa5e6') },
  uSunColor: { value: new Color('#fffaf0') },
  uSunWay: { value: new Vector3(0, 1, 0) },
};

/** Obloha bez mraků ve směru `way`. Na obzoru má přesně barvu mlhy, proto krajina plynule navazuje. */
export const SKY_GLSL = /* glsl */ `
  uniform vec3 uHaze;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunWay;
  vec3 skyAt(vec3 way) {
    float height = max(way.y, 0.0);
    vec3 sky = mix(uHaze, uZenith, 1.0 - exp(-height * 3.6));
    float toSun = max(dot(way, uSunWay), 0.0);
    return sky + uSunColor * (pow(toSun, 9.0) * 0.12 + pow(toSun, 90.0) * 0.3);
  }
`;

/**
 * Opar se míchá do barvy oblohy za daným bodem, ne do jedné barvy. Vysoké hory tak
 * mizí v modré a u hladiny ve světlém obzoru. Nahrazuje mlhu z knihovny.
 */
export const hazeInSky = (fragmentShader: string): string =>
  fragmentShader
    .replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      #ifdef USE_FOG
        if (vFogDepth > fogNear) {
          gl_FragColor.rgb = mix(
            gl_FragColor.rgb,
            skyAt(-inverseTransformDirection(normalize(vViewPosition), viewMatrix)),
            smoothstep(fogNear, fogFar, vFogDepth)
          );
        }
      #endif`,
    )
    .replace('#include <fog_fragment>', '');
