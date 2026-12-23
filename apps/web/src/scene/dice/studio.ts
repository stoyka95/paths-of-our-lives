import { Color, Matrix3, Matrix4, ShaderMaterial, Vector3 } from 'three';
import { SPECKLE, shared } from '../kit/materials.ts';
import { DIE_ROUND, TRAY } from './physics.ts';

/**
 * Kostky a stůl mají vlastní světlo vlevo nahoře, jako pod reflektorem. Kostka se tak neztratí ani večer
 * a její stín na plsti je spočítaný přesně, bez stínové mapy.
 */
export const studio = {
  uEye: { value: new Vector3() },
  /** Středy kostek a převrácená natočení; podle nich se počítají stíny. */
  uSpots: { value: [new Vector3(), new Vector3()] },
  uTurns: { value: [new Matrix3(), new Matrix3()] },
};

const VERTEX = /* glsl */ `
  uniform mat4 uPose;
  varying vec3 vSpot;
  varying vec3 vFacing;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 spot = uPose * vec4(position, 1.0);
    vSpot = spot.xyz;
    vFacing = mat3(uPose) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * spot;
  }
`;

const STUDIO = /* glsl */ `
  uniform vec3 uEye;
  uniform vec3 uSpots[2];
  uniform mat3 uTurns[2];
  varying vec3 vSpot;
  varying vec3 vFacing;
  varying vec3 vLocal;
  const vec3 LAMP = vec3(-0.46, 0.8, -0.38);

  // Co se zrcadlí v laku: světlá obloha, jasný reflektor a tmavší okolí.
  vec3 room(vec3 way) {
    vec3 seen = mix(vec3(0.1, 0.09, 0.08), vec3(0.5, 0.58, 0.68), smoothstep(-0.25, 0.9, way.y));
    vec3 side = normalize(cross(LAMP, vec3(0.0, 1.0, 0.0)));
    vec2 pane = vec2(dot(way, side), dot(way, cross(side, LAMP)));
    float frame = smoothstep(0.34, 0.29, abs(pane.x)) * smoothstep(0.26, 0.21, abs(pane.y))
      * smoothstep(0.008, 0.02, abs(pane.x)) * step(0.0, dot(way, LAMP));
    return seen + vec3(1.0, 0.96, 0.88) * frame * 2.6;
  }

  float blocked(vec3 from, vec3 way, int i) {
    vec3 start = uTurns[i] * (from - uSpots[i]);
    vec3 along = 1.0 / (uTurns[i] * way);
    vec3 middle = along * start;
    vec3 reach = abs(along) * 0.485;
    vec3 near = -middle - reach;
    vec3 far = -middle + reach;
    float enter = max(max(near.x, near.y), near.z);
    float leave = min(min(far.x, far.y), far.z);
    return enter < leave && leave > 0.0 ? 1.0 : 0.0;
  }

  // Plošné světlo: u kostky je stín ostrý, dál od ní se rozpíjí.
  float lampAt(vec3 spot, int skip) {
    float turn = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.2832;
    float dark = 0.0;
    for (int k = 0; k < 10; k++) {
      float share = (float(k) + 0.5) / 10.0;
      float angle = float(k) * 2.39996 + turn;
      vec2 off = vec2(cos(angle), sin(angle)) * sqrt(share) * 0.2;
      vec3 way = normalize(LAMP + vec3(off.x, 0.0, off.y));
      float hit = 0.0;
      for (int i = 0; i < 2; i++) if (i != skip) hit = max(hit, blocked(spot, way, i));
      dark += hit;
    }
    return 1.0 - dark / 10.0;
  }

  // Zastínění okolí koulí o objemu kostky; hlavně tmavý lem tam, kde kostka leží.
  float openAt(vec3 spot, vec3 facing, int skip) {
    float open = 1.0;
    for (int i = 0; i < 2; i++) {
      if (i == skip) continue;
      vec3 to = uSpots[i] - spot;
      float away = length(to);
      open *= 1.0 - max(dot(facing, to / away), 0.0) * min(0.62 / (away * away), 1.0) * 0.8;
    }
    return open;
  }
`;

const FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const DIE = /* glsl */ `
  uniform vec3 uPaint;
  uniform vec3 uDots;
  uniform mat4 uPose;
  uniform int uSelf;

  float pipsAt(vec2 at, float value, out vec2 off) {
    vec2 a = vec2(-0.23, 0.23);
    vec2 b = vec2(0.23, 0.23);
    vec2 c = vec2(0.23, 0.0);
    float best = 9.0;
    vec2 spots[7] = vec2[7](vec2(0.0), a, -a, b, -b, c, -c);
    for (int i = 0; i < 7; i++) {
      bool isUsed = i == 0 ? mod(value, 2.0) > 0.5
        : i < 3 ? value > 1.5 : i < 5 ? value > 3.5 : value > 5.5;
      if (!isUsed) continue;
      vec2 to = at - spots[i];
      float away = length(to);
      if (away < best) { best = away; off = to; }
    }
    return best;
  }

  void main() {
    vec3 size = abs(vLocal);
    vec3 face = size.y > size.x && size.y > size.z ? vec3(0.0, sign(vLocal.y), 0.0)
      : size.x > size.z ? vec3(sign(vLocal.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(vLocal.z));
    vec2 at = face.y != 0.0 ? vLocal.xz : face.x != 0.0 ? vLocal.zy : vLocal.xy;
    float value = face.y > 0.5 ? 1.0 : face.z > 0.5 ? 2.0 : face.x > 0.5 ? 3.0
      : face.x < -0.5 ? 4.0 : face.z < -0.5 ? 5.0 : 6.0;
    vec2 off = vec2(0.0);
    float radius = value < 1.5 ? 0.135 : 0.088;
    float away = pipsAt(at, value, off);
    float soft = fwidth(away) + 0.004;
    float dot_ = 1.0 - smoothstep(radius - soft, radius + soft, away);
    // Oko je vyfrézovaný důlek: normála se v něm sklání ke středu.
    vec2 dip = -off / radius * 0.75 * dot_;
    vec3 bent = face.y != 0.0 ? vec3(dip.x, 0.0, dip.y)
      : face.x != 0.0 ? vec3(0.0, dip.y, dip.x) : vec3(dip, 0.0);
    vec3 facing = normalize(normalize(vFacing) + mat3(uPose) * bent);

    vec3 eye = normalize(uEye - vSpot);
    vec3 paint = mix(uPaint, uDots, dot_);
    float lit = max(dot(facing, LAMP), 0.0) * lampAt(vSpot + facing * 0.02, uSelf);
    float height = clamp(vSpot.y, 0.0, 1.4);
    float open = openAt(vSpot, facing, uSelf) * mix(0.55 + 0.32 * height, 1.0, facing.y * 0.5 + 0.5);
    // Zespodu svítí teplý odraz plsti.
    vec3 around = mix(vec3(0.62, 0.5, 0.38) * 0.8, vec3(0.66, 0.74, 0.86), facing.y * 0.5 + 0.5);
    vec3 color = paint * (around * open + vec3(1.0, 0.95, 0.86) * lit * 1.05);
    // Probarvený plast propouští na hranách trochu světla.
    float rim = 1.0 - max(dot(eye, facing), 0.0);
    color += uPaint * rim * rim * 0.22 * (1.0 - dot_);
    float shine = 0.03 + 0.7 * pow(rim, 5.0);
    color += room(reflect(-eye, facing)) * shine * (1.0 - dot_ * 0.65) * open * 1.5;
    gl_FragColor = vec4(color, 1.0);
    ${FINISH}
  }
`;

const FELT = /* glsl */ `
  ${SPECKLE}
  uniform vec3 uPaint;
  void main() {
    vec2 at = vSpot.xz;
    float fibre = speckle(at * vec2(46.0, 13.0)) * 0.5 + speckle(at.yx * vec2(52.0, 17.0) + 7.0) * 0.5;
    float worn = speckle(at * 1.7) * 0.6 + speckle(at * 4.3) * 0.4;
    vec3 facing = vec3(0.0, 1.0, 0.0);
    vec2 toWall = vec2(${TRAY.halfWidth.toFixed(2)}, ${TRAY.halfDepth.toFixed(2)}) - abs(at);
    // Levá a zadní stěna vrhají stín, kouty jsou tmavší.
    float sunny = smoothstep(-0.05, 0.34, at.x + ${TRAY.halfWidth.toFixed(2)})
      * smoothstep(-0.05, 0.28, at.y + ${TRAY.halfDepth.toFixed(2)});
    float corner = 0.62 + 0.38 * smoothstep(0.0, 0.75, min(toWall.x, toWall.y));
    float lit = lampAt(vSpot + facing * 0.01, -1) * mix(0.35, 1.0, sunny);
    float open = openAt(vSpot, facing, -1) * corner;
    vec3 color = uPaint * (0.8 + fibre * 0.26 + worn * 0.12)
      * (vec3(0.6, 0.68, 0.8) * open + vec3(1.0, 0.94, 0.84) * lit * 0.98);
    gl_FragColor = vec4(color, 1.0);
    ${FINISH}
  }
`;

const FRAME = /* glsl */ `
  ${SPECKLE}
  uniform vec3 uPaint;
  const vec3 BRASS = vec3(0.86, 0.62, 0.27);
  void main() {
    vec2 past = abs(vLocal.xz) - vec2(${TRAY.halfWidth.toFixed(2)}, ${TRAY.halfDepth.toFixed(2)});
    float outward = max(past.x, past.y);
    // Broušený kov: jemné rysky podél rámu.
    vec2 along = past.x > past.y ? vLocal.zx : vLocal.xz;
    float grain = speckle(vec2(along.x * 1.4, (along.y + vLocal.y) * 52.0));
    vec3 facing = normalize(vFacing + vec3(0.0, 0.0, (grain - 0.5) * 0.08));
    float soft = fwidth(outward) + 0.004;
    float isBrass = smoothstep(0.15 - soft, 0.15 + soft, outward)
      * (1.0 - smoothstep(0.21 - soft, 0.21 + soft, outward)) * step(0.7, vFacing.y);
    vec3 paint = mix(uPaint * (0.86 + grain * 0.28), BRASS, isBrass);
    vec3 eye = normalize(uEye - vSpot);
    float lit = max(dot(facing, LAMP), 0.0) * lampAt(vSpot + facing * 0.02, -1);
    float open = openAt(vSpot, facing, -1) * (0.5 + 0.5 * smoothstep(-0.1, 0.55, vSpot.y));
    vec3 around = mix(vec3(0.34, 0.32, 0.3), vec3(0.62, 0.7, 0.82), facing.y * 0.5 + 0.5);
    vec3 color = paint * (around * open + vec3(1.0, 0.94, 0.84) * lit * 1.2);
    float rim = 1.0 - max(dot(eye, facing), 0.0);
    color += room(reflect(-eye, facing)) * mix(vec3(0.07), BRASS * 0.45, isBrass)
      * (1.0 + 5.0 * pow(rim, 5.0)) * open;
    gl_FragColor = vec4(color, 1.0);
    ${FINISH}
  }
`;

const SOURCES = { die: DIE, felt: FELT, frame: FRAME } as const;

export function studioMaterial(kind: keyof typeof SOURCES, paint: string, self = -1) {
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: `${STUDIO}${SOURCES[kind]}`,
    uniforms: {
      ...studio,
      uNoise: shared.uNoise,
      uPose: { value: new Matrix4() },
      uPaint: { value: new Color(paint) },
      uDots: { value: new Color() },
      uSelf: { value: self },
    },
  });
}

/** Zaoblení viditelné kostky je stejné jako ve výpočtu pohybu, jinak by se vznášela. */
export const DIE_SHAPE = [1, 1, 1, 6, DIE_ROUND] as const;
