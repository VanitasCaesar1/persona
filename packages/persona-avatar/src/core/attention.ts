// What the persona does with its eyes between inputs: a pure stepper, advanced once a frame by
// both renderers, so the web and React Native behave the same and tests can drive it.
//
// - Left still for a moment, it glances: mostly small looks round the point it was given, now and
//   then a look away (the head turns a little with it). Any input ends the glance at once.
// - A big jump of the gaze comes with a blink, the way people blink with a large eye movement.
//
// Every function carries a 'worklet' directive so Reanimated can run it on the UI thread.

export interface Attention {
  /** Where the eyes glance, added to the stick: -1 to 1 like the stick. Hold it as a target. */
  gx: number;
  gy: number;
  /** How far the head goes with the glance, 0 to 1 of `gx` and `gy`. */
  follow: number;
  /** 0 open to 1 shut: a blink this frame, on top of the idle blink. */
  blink: number;

  /** The clock, in seconds. */
  t: number;
  /** Seconds since the stick last moved. */
  still: number;
  /** The stick last frame. */
  lastX: number;
  lastY: number;
  /** How far the stick has travelled lately, decaying: a big, quick jump crosses the threshold. */
  travel: number;
  /** When the next glance starts, and when the current one ends (both on the clock). */
  nextGlance: number;
  glanceEnd: number;
  /** When the last triggered blink started, on the clock; -1 for none. */
  blinkStart: number;
  /** The random generator's state. */
  seed: number;
}

/** Timings and sizes. */
export const ATTENTION = {
  /** Seconds of stillness before the first glance. */
  settle: 2.2,
  /** Seconds between glances: the shortest and the longest. */
  gapMin: 1.6,
  gapMax: 4.2,
  /** Seconds a small glance holds, and a look away. */
  holdSmall: [0.5, 1.1],
  holdAway: [0.8, 1.6],
  /** How often a glance is a look away rather than a small one. */
  awayChance: 0.28,
  /** How far a small glance goes, and a look away. */
  small: { x: 0.16, y: 0.1 },
  away: { x: 0.55, y: 0.22 },
  /** The head turns this much of a look away with the eyes; a small glance is eyes only. */
  awayFollow: 0.35,
  /** Stick travel (in stick units, within about a quarter second) that brings a blink. */
  blinkTravel: 0.95,
  /** How fast `travel` fades, in seconds. */
  travelFade: 0.22,
  /** No blink sooner than this after the last one, in seconds. */
  blinkRest: 1.3,
  /** A triggered blink: seconds to shut, and to open again. */
  blinkClose: 0.06,
  blinkOpen: 0.11,
  /** Below this much movement in a frame, the stick counts as still. */
  jitter: 0.002,
} as const;

/** A fresh state. The seed makes the glances repeatable: give each persona its own. */
export function createAttention(seed = 1): Attention {
  'worklet';
  const a: Attention = {
    gx: 0,
    gy: 0,
    follow: 0,
    blink: 0,
    t: 0,
    still: 0,
    lastX: 0,
    lastY: 0,
    travel: 0,
    nextGlance: 0,
    glanceEnd: -1,
    blinkStart: -1,
    seed: seed >>> 0 || 1,
  };
  a.nextGlance = ATTENTION.settle + random(a) * ATTENTION.gapMin;
  return a;
}

/** A number from 0 to 1 (mulberry32), advancing the state's seed. */
function random(a: Attention): number {
  'worklet';
  a.seed = (a.seed + 0x6d2b79f5) >>> 0;
  let r = a.seed;
  r = Math.imul(r ^ (r >>> 15), r | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
}

function between(a: Attention, range: readonly [number, number]): number {
  'worklet';
  return range[0] + random(a) * (range[1] - range[0]);
}

/**
 * Moves the state on by `dt` seconds, given where the stick is. `alive` turns the glances on (it
 * is the persona's `idle`); a blink on a big jump happens either way. Mutates and returns `a`.
 */
export function stepAttention(
  a: Attention,
  x: number,
  y: number,
  dt: number,
  alive: boolean,
): Attention {
  'worklet';
  const step = Math.min(0.1, Math.max(0, dt));
  // The first frame only learns where the stick starts: mounting off-centre is not a jump.
  if (a.t === 0) {
    a.lastX = x;
    a.lastY = y;
  }
  a.t += step;

  // --- the stick: has it moved, and how far lately?
  const moved = Math.hypot(x - a.lastX, y - a.lastY);
  a.lastX = x;
  a.lastY = y;
  a.travel = a.travel * Math.exp(-step / ATTENTION.travelFade) + moved;
  if (moved > ATTENTION.jitter) {
    a.still = 0;
    // Input wins: drop any glance and wait for the stick to settle again.
    a.gx = 0;
    a.gy = 0;
    a.follow = 0;
    a.glanceEnd = -1;
    a.nextGlance = a.t + ATTENTION.settle;
  } else {
    a.still += step;
  }

  // --- a blink with a big, quick jump of the gaze
  if (
    a.travel > ATTENTION.blinkTravel &&
    (a.blinkStart < 0 || a.t - a.blinkStart > ATTENTION.blinkRest)
  ) {
    a.blinkStart = a.t;
    a.travel = 0;
  }

  // --- glances while it is left alone
  if (!alive) {
    a.gx = 0;
    a.gy = 0;
    a.follow = 0;
    a.glanceEnd = -1;
  } else if (a.glanceEnd >= 0 && a.t >= a.glanceEnd) {
    // Back to the point it was given; the next glance comes after a gap.
    const wasAway = a.follow > 0;
    a.gx = 0;
    a.gy = 0;
    a.follow = 0;
    a.glanceEnd = -1;
    a.nextGlance = a.t + ATTENTION.gapMin + random(a) * (ATTENTION.gapMax - ATTENTION.gapMin);
    if (wasAway) startBlink(a);
  } else if (a.glanceEnd < 0 && a.t >= a.nextGlance) {
    const away = random(a) < ATTENTION.awayChance;
    const reach = away ? ATTENTION.away : ATTENTION.small;
    const side = random(a) < 0.5 ? -1 : 1;
    // Away looks go sideways and a little up; small ones anywhere close.
    a.gx = side * reach.x * (0.6 + 0.4 * random(a));
    a.gy = away ? -reach.y * random(a) : (random(a) * 2 - 1) * reach.y;
    a.follow = away ? ATTENTION.awayFollow : 0;
    a.glanceEnd = a.t + between(a, away ? ATTENTION.holdAway : ATTENTION.holdSmall);
    if (away) startBlink(a);
  }

  // --- the blink's shape: quick to shut, a little slower to open
  a.blink = 0;
  if (a.blinkStart >= 0) {
    const since = a.t - a.blinkStart;
    if (since < ATTENTION.blinkClose) a.blink = since / ATTENTION.blinkClose;
    else if (since < ATTENTION.blinkClose + ATTENTION.blinkOpen)
      a.blink = 1 - (since - ATTENTION.blinkClose) / ATTENTION.blinkOpen;
  }
  return a;
}

function startBlink(a: Attention) {
  'worklet';
  if (a.blinkStart < 0 || a.t - a.blinkStart > ATTENTION.blinkRest) a.blinkStart = a.t;
}
