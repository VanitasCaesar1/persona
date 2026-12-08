// Expressions: a few numbers per eye and a few for the whole face. Every expression is a plain
// pose, so moving from one to the next is a straight blend of numbers on a spring.

/** One eye. Every field is 0 at rest except `open` and `size`, which are 1. */
export interface EyePose {
  /** How tall the eye is: 1 normal, above 1 wide open, toward 0 a slit. */
  open: number;
  /** How big the eye is overall. */
  size: number;
  /** 0 a round eye, 1 a happy arch. */
  smile: number;
  /** A lid that drops toward the nose, 0 to 1 of the eye's height: cross, focused. */
  inner: number;
  /** A lid that drops toward the outer corner: sad, worried. */
  outer: number;
  /** A level lid lowered from the top: sleepy, bored, sceptical. */
  flat: number;
}

/** The whole face. */
export interface FacePose {
  left: EyePose;
  right: EyePose;
  /** The light round the eyes, 0 to 1. */
  glow: number;
  /** Head tilt in radians, positive to the persona's left (clockwise on screen). */
  tilt: number;
  /** Head nod in radians, positive chin up. */
  nod: number;
  /** Where the eyes look within the face, -1 to 1, on top of the stick. */
  lookX: number;
  lookY: number;
  /** How strongly the glow, eye size and head pulse, 0 to 1. */
  pulse: number;
  /** Pulses per second. */
  rate: number;
  /** 0 to 1: three dots circling the head, the eyes following the leading one. Runs on the pulse's clock. */
  orbit?: number;
  /** 0 to 1: a dot pinging beside the head, with a ripple. Runs on the pulse's clock. */
  ping?: number;
  /** 0 to 1: both eyes shut, on top of the blinks. */
  shut?: number;
  /** A fine tremble of the head, in radians of roll. Runs on the pulse's clock. */
  shake?: number;
}

export type PersonaExpression =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'sad'
  | 'annoyed'
  | 'sleepy'
  | 'curious'
  | 'thinking'
  | 'listening'
  | 'speaking'
  | 'loading'
  | 'notify'
  | 'asleep'
  | 'alert';

const EYE: EyePose = { open: 1, size: 1, smile: 0, inner: 0, outer: 0, flat: 0 };

function face(
  eyes: Partial<EyePose>,
  rest: Partial<Omit<FacePose, 'left' | 'right'>> & {
    left?: Partial<EyePose>;
    right?: Partial<EyePose>;
  } = {},
): FacePose {
  const { left, right, ...whole } = rest;
  return {
    left: { ...EYE, ...eyes, ...left },
    right: { ...EYE, ...eyes, ...right },
    glow: 0.75,
    tilt: 0,
    nod: 0,
    lookX: 0,
    lookY: 0,
    pulse: 0,
    rate: 1,
    ...whole,
  };
}

/**
 * The built-in expressions. An assistant's states come after the moods: listening and speaking,
 * then four with motion of their own (loading, notify, asleep, alert).
 */
export const EXPRESSIONS: Readonly<Record<PersonaExpression, FacePose>> = {
  neutral: face({}),
  happy: face({ smile: 1, size: 1.06 }, { glow: 0.95, tilt: 0.06, nod: 0.07 }),
  surprised: face({ open: 1.3, size: 1.16 }, { glow: 1, nod: 0.1 }),
  sad: face({ outer: 0.5, open: 0.92, size: 0.95 }, { glow: 0.4, nod: -0.15, lookY: 0.6 }),
  annoyed: face({ inner: 0.55, flat: 0.12 }, { glow: 0.6, nod: -0.04 }),
  sleepy: face(
    { flat: 0.6, size: 0.98 },
    { glow: 0.3, tilt: 0.1, nod: -0.12, lookY: 0.3, pulse: 0.12, rate: 0.25 },
  ),
  curious: face(
    {},
    {
      left: { open: 1.12, size: 1.1 },
      right: { open: 0.86, flat: 0.2, size: 0.96 },
      glow: 0.85,
      tilt: 0.17,
      lookX: 0.5,
    },
  ),
  thinking: face(
    { flat: 0.18 },
    { glow: 0.7, tilt: -0.08, lookX: -0.6, lookY: -0.6, pulse: 0.2, rate: 0.55 },
  ),
  listening: face({ open: 1.05 }, { glow: 0.85, tilt: 0.05, pulse: 0.16, rate: 0.75 }),
  speaking: face({}, { glow: 0.82, pulse: 0.3, rate: 3.4 }),
  loading: face({ open: 0.96 }, { glow: 0.8, nod: 0.04, pulse: 0.06, rate: 0.7, orbit: 1 }),
  notify: face(
    { open: 1.1, size: 1.04 },
    { glow: 0.9, tilt: -0.07, lookX: 0.55, lookY: -0.45, pulse: 0.08, rate: 0.9, ping: 1 },
  ),
  asleep: face(
    { size: 0.96 },
    { glow: 0.22, tilt: 0.16, nod: -0.22, lookY: 0.4, pulse: 0.1, rate: 0.2, shut: 1 },
  ),
  alert: face(
    { open: 1.4, size: 1.12 },
    { glow: 1, nod: 0.16, pulse: 0.22, rate: 5.2, shake: 0.018 },
  ),
};

/** Every built-in expression's name, in a sensible order for a picker. */
export const EXPRESSION_NAMES = Object.keys(EXPRESSIONS) as readonly PersonaExpression[];

/** A name or a pose of your own. */
export function resolveFace(expression: PersonaExpression | FacePose | undefined): FacePose {
  if (!expression) return EXPRESSIONS.neutral;
  return typeof expression === 'string'
    ? (EXPRESSIONS[expression] ?? EXPRESSIONS.neutral)
    : expression;
}

function mixEye(a: EyePose, b: EyePose, t: number): EyePose {
  'worklet';
  return {
    open: a.open + (b.open - a.open) * t,
    size: a.size + (b.size - a.size) * t,
    smile: a.smile + (b.smile - a.smile) * t,
    inner: a.inner + (b.inner - a.inner) * t,
    outer: a.outer + (b.outer - a.outer) * t,
    flat: a.flat + (b.flat - a.flat) * t,
  };
}

/** The pose `t` of the way from `a` to `b`. A spring's overshoot carries a little past `b`. */
export function mixFace(a: FacePose, b: FacePose, t: number): FacePose {
  'worklet';
  const out: FacePose = {
    left: mixEye(a.left, b.left, t),
    right: mixEye(a.right, b.right, t),
    glow: a.glow + (b.glow - a.glow) * t,
    tilt: a.tilt + (b.tilt - a.tilt) * t,
    nod: a.nod + (b.nod - a.nod) * t,
    lookX: a.lookX + (b.lookX - a.lookX) * t,
    lookY: a.lookY + (b.lookY - a.lookY) * t,
    pulse: a.pulse + (b.pulse - a.pulse) * t,
    rate: a.rate + (b.rate - a.rate) * t,
  };
  // The effects only when either pose has them, so a 0.2 pose blends to exactly itself.
  if (a.orbit !== undefined || b.orbit !== undefined) out.orbit = mix(a.orbit, b.orbit, t);
  if (a.ping !== undefined || b.ping !== undefined) out.ping = mix(a.ping, b.ping, t);
  if (a.shut !== undefined || b.shut !== undefined) out.shut = mix(a.shut, b.shut, t);
  if (a.shake !== undefined || b.shake !== undefined) out.shake = mix(a.shake, b.shake, t);
  return out;
}

/** An optional field's blend; missing is 0. */
function mix(a: number | undefined, b: number | undefined, t: number): number {
  'worklet';
  const from = a ?? 0;
  return from + ((b ?? 0) - from) * t;
}
