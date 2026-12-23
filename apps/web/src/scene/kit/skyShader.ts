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
    // Mocniny násobením jsou levnější než pow(); počítají se pro každé okno a vrchol.
    float two = toSun * toSun;
    float eight = two * two * two * two;
    float disc = eight * eight * eight;
    return sky + uSunColor * (eight * toSun * 0.12 + disc * disc * disc * disc * 0.3);
  }
`;
