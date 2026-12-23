import type { Pose } from './pose.ts';
import { FRAGMENT, REACH, VERTEX } from './shader.ts';

export interface DiceLook {
  body: string;
  dots: string;
}

/** Rozteč středů kostek vůči velikosti jejich obrázku; obrázky se překrývají, kostky ne. */
export const STEP = 0.72;

interface Studio {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  at: (name: string) => WebGLUniformLocation | null;
}

/**
 * Jediné plátno s WebGL pro všechny kostky na stránce. Prohlížeč jich dovolí jen pár
 * a panel s kostkami vzniká každé kolo znovu; do stránky se proto kopíruje hotový obrázek.
 */
let studio: Studio | null | undefined;

function open(): Studio | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'aCorner');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  // biome-ignore lint/correctness/useHookAtTopLevel: metoda WebGL, ne hook Reactu
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  canvas.addEventListener('webglcontextlost', () => {
    studio = undefined;
  });
  return { canvas, gl, at: (name) => gl.getUniformLocation(program, name) };
}

/** Barvy hráčů jsou proměnné stylu (`var(--…)`); plátno je převede na jednotný zápis. */
function linear(paper: CanvasRenderingContext2D, color: string): number[] {
  const name = /--[\w-]+/.exec(color)?.[0];
  paper.fillStyle = name ? getComputedStyle(paper.canvas).getPropertyValue(name).trim() : color;
  const hex = String(paper.fillStyle);
  return [1, 3, 5].map((at) => (Number.parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2);
}

/** Nakreslí kostky vedle sebe; `false`, když prohlížeč WebGL neumí. */
export function paintDice(
  target: HTMLCanvasElement,
  poses: readonly Pose[],
  { body, dots }: DiceLook,
): boolean {
  if (studio === undefined) studio = open();
  const paper = target.getContext('2d');
  if (!studio || !paper) return false;
  const { canvas, gl, at } = studio;
  const { width, height } = target;
  // Skrytý panel nemá rozměr, není co kreslit.
  if (width === 0 || height === 0) return true;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform3fv(at('uPaint'), linear(paper, body));
  gl.uniform3fv(at('uDots'), linear(paper, dots));
  gl.uniform1f(at('uPixel'), (2 * REACH) / height);
  poses.forEach(({ turn, lift }, i) => {
    // Řádky natočení čtené po sloupcích dají rovnou opačný převod, z pohledu do kostky.
    gl.uniformMatrix3fv(at('uTurn'), false, turn.flat());
    gl.uniform1f(at('uLift'), lift);
    gl.viewport(Math.round(i * height * STEP), 0, height, height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
  paper.clearRect(0, 0, width, height);
  paper.drawImage(canvas, 0, 0);
  return true;
}
