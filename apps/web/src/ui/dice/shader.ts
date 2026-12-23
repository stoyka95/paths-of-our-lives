import { FACES } from './pose.ts';

/** Kolik světa se vejde od středu k okraji obrázku jedné kostky; polovina hrany je 1. */
export const REACH = 1.92;

/** Které číslo leží na stěně: z téže tabulky, podle které se kostka natáčí na výsledek. */
const VALUE_AT = Object.entries(FACES)
  .map(([value, normal]) => {
    const at = normal.map((part) => part.toFixed(1)).join(', ');
    return `if (dot(face, vec3(${at})) > 0.5) return ${value}.0;`;
  })
  .join('\n    ');

export const VERTEX = /* glsl */ `
  attribute vec2 aCorner;
  varying vec2 vAt;
  void main() {
    vAt = aCorner * ${REACH.toFixed(2)};
    gl_Position = vec4(aCorner, 0.0, 1.0);
  }
`;

/**
 * Kostka je jedno zaoblené těleso, ne šest stěn: paprsek z každého pixelu hledá její povrch.
 * Hrany a rohy jsou proto hladké a drží na nich odlesk.
 */
export const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vAt;
  uniform mat3 uTurn;
  uniform float uLift;
  uniform float uPixel;
  uniform vec3 uPaint;
  uniform vec3 uDots;

  const float ROUND = 0.3;
  const float CORE = 1.0 - ROUND;
  const vec3 LAMP = vec3(-0.42, 0.74, 0.525);

  float bodyAt(vec3 p) {
    vec3 q = abs(p) - CORE;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ROUND;
  }

  float valueAt(vec3 face) {
    ${VALUE_AT}
    return 0.0;
  }

  // Nejbližší oko: protilehlá oka jsou souměrná podle středu, stačí vybrat bližší z dvojice.
  void nearer(vec2 at, vec2 pip, inout float best, inout vec2 off) {
    vec2 to = at - (dot(at, pip) > 0.0 ? pip : -pip);
    float away = length(to);
    if (away < best) { best = away; off = to; }
  }

  // Co se zrcadlí v laku: světlý strop, okno a tmavší okolí.
  vec3 room(vec3 way) {
    vec3 seen = mix(vec3(0.16, 0.17, 0.2), vec3(0.8, 0.88, 1.0), smoothstep(-0.35, 0.95, way.y));
    vec3 side = normalize(cross(LAMP, vec3(0.0, 1.0, 0.0)));
    vec2 pane = vec2(dot(way, side), dot(way, cross(side, LAMP)));
    float frame = smoothstep(0.5, 0.2, abs(pane.x)) * smoothstep(0.42, 0.14, abs(pane.y))
      * step(0.0, dot(way, LAMP));
    return seen + vec3(1.0, 0.97, 0.92) * frame * 5.0;
  }

  void main() {
    vec3 eye = vec3(0.0, 0.0, 9.0);
    vec3 way = normalize(vec3(vAt, 0.0) - eye);
    vec3 from = uTurn * (eye - vec3(0.0, uLift - 0.02, 0.0));
    vec3 along = uTurn * way;
    float t = 6.8;
    float nearest = 9.0;
    vec3 spot = vec3(0.0);
    for (int i = 0; i < 48; i++) {
      vec3 p = from + along * t;
      float gap = bodyAt(p);
      if (gap < nearest) { nearest = gap; spot = p; }
      if (gap < 0.0006 || t > 11.2) break;
      t += gap;
    }
    // Okraj se rozpustí přes jeden pixel, jinak by obrys byl zubatý.
    float cover = 1.0 - smoothstep(0.0, uPixel * 1.2, nearest);

    vec2 low = (vAt - vec2(0.06, -1.6)) / vec2(1.3 + uLift * 0.5, 0.24);
    float shade = 0.34 * exp(-dot(low, low) * 1.7) * (1.0 - uLift);
    if (cover <= 0.0) { gl_FragColor = vec4(vec3(0.03, 0.05, 0.08) * shade, shade); return; }

    vec3 size = abs(spot);
    vec3 smoothly = normalize(max(size - CORE, 0.0) * sign(spot));
    vec3 face = size.y > size.x && size.y > size.z ? vec3(0.0, sign(spot.y), 0.0)
      : size.x > size.z ? vec3(sign(spot.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(spot.z));
    vec2 at = face.y != 0.0 ? spot.xz : face.x != 0.0 ? spot.zy : spot.xy;
    float value = valueAt(face);

    float away = 9.0;
    vec2 off = vec2(0.0);
    if (mod(value, 2.0) > 0.5) { away = length(at); off = at; }
    if (value > 1.5) nearer(at, vec2(-0.44, 0.44), away, off);
    if (value > 3.5) nearer(at, vec2(0.44, 0.44), away, off);
    if (value > 5.5) nearer(at, vec2(0.44, 0.0), away, off);
    float radius = value < 1.5 ? 0.25 : 0.165;
    float hole = 1.0 - smoothstep(radius - uPixel, radius + uPixel, away);
    // Oko je vyfrézovaný důlek: normála se sklání ke středu, nejvíc u okraje.
    vec2 dip = -off / radius * 0.8 * hole;
    vec3 bent = face.y != 0.0 ? vec3(dip.x, 0.0, dip.y)
      : face.x != 0.0 ? vec3(0.0, dip.y, dip.x) : vec3(dip, 0.0);
    vec3 facing = normalize((smoothly + bent) * uTurn);

    float height = (spot * uTurn).y + uLift;
    float ground = mix(0.62, 1.0, smoothstep(-1.5, 0.5, height));
    float rim = 1.0 - max(smoothly.x * sign(spot.x), max(smoothly.y * sign(spot.y), smoothly.z * sign(spot.z)));
    vec3 paint = mix(uPaint * (1.0 + rim * 0.9), uDots, hole);
    float lit = max(dot(facing, LAMP), 0.0);
    float soft = 0.42 + 0.22 * facing.y + 0.2 * facing.z;
    vec3 color = paint * (lit * 0.98 + soft) * ground;
    // Stín horní hrany padá do důlku.
    color *= 1.0 - hole * 0.32 * smoothstep(radius * 0.45, radius, away) * step(0.0, dot(facing, LAMP) - 0.2);

    vec3 mirrored = reflect(way, facing);
    float grazing = pow(1.0 - max(dot(facing, -way), 0.0), 5.0);
    float coat = mix(0.055, 0.6, grazing) * mix(1.0, 0.35, hole);
    color += room(mirrored) * coat * ground;
    color += vec3(1.0, 0.97, 0.9) * pow(max(dot(mirrored, LAMP), 0.0), 18.0) * 0.12 * (1.0 - hole);

    color = pow(color / (1.0 + color * 0.12), vec3(1.0 / 2.2));
    float alpha = cover + shade * (1.0 - cover);
    gl_FragColor = vec4(color * cover + vec3(0.03, 0.05, 0.08) * shade * (1.0 - cover), alpha);
  }
`;
