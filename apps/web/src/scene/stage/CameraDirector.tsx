import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { prefersReducedMotion } from '../../ui/motion.ts';
import { PLOTS } from '../houses/plots.ts';
import { ARENA } from '../world/arena.ts';
import { heightAt } from '../world/terrain.ts';
import { sceneClock } from './clock.ts';
import { clearPitch, type Obstacle, openPitch } from './sight.ts';
import { type Shot, useStage } from './store.ts';
import type { Traffic } from './traffic.ts';
import { view } from './view.ts';

interface Framing {
  target: Vector3;
  distance: number;
  /** Sklon a natočení ve stupních; 0 = pohled od jihu k severu. */
  pitch: number;
  yaw: number;
  /** O kolik stupňů se pohled zvedne nad cíl: cíl klesne ve snímku níž a otevře se obzor. */
  tilt: number;
}

const FOV = 35;
const MIN_PITCH = 14;
/** Nízký úhel ukazuje krajinu do hloubky; zvedne se jen tam, kde by auto zakryl dům. */
const LOW = { pitch: 21, tilt: 7.5 } as const;
/** Od tohoto sklonu se už na obzor nedívá. */
const HIGH_PITCH = 41;
/** Výš se kvůli zakrytému autu nezvedá, mapa by se změnila v plán. */
const MAX_PITCH = 60;
/** O kolik sekund napřed kamera zná trasu, aby se nad dům zvedla včas. */
const LOOK_AHEAD = [0, 0.35, 0.7] as const;
/** Delší přejezd vede obloukem nad mapou, aby bylo vidět, kam se děj přesouvá. */
const ARC = { from: 24, lift: 0.5, max: 70, pitch: 16 } as const;
const MAX_GROUP_SPAN = 140;
/** Zmenší čas dojezdu pružiny, celý přechod trvá zhruba dvojnásobek. */
const SETTLE = 0.42;
/** Nad dům, který by auto zakryl, se kamera zvedá rychleji, než zase klesá. */
const SETTLE_UP = 0.2;
const FREE_LOOK_TIMEOUT = 4;
const CROSSFADE_MS = 200;

// Hrací území, které musí být v přehledu celé vidět.
const MAP = { left: -12, right: 268, top: 24, bottom: 244 } as const;

/** Pohled na hrací stůl: shora tak, aby byla vidět horní stěna kostek i boky. */
const DICE = { pitch: 53, distance: 25, halfWidth: 4.8 } as const;

const spot = new Vector3();

/** Nejnižší sklon, ze kterého je auto vidět, a k němu odpovídající pohled k obzoru. */
export function lowAngle(clear: number, base: number = LOW.pitch): { pitch: number; tilt: number } {
  const pitch = Math.min(MAX_PITCH, Math.max(base, clear));
  const share = Math.max(0, HIGH_PITCH - pitch) / (HIGH_PITCH - LOW.pitch);
  return { pitch, tilt: LOW.tilt * share };
}

/** Vzdálenost, ze které se do záběru vejde obdélník mapy. */
export function overviewDistance(aspect: number, pitch: number): number {
  const half = Math.tan((FOV * Math.PI) / 360);
  const angle = (pitch * Math.PI) / 180;
  const width = MAP.right - MAP.left;
  const depth = MAP.bottom - MAP.top;
  // Horní i dolní okraj obrazovky zabírá rozhraní, proto větší okraj ve svislém směru.
  const byWidth = width / 2 / (half * aspect * 0.94) + (depth / 2) * Math.cos(angle);
  const byHeight =
    ((depth / 2) * Math.sin(angle)) / (half * 0.8) + (depth / 2) * Math.cos(angle) * 0.4;
  return Math.max(byWidth, byHeight);
}

interface Spot {
  x: number;
  z: number;
}

/** Záběr, do kterého se vejdou všechna místa; `null`, když jsou příliš daleko od sebe. */
function around(spots: readonly Spot[], narrow: number, shift: number): Framing | null {
  if (spots.length === 0) return null;
  const xs = spots.map((spot) => spot.x);
  const zs = spots.map((spot) => spot.z);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [near, far] = [Math.min(...zs), Math.max(...zs)];
  const span = Math.max(right - left, (far - near) * 1.4);
  if (span > MAX_GROUP_SPAN) return null;
  const distance = Math.max(30, span * (1.15 + shift) + 20) * narrow;
  return {
    target: new Vector3((left + right) / 2 + distance * shift, 0, (near + far) / 2),
    distance,
    pitch: 42,
    yaw: 0,
    tilt: 0,
  };
}

function frame(
  shot: Shot,
  traffic: Traffic,
  obstacles: readonly Obstacle[],
  aspect: number,
  time: number,
): Framing {
  const narrow = aspect < 1 ? 1.35 : 1;
  if (shot.mode === 'DICE' && time > (shot.until ?? Number.POSITIVE_INFINITY)) {
    return frame({ mode: 'FOLLOW', playerId: shot.playerId }, traffic, obstacles, aspect, time);
  }
  switch (shot.mode) {
    case 'FOLLOW': {
      const pose = traffic.poseOf(shot.playerId, time);
      if (!pose) break;
      const isMoving = traffic.isMoving(shot.playerId, time);
      const ahead = isMoving ? 4 : 1.5;
      const yaw = isMoving ? -pose.dx * 14 : 0;
      const spots = isMoving
        ? LOOK_AHEAD.flatMap((later) => traffic.poseOf(shot.playerId, time + later) ?? [])
        : [pose];
      // Strom jedoucí auto jen mine, kvůli němu by kamera zbytečně poskakovala.
      const inWay = isMoving ? obstacles.filter((obstacle) => !obstacle.isTree) : obstacles;
      const clear = spots.map((at) =>
        Math.max(clearPitch(inWay, at.x, at.z, yaw), openPitch(inWay, at.x, at.z, yaw)),
      );
      return {
        target: new Vector3(pose.x + pose.dx * ahead, 0.4, pose.z + pose.dz * ahead * 0.7),
        distance: (isMoving ? 25 : 21) * narrow,
        ...lowAngle(Math.max(...clear)),
        yaw,
      };
    }
    case 'MEET': {
      const pose = traffic.poseOf(shot.playerId, time);
      if (!pose) break;
      const yaw = Math.sin(time * 0.22) * 9;
      // Vpravo stojí cedule s volbou, proto auto patří do levé části obrazu.
      const shift = aspect > 1.2 ? 2.2 : 0;
      const { pitch, tilt } = lowAngle(clearPitch(obstacles, pose.x, pose.z, yaw), 16);
      return {
        target: new Vector3(pose.x + shift, 0.6, pose.z),
        distance: 12.5 * narrow,
        pitch,
        yaw,
        // Auto je blízko, proto se pohled zvedne méně, ať ho nepřekryje spodní lišta.
        tilt: tilt * 0.6,
      };
    }
    case 'SHOWCASE': {
      const pose = traffic.poseOf(shot.playerId, time);
      if (!pose) break;
      const isWide = aspect > 1.2;
      // Od přídě a trochu z boku; pomalé kývání ukáže tvar karoserie.
      const front = (Math.atan2(pose.dx, pose.dz) * 180) / Math.PI;
      const yaw = front + 36 + Math.sin(time * 0.3) * 12;
      const turn = (yaw * Math.PI) / 180;
      const shift = isWide ? 1.35 : 0;
      return {
        target: new Vector3(pose.x + Math.cos(turn) * shift, 0.45, pose.z - Math.sin(turn) * shift),
        distance: isWide ? 7.2 : 9,
        pitch: 17,
        yaw,
        tilt: 0,
      };
    }
    case 'GROUP': {
      const poses = shot.playerIds.flatMap((id) => traffic.poseOf(id, time) ?? []);
      const framing = around(poses, narrow, 0);
      if (framing) return framing;
      break;
    }
    case 'RANGE': {
      const pose = traffic.poseOf(shot.playerId, time);
      const spots = shot.nodes.flatMap((id) => traffic.layout[id] ?? []);
      // Vpravo stojí cedule s volbami, proto se výběr posune do levé části obrazu.
      const framing = pose && around([pose, ...spots], narrow, aspect > 1.2 ? 0.16 : 0);
      if (framing) return framing;
      break;
    }
    case 'JUNCTION': {
      const node = traffic.layout[shot.node];
      if (!node) break;
      return {
        target: new Vector3(node.x + node.dx * 7, 0, node.z + node.dz * 7),
        distance: 40 * narrow,
        pitch: 42,
        yaw: 0,
        tilt: 0,
      };
    }
    case 'TILE': {
      const node = traffic.layout[shot.node];
      if (!node) break;
      // Cedule stojí vpravo, políčko proto patří do levé třetiny.
      const shift = aspect > 1.2 ? 3.2 : 0;
      const clear = [node, ...traffic.parkedAt(shot.node)].map((at) =>
        clearPitch(obstacles, at.x, at.z, 0),
      );
      return {
        target: new Vector3(node.x + shift, 0.3, node.z - 0.6),
        distance: 19 * narrow,
        ...lowAngle(Math.max(openPitch(obstacles, node.x, node.z, 0), ...clear), 26),
        yaw: 0,
      };
    }
    case 'DICE': {
      const half = Math.tan((FOV * Math.PI) / 360);
      const distance = Math.max(DICE.distance, DICE.halfWidth / (half * aspect));
      // Stůl patří mezi panel majetku a kartu, na výšku nad ni.
      const [right, up] = aspect > 1.2 ? [-0.17, 0.02] : [0, 0.34];
      return {
        target: new Vector3(
          ARENA.x - right * half * aspect * distance,
          ARENA.top,
          ARENA.z + (up * half * distance) / Math.sin((DICE.pitch * Math.PI) / 180),
        ),
        distance,
        pitch: DICE.pitch,
        yaw: 0,
        tilt: 0,
      };
    }
    case 'PLOT': {
      const plot = PLOTS[shot.houseId];
      if (!plot) break;
      const shift = aspect > 1.2 ? 5 : 0;
      return {
        target: new Vector3(plot.x + shift, 2.5, plot.z),
        distance: 23 * narrow,
        pitch: 22,
        yaw: 0,
        tilt: 3,
      };
    }
    case 'FINISH': {
      const yaw = 14 + Math.sin(time * 0.06) * 16;
      const angle = (yaw * Math.PI) / 180;
      const lift = shot.isCovered ? 17 : 0;
      return {
        target: new Vector3(36 + Math.sin(angle) * lift, 3, 211 + Math.cos(angle) * lift),
        distance: 44 * narrow,
        pitch: 25,
        yaw,
        tilt: 0,
      };
    }
    case 'TITLE':
      return {
        target: new Vector3(76, 1, 132),
        distance: 108 * narrow,
        pitch: 27,
        yaw: 20 + Math.sin(time * 0.035) * 14,
        tilt: 0,
      };
    case 'OVERVIEW':
      break;
  }
  return {
    target: new Vector3((MAP.left + MAP.right) / 2, 0, (MAP.top + MAP.bottom) / 2 + 3),
    distance: overviewDistance(aspect, 55),
    pitch: 55,
    yaw: 0,
    tilt: 0,
  };
}

/** Jediné místo, které hýbe kamerou. */
export function CameraDirector({
  traffic,
  obstacles,
}: {
  traffic: Traffic;
  obstacles: readonly Obstacle[];
}) {
  const { camera, size, gl } = useThree();
  const state = useRef<{ now: Framing; speed: Framing } | null>(null);
  const lastShot = useRef<Shot | null>(null);
  const free = useRef({ yaw: 0, pitch: 0, zoom: 1, until: -1 });

  useEffect(() => {
    const surface = gl.domElement;
    const look = free.current;
    const touch = () => {
      look.until = sceneClock.time + FREE_LOOK_TIMEOUT;
    };
    const onWheel = (event: WheelEvent) => {
      look.zoom = Math.min(1.5, Math.max(0.45, look.zoom * Math.exp(event.deltaY * 0.001)));
      touch();
    };
    const onMove = (event: PointerEvent) => {
      if (event.buttons === 0) return;
      look.yaw = Math.max(-75, Math.min(75, look.yaw - event.movementX * 0.18));
      look.pitch = Math.max(-25, Math.min(30, look.pitch + event.movementY * 0.12));
      touch();
    };
    surface.addEventListener('wheel', onWheel, { passive: true });
    surface.addEventListener('pointermove', onMove);
    return () => {
      surface.removeEventListener('wheel', onWheel);
      surface.removeEventListener('pointermove', onMove);
    };
  }, [gl]);

  useFrame(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { shot } = useStage.getState();
    const wanted = frame(shot, traffic, obstacles, size.width / size.height, sceneClock.time);
    const { delta } = sceneClock;
    const look = free.current;
    if (sceneClock.time > look.until) {
      const back = Math.exp(-delta * 4);
      look.yaw *= back;
      look.pitch *= back;
      look.zoom = 1 + (look.zoom - 1) * back;
    }

    // Kdo si nepřeje pohyb, dostane místo přejezdu střih s krátkým prolnutím.
    const isCut = lastShot.current !== shot && prefersReducedMotion();
    if (isCut && sceneClock.frozen === null) {
      gl.domElement.animate([{ opacity: 0 }, { opacity: 1 }], CROSSFADE_MS);
    }
    lastShot.current = shot;

    if (!state.current || isCut || sceneClock.frozen !== null) {
      state.current = {
        now: wanted,
        speed: { target: new Vector3(), distance: 0, pitch: 0, yaw: 0, tilt: 0 },
      };
    } else {
      const { now, speed } = state.current;
      const way = Math.max(0, now.target.distanceTo(wanted.target) - ARC.from);
      const lift = Math.min(ARC.max, way * ARC.lift);
      if (wanted.distance < ARC.max) {
        wanted.distance += lift;
        wanted.pitch += (lift / ARC.max) * ARC.pitch;
      }
      for (const key of ['distance', 'pitch', 'yaw', 'tilt'] as const) {
        [now[key], speed[key]] = damp(
          now[key],
          wanted[key],
          speed[key],
          delta,
          key === 'pitch' && wanted.pitch > now.pitch ? SETTLE_UP : SETTLE,
        );
      }
      for (const axis of ['x', 'y', 'z'] as const) {
        [now.target[axis], speed.target[axis]] = damp(
          now.target[axis],
          wanted.target[axis],
          speed.target[axis],
          delta,
        );
      }
    }

    const { now } = state.current;
    const distance = now.distance * look.zoom;
    const pitch = (Math.min(80, Math.max(MIN_PITCH, now.pitch + look.pitch)) * Math.PI) / 180;
    const yaw = ((now.yaw + look.yaw) * Math.PI) / 180;
    spot
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(now.target);
    // Kopec mezi kamerou a cílem nesmí kameru pohltit.
    spot.y = Math.max(spot.y, heightAt(spot.x, spot.z) + 4);
    camera.position.copy(spot);
    camera.lookAt(now.target);
    camera.rotateX((now.tilt * Math.PI) / 180);
    camera.near = Math.max(1, distance * 0.05);
    camera.far = 1100;
    camera.fov = FOV;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    view.target.copy(now.target);
    view.distance = distance;
    view.tilt = now.tilt;
  });
  return null;
}

/** Tlumená pružina bez překmitu. */
function damp(
  value: number,
  goal: number,
  speed: number,
  delta: number,
  settle = SETTLE,
): [number, number] {
  const omega = 2 / settle;
  const x = omega * delta;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = value - goal;
  const temporary = (speed + omega * change) * delta;
  return [goal + (change + temporary) * decay, (speed - omega * temporary) * decay];
}
