// A deterministic player: everything the live renderers animate, stepped at a fixed rate from a
// seed. The same inputs and the same steps give the same frames, so a thumbnail drawn with `at`,
// a board of every expression and an exported video all match the live figure.
//
// The live renderers keep their own springs (Motion on the web, Reanimated on React Native); the
// player integrates the same springs (`SPRINGS`) with the same idle timings (`IDLE`).

import { type Attention, createAttention, stepAttention } from './attention';
import { type FacePose, mixFace, type PersonaExpression, resolveFace } from './expressions';
import type { SceneInput } from './scene';
import { IDLE, SPRINGS } from './theme';

/** What drives the figure at one moment. */
export interface PlayerInput {
  /** The stick, -1 to 1, right and down positive. */
  x: number;
  y: number;
  expression?: PersonaExpression | FacePose;
  /** 0 to 1, on top of the idle blink: a wink is one of these at 1. */
  blinkLeft?: number;
  blinkRight?: number;
}

export interface PlayerOptions {
  /** Seeds the glances, so two players with one seed glance alike. Default 1. */
  seed?: number;
  /** Breathe, blink, drift and glance. Default true. */
  idle?: boolean;
  /** Where it starts, settled: the springs begin at rest on this input. */
  from?: PlayerInput;
}

interface Spring {
  x: number;
  v: number;
}

export interface Player {
  /** Seconds since the player started. */
  time: number;
  idle: boolean;
  ex: Spring;
  ey: Spring;
  hx: Spring;
  hy: Spring;
  bx: Spring;
  by: Spring;
  lidL: Spring;
  lidR: Spring;
  /** From the last expression to the current one, 0 to 1 (a spring, so it can overshoot). */
  blend: Spring;
  from: FacePose;
  to: FacePose;
  /** Identifies `to`, so an equal expression passed again does not restart the blend. */
  toKey: string;
  phase: number;
  drift: number;
  attention: Attention;
  /** Time handed in but not yet stepped: less than one step. */
  pending: number;
}

/** The integration step, in seconds. Small enough that the stiffest spring never rings. */
const STEP = 1 / 240;

function settled(x: number): Spring {
  return { x, v: 0 };
}

function keyOf(expression: PersonaExpression | FacePose | undefined): string {
  return typeof expression === 'object' ? JSON.stringify(expression) : (expression ?? 'neutral');
}

export function createPlayer(options: PlayerOptions = {}): Player {
  const start = options.from ?? { x: 0, y: 0 };
  const face = resolveFace(start.expression);
  return {
    time: 0,
    idle: options.idle ?? true,
    ex: settled(start.x),
    ey: settled(start.y),
    hx: settled(start.x),
    hy: settled(start.y),
    bx: settled(start.x),
    by: settled(start.y),
    lidL: settled(start.blinkLeft ?? 0),
    lidR: settled(start.blinkRight ?? 0),
    blend: settled(1),
    from: face,
    to: face,
    toKey: keyOf(start.expression),
    phase: 0,
    drift: 0,
    attention: createAttention(options.seed ?? 1),
    pending: 0,
  };
}

function spring(
  s: Spring,
  target: number,
  c: { stiffness: number; damping: number; mass: number },
) {
  const a = (-c.stiffness * (s.x - target) - c.damping * s.v) / c.mass;
  s.v += a * STEP;
  s.x += s.v * STEP;
}

/** The idle blink at a moment: shut for `blinkCloseMs`, open again over `blinkOpenMs`. */
function idleBlink(time: number): number {
  const every = IDLE.blinkEveryMs / 1000;
  const close = IDLE.blinkCloseMs / 1000;
  const open = IDLE.blinkOpenMs / 1000;
  const t = time % (every + close + open);
  if (t < every) return 0;
  if (t < every + close) return (t - every) / close;
  return 1 - (t - every - close) / open;
}

/** Breathing, -1 out to 1 in, easing at each end. */
function idleBreath(time: number): number {
  const half = IDLE.breathMs / 1000;
  const u = (time % (half * 2)) / half;
  const k = u <= 1 ? u : 2 - u;
  return -Math.cos(k * Math.PI);
}

/**
 * Moves the player on by `dt` seconds with this input and returns what to draw. One long step and
 * many short ones give the same frame: it always integrates in fixed steps of 1/240 s.
 */
export function stepPlayer(p: Player, input: PlayerInput, dt: number): SceneInput {
  const key = keyOf(input.expression);
  if (key !== p.toKey) {
    p.from = mixFace(p.from, p.to, p.blend.x);
    p.to = resolveFace(input.expression);
    p.toKey = key;
    p.blend = settled(0);
  }
  // Whole steps only; what is left over waits for the next call, so chunking never changes a frame.
  p.pending += Math.max(0, dt);
  while (p.pending >= STEP - 1e-12) {
    p.pending -= STEP;
    const a = p.attention;
    stepAttention(a, input.x, input.y, STEP, p.idle);
    spring(p.ex, input.x + a.gx, SPRINGS.eyes);
    spring(p.ey, input.y + a.gy, SPRINGS.eyes);
    spring(p.hx, input.x + a.gx * a.follow, SPRINGS.head);
    spring(p.hy, input.y + a.gy * a.follow, SPRINGS.head);
    spring(p.bx, input.x, SPRINGS.body);
    spring(p.by, input.y, SPRINGS.body);
    spring(p.lidL, input.blinkLeft ?? 0, SPRINGS.eyes);
    spring(p.lidR, input.blinkRight ?? 0, SPRINGS.eyes);
    spring(p.blend, 1, SPRINGS.face);
    const t = p.blend.x;
    const pulse = p.from.pulse + (p.to.pulse - p.from.pulse) * t;
    if (pulse > 0.001) {
      p.phase = (p.phase + STEP * (p.from.rate + (p.to.rate - p.from.rate) * t)) % 1000;
    }
    if (p.idle) p.drift = (p.drift + STEP) % 100000;
    p.time += STEP;
  }
  return sceneInputOf(p);
}

/** What the player draws right now, without moving it. */
export function sceneInputOf(p: Player): SceneInput {
  const blink = p.idle ? idleBlink(p.time) : 0;
  const glance = p.attention.blink;
  return {
    ex: p.ex.x,
    ey: p.ey.x,
    hx: p.hx.x,
    hy: p.hy.x,
    bx: p.bx.x,
    by: p.by.x,
    blinkL: Math.max(blink, glance, p.lidL.x),
    blinkR: Math.max(blink, glance, p.lidR.x),
    face: mixFace(p.from, p.to, p.blend.x),
    phase: p.phase,
    breath: p.idle ? idleBreath(p.time) : -1,
    drift: p.drift,
  };
}

/**
 * One exact moment: the figure settled on `input` and left alone for `seconds`. What `at` draws.
 */
export function sceneAt(
  seconds: number,
  input: PlayerInput,
  options: PlayerOptions = {},
): SceneInput {
  const p = createPlayer({ ...options, from: input });
  return stepPlayer(p, input, Math.max(0, seconds));
}
