// The whole drawing, as a pure function: stick positions and an expression in, path strings out.
//
// The head is a 3D egg with a pointed chin: a surface of revolution turned by yaw, pitch and roll
// about its neck, projected with perspective, and outlined by the hull of its projected points.
// The two eyes sit on its surface and slide, squash and slip round the edge as it turns. The
// body is flat: a neck and shoulders drawn as one shape that shifts, leans and breathes.
//
// Every function carries a 'worklet' directive so Reanimated can call it on the UI thread. On
// the web it is a plain function.

import type { FacePose } from './expressions';
import type { PersonaPalette } from './theme';

/** The drawing's coordinate system. Both renderers use it as their SVG viewBox. */
export const VIEW = { width: 880, height: 1000 } as const;

export interface SceneInput {
  /** The stick as the eyes see it: first to arrive. -1 to 1, right and down are positive. */
  ex: number;
  ey: number;
  /** The stick as the head sees it. */
  hx: number;
  hy: number;
  /** The stick as the body sees it: last to arrive. */
  bx: number;
  by: number;
  /** 0 open, 1 a thin bar, for each eye, on top of the expression. */
  blinkL: number;
  blinkR: number;
  /** The expression, already blended. */
  face: FacePose;
  /** Where the expression's pulse is in its cycle, in cycles. Grows with time at `face.rate`. */
  phase: number;
  /** -1 to 1, breathing out to in. */
  breath: number;
  /**
   * The idle clock, in seconds. It floats the head, sways it, and carries the motes of light up
   * past it. Hold it still and the persona is still.
   */
  drift: number;
}

export type PathKey =
  | 'aura'
  | 'motes'
  | 'body'
  | 'edge'
  | 'head'
  | 'face'
  | 'bloomL'
  | 'bloomR'
  | 'eyes'
  | 'orbitBack'
  | 'extras';
export type Scene = Record<PathKey, string> & { glow: number };

export type GradientId =
  | 'aura'
  | 'bodyBase'
  | 'bodyLeft'
  | 'bodyRight'
  | 'bodyNeck'
  | 'bodySage'
  | 'bodyBlue'
  | 'bodyEdge'
  | 'fade'
  | 'headBase'
  | 'headRim'
  | 'headJaw'
  | 'faceGlow'
  | 'bloom';

export interface Stop {
  offset: number;
  color: string;
  opacity?: number;
}

export type GradientSpec =
  | {
      id: GradientId;
      kind: 'linear';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      /** In the drawing's own coordinates instead of fractions of the shape it paints. */
      user?: boolean;
      stops: readonly Stop[];
    }
  | {
      id: GradientId;
      kind: 'radial';
      cx: number;
      cy: number;
      r: number;
      stops: readonly Stop[];
    };

export interface LayerStyle {
  key: string;
  path: PathKey;
  fill: string;
  gradient?: GradientId;
  stroke?: string;
  /** Paints the stroke with a gradient instead of `stroke`. */
  strokeGradient?: GradientId;
  strokeWidth?: number;
  opacity?: number;
  /** Its opacity scales with the scene's glow (`opacity` is the value at the reference's 0.75). */
  glow?: boolean;
  /**
   * A Gaussian blur, its standard deviation in the drawing's units. Renderers draw each run of
   * layers with the same blur inside one blurred group.
   */
  blur?: number;
}

/** The gradients the layers use. Renderers put them in `<defs>`. */
export function gradients(p: PersonaPalette): readonly GradientSpec[] {
  const none = (color: string): Stop => ({ offset: 1, color, opacity: 0 });
  const down = { kind: 'linear', x1: 0, y1: 0, x2: 0, y2: 1 } as const;
  return [
    {
      // The haze the persona glows in: warm by the face, paling to nothing well past the head.
      id: 'aura',
      kind: 'radial',
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        // An eased falloff, so the haze has no edge even on a dark page.
        { offset: 0, color: p.aura, opacity: 0.85 },
        { offset: 0.25, color: p.aura, opacity: 0.6 },
        { offset: 0.45, color: p.aura, opacity: 0.34 },
        { offset: 0.65, color: p.aura, opacity: 0.14 },
        { offset: 0.82, color: p.aura, opacity: 0.04 },
        none(p.aura),
      ],
    },
    {
      id: 'headBase',
      ...down,
      stops: [
        { offset: 0, color: p.headTop },
        // Measured down the middle of the clip's head.
        { offset: 0.15, color: p.headMid },
        { offset: 0.45, color: p.headEye },
        { offset: 0.55, color: p.headEye },
        { offset: 0.75, color: p.headLow },
        { offset: 1, color: p.headChin },
      ],
    },
    {
      // The head's edge melts into a pale tint, as in the reference: no outline anywhere.
      id: 'headRim',
      kind: 'radial',
      cx: 0.5,
      cy: 0.44,
      r: 0.58,
      stops: [
        { offset: 0, color: p.rimMid, opacity: 0 },
        { offset: 0.6, color: p.rimMid, opacity: 0 },
        { offset: 0.82, color: p.rimMid, opacity: 0.32 },
        { offset: 1, color: p.rimMid, opacity: 0.8 },
      ],
    },
    {
      // The chin's yellow, climbing a little way up the jaw.
      id: 'headJaw',
      kind: 'radial',
      cx: 0.5,
      cy: 1,
      r: 0.36,
      stops: [
        { offset: 0, color: p.headChin, opacity: 1 },
        { offset: 0.5, color: p.headChin, opacity: 0.5 },
        none(p.headChin),
      ],
    },
    {
      // The light the eyes throw on the face round them.
      id: 'faceGlow',
      kind: 'radial',
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        { offset: 0, color: p.eyeLight, opacity: 0.7 },
        { offset: 0.45, color: p.eyeLight, opacity: 0.42 },
        { offset: 0.75, color: p.eyeLight, opacity: 0.14 },
        none(p.eyeLight),
      ],
    },
    {
      // Each eye's own soft light.
      id: 'bloom',
      kind: 'radial',
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        { offset: 0, color: p.eye, opacity: 0.9 },
        { offset: 0.5, color: p.eye, opacity: 0.7 },
        { offset: 0.72, color: p.eye, opacity: 0.26 },
        none(p.eye),
      ],
    },
    {
      id: 'bodyBase',
      ...down,
      stops: [
        // Measured down the middle of the clip: orange, rose, mauve-beige, slate, pale mint.
        // Long, even blends: no band anywhere reads as a neckline.
        { offset: 0, color: p.neck },
        { offset: 0.33, color: p.neck },
        { offset: 0.47, color: p.chestWarm },
        { offset: 0.61, color: p.dusk },
        { offset: 0.73, color: p.slate },
        { offset: 0.88, color: p.mist },
        { offset: 1, color: p.mist },
      ],
    },
    {
      id: 'bodyLeft',
      kind: 'radial',
      cx: 0.18,
      cy: 0.62,
      r: 0.44,
      stops: [
        { offset: 0, color: p.lavender, opacity: 0.95 },
        { offset: 0.45, color: p.lavender, opacity: 0.65 },
        { offset: 0.75, color: p.periwinkle, opacity: 0.3 },
        none(p.periwinkle),
      ],
    },
    {
      id: 'bodyRight',
      kind: 'radial',
      cx: 0.82,
      cy: 0.62,
      r: 0.4,
      stops: [
        { offset: 0, color: p.lavender, opacity: 0.5 },
        { offset: 0.5, color: p.periwinkle, opacity: 0.3 },
        none(p.periwinkle),
      ],
    },
    {
      id: 'bodyNeck',
      kind: 'radial',
      cx: 0.5,
      cy: 0.4,
      r: 0.36,
      stops: [
        { offset: 0, color: p.neck, opacity: 0.95 },
        { offset: 0.45, color: p.neck, opacity: 0.6 },
        { offset: 0.8, color: p.chestWarm, opacity: 0.15 },
        none(p.chestWarm),
      ],
    },
    {
      id: 'bodySage',
      kind: 'radial',
      // The olive warmth just right of the middle.
      cx: 0.63,
      cy: 0.62,
      r: 0.3,
      stops: [
        { offset: 0, color: p.sage, opacity: 0.95 },
        { offset: 0.5, color: p.sage, opacity: 0.45 },
        none(p.sage),
      ],
    },
    {
      // Cool blue low on the left, as in the clip.
      id: 'bodyBlue',
      kind: 'radial',
      cx: 0.22,
      cy: 0.82,
      r: 0.34,
      stops: [
        { offset: 0, color: p.periwinkle, opacity: 0.85 },
        { offset: 0.5, color: p.periwinkle, opacity: 0.4 },
        none(p.periwinkle),
      ],
    },
    {
      // Light along the edges: yellow up the neck, lavender-white over the shoulders.
      id: 'bodyEdge',
      ...down,
      stops: [
        // Yellow light up the neck; pale lavender over the shoulders and down the sides, which
        // feathers into a white page and reads as rim light on a dark one.
        { offset: 0, color: p.neckEdge, opacity: 0.75 },
        { offset: 0.28, color: p.neckEdge, opacity: 0.75 },
        { offset: 0.42, color: p.shoulderEdge },
        // Gone by the chest, so the sides dissolve rather than draw an outline.
        { offset: 0.62, color: p.shoulderEdge, opacity: 0.7 },
        { offset: 0.8, color: p.shoulderEdge, opacity: 0.15 },
        { offset: 1, color: p.shoulderEdge, opacity: 0 },
      ],
    },
    {
      // The mask the whole drawing is painted through: opaque down to the chest, then eased out to
      // nothing, so the body melts into whatever is behind it (a page, a photo, a gradient).
      id: 'fade',
      kind: 'linear',
      x1: 0,
      y1: 700,
      x2: 0,
      y2: 930,
      user: true,
      // Eased in, so no line marks where the fade begins.
      stops: [
        { offset: 0, color: '#ffffff', opacity: 1 },
        { offset: 0.25, color: '#ffffff', opacity: 0.9 },
        { offset: 0.5, color: '#ffffff', opacity: 0.62 },
        { offset: 0.75, color: '#ffffff', opacity: 0.2 },
        { offset: 0.9, color: '#ffffff', opacity: 0.04 },
        { offset: 1, color: '#ffffff', opacity: 0 },
      ],
    },
  ];
}

/** Layers grouped into runs that share a blur (0 for none), in drawing order. */
export function runs(list: readonly LayerStyle[]): { blur: number; layers: LayerStyle[] }[] {
  const out: { blur: number; layers: LayerStyle[] }[] = [];
  for (const layer of list) {
    const blur = layer.blur ?? 0;
    const last = out[out.length - 1];
    if (last && last.blur === blur) last.layers.push(layer);
    else out.push({ blur, layers: [layer] });
  }
  return out;
}

/** An id-safe name for a blur's filter. */
export function blurId(blur: number): string {
  return `blur-${String(blur).replace('.', '_')}`;
}

/** The layers back to front, and how each is painted. */
export function layers(p: PersonaPalette): readonly LayerStyle[] {
  const edge = (key: string, path: PathKey, gradient: GradientId, width: number, opacity: number) =>
    ({
      key,
      path,
      fill: 'none',
      stroke: p.rimMid,
      strokeGradient: gradient,
      strokeWidth: width,
      opacity,
      blur: 9,
    }) satisfies LayerStyle;
  return [
    { key: 'aura', path: 'aura', fill: p.aura, gradient: 'aura', opacity: 0.75, glow: true },
    { key: 'bodyBase', path: 'body', fill: p.neck, gradient: 'bodyBase', blur: 1.5 },
    { key: 'bodyLeft', path: 'body', fill: p.lavender, gradient: 'bodyLeft', blur: 1.5 },
    { key: 'bodyRight', path: 'body', fill: p.lavender, gradient: 'bodyRight', blur: 1.5 },
    { key: 'bodySage', path: 'body', fill: p.sage, gradient: 'bodySage', blur: 1.5 },
    { key: 'bodyBlue', path: 'body', fill: p.periwinkle, gradient: 'bodyBlue', blur: 1.5 },
    { key: 'bodyNeck', path: 'body', fill: p.neck, gradient: 'bodyNeck', blur: 1.5 },
    // One wide band of light just inside the edge, blurred into a smooth glow: yellow up the
    // neck, the page's own colour over the shoulders so they feather into it.
    edge('edge', 'edge', 'bodyEdge', EDGE * 2, 0.6),
    // The loading dots while they pass behind the head: dimmer, and hidden by it.
    { key: 'orbitBack', path: 'orbitBack', fill: p.eye, opacity: 0.55, blur: 1.5 },
    { key: 'headBase', path: 'head', fill: p.headEye, gradient: 'headBase' },
    {
      key: 'face',
      path: 'face',
      fill: p.eyeLight,
      gradient: 'faceGlow',
      opacity: 0.75,
      glow: true,
    },
    { key: 'headRim', path: 'head', fill: p.rimMid, gradient: 'headRim' },
    { key: 'headJaw', path: 'head', fill: p.headChin, gradient: 'headJaw' },
    {
      key: 'bloomL',
      path: 'bloomL',
      fill: p.eye,
      gradient: 'bloom',
      opacity: 0.75,
      glow: true,
      blur: 3,
    },
    {
      key: 'bloomR',
      path: 'bloomR',
      fill: p.eye,
      gradient: 'bloom',
      opacity: 0.75,
      glow: true,
      blur: 3,
    },
    { key: 'eyes', path: 'eyes', fill: p.eye },
    // The loading dots in front of the head and the notification's ping, with their own light.
    {
      key: 'extrasGlow',
      path: 'extras',
      fill: p.eyeLight,
      opacity: 0.7,
      glow: true,
      blur: 8,
    },
    { key: 'extras', path: 'extras', fill: p.eye },
    // Specks of light drifting up past the head.
    { key: 'motes', path: 'motes', fill: p.mote, opacity: 0.85, blur: 2 },
  ];
}

// --- geometry ---------------------------------------------------------------------------------

// The head, measured from the reference (in the drawing's units): 318 wide, 455 tall.
const RX = 159;
const RZ = 150;
/** Distance from the head's middle up to the crown and down to the chin. */
const UP = 165;
const DOWN = 290;
/** The head turns about a point this far below its middle: the top of the neck. */
const PIVOT = 110;
/** Where the head's middle sits at rest. */
const HEAD_X = 440;
const HEAD_Y = 200;
/** Perspective distance: the reference's `perspective 1500`. */
const FOCAL = 1500;

/** The chin sticks out this far in front of the skull, so turning the head swings it sideways. */
const CHIN_FORWARD = 50;
const YAW = 0.52;
const PITCH_UP = 0.36;
const PITCH_DOWN = 0.28;
const ROLL = -0.15;
/** How far the head slides over the neck at the edge of the stick. */
const SLIDE = 40;

// The eyes: 48 by 62 in the reference, 133 apart, a little below the head's middle.
const EYE_LON = 0.454;
const EYE_V = -0.26;
const EYE_A = 0.172;
const EYE_B = 0.107;

const LON_STEPS = 48;
// Dense near the chin, where the outline turns fastest.
const RING_V = [
  -1, -0.99, -0.975, -0.95, -0.91, -0.86, -0.8, -0.72, -0.56, -0.4, -0.2, 0, 0.2, 0.4, 0.58, 0.72,
  0.84, 0.92, 0.97, 1,
];

function n1(v: number): number {
  'worklet';
  return Math.round(v * 10) / 10;
}

function clamp(v: number, lo: number, hi: number): number {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
}

type Pt = readonly [number, number];
const ORIGIN: Pt = [0, 0];

function at(pts: readonly Pt[], i: number): Pt {
  'worklet';
  return pts[i] ?? ORIGIN;
}

function pt(p: Pt): string {
  'worklet';
  return `${n1(p[0])} ${n1(p[1])}`;
}

function mid(a: Pt, b: Pt): Pt {
  'worklet';
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

/** A closed curve through the midpoints of the polygon's sides, with its corners as controls. */
function closedSmooth(pts: readonly Pt[]): string {
  'worklet';
  const n = pts.length;
  let d = `M${pt(mid(at(pts, n - 1), at(pts, 0)))}`;
  for (let i = 0; i < n; i++) {
    d += `Q${pt(at(pts, i))} ${pt(mid(at(pts, i), at(pts, (i + 1) % n)))}`;
  }
  return `${d}Z`;
}

/** The outline of a set of points (Andrew's monotone chain). */
function hull(points: Pt[]): Pt[] {
  'worklet';
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt): number => {
    'worklet';
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  };
  const lower: Pt[] = [];
  for (const p of points) {
    while (
      lower.length >= 2 &&
      cross(at(lower, lower.length - 2), at(lower, lower.length - 1), p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = at(points, i);
    while (
      upper.length >= 2 &&
      cross(at(upper, upper.length - 2), at(upper, upper.length - 1), p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

interface Cam {
  jx: number;
  jy: number;
  cosYaw: number;
  sinYaw: number;
  cosPitch: number;
  sinPitch: number;
  cosRoll: number;
  sinRoll: number;
}

/**
 * A point on the head, by longitude and height `v` (-1 chin, 0 middle, 1 crown), turned and
 * projected. The head is round above its middle and tapers below it to a rounded point.
 * Returns [screenX, screenY, depth].
 */
function onHead(c: Cam, lon: number, v: number): readonly [number, number, number] {
  'worklet';
  const r = v >= 0 ? Math.sqrt(1 - v * v) : Math.sqrt(1 - (-v) ** 1.8);
  const x = RX * r * Math.sin(lon);
  const y = -(v >= 0 ? UP : DOWN) * v - PIVOT;
  const z = RZ * r * Math.cos(lon) + (v < 0 ? CHIN_FORWARD * (-v) ** 1.5 : 0);
  const x1 = x * c.cosYaw + z * c.sinYaw;
  const z1 = -x * c.sinYaw + z * c.cosYaw;
  const y2 = y * c.cosPitch - z1 * c.sinPitch;
  const z2 = y * c.sinPitch + z1 * c.cosPitch;
  const x3 = x1 * c.cosRoll - y2 * c.sinRoll;
  const y3 = x1 * c.sinRoll + y2 * c.cosRoll;
  const s = FOCAL / (FOCAL - z2);
  return [c.jx + x3 * s, c.jy + y3 * s, z2];
}

interface Lids {
  /** Which eye: -1 left, 1 right. */
  side: number;
  smile: number;
  inner: number;
  outer: number;
  flat: number;
}

/**
 * An eye: a pill-shaped ring on the surface, `a` of longitude by `b` of height, squarer as `e`
 * falls below 1. A smile bends it into a soft arch; the lids cut its top off along a line.
 */
function pill(c: Cam, lon: number, v: number, a: number, b: number, e: number, l: Lids): Pt[] {
  'worklet';
  const out: Pt[] = [];
  const flat = clamp(l.flat, 0, 1);
  const inner = clamp(l.inner, 0, 1);
  const outer = clamp(l.outer, 0, 1);
  const smile = clamp(l.smile, 0, 1.2);
  for (let i = 0; i < 32; i++) {
    const th = (i / 32) * Math.PI * 2;
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    // In units of the eye's half-width and half-height: x -1 to 1, y -1 bottom to 1 top.
    const roundX = Math.sign(cs) * Math.abs(cs) ** e;
    const roundY = Math.sign(sn) * Math.abs(sn) ** e;
    // The happy eye: a band of even thickness along a low arch, its ends rounded, like a ∩. The
    // top half of the ring runs along the band's upper edge, the bottom half along its lower edge.
    const tx = 0.9;
    const ty = -1.24 * cs;
    const tl = Math.hypot(tx, ty);
    const side = Math.sign(sn) * Math.sqrt(Math.max(0, 1 - cs ** 4));
    const end = cs * Math.abs(cs) ** 3;
    const archX = cs * 0.8 + 0.34 * ((-ty / tl) * side + (tx / tl) * end);
    const archY = 0.62 * (1 - cs * cs) - 0.12 + 0.34 * ((tx / tl) * side + (ty / tl) * end);
    // The lid: a straight line across the eye, lower toward the nose or the outer corner.
    const toNose = (1 - l.side * cs) / 2;
    const lid = Math.max(-0.82, 1 - 2 * (flat + inner * toNose + outer * (1 - toNose)));
    const x = roundX + (archX - roundX) * smile;
    const y = Math.min(roundY + (archY - roundY) * smile, lid);
    const p = onHead(c, lon + a * x, v + b * y);
    out.push([p[0], p[1]]);
  }
  return out;
}

/** An open eye's width on screen at rest, in the drawing's units. */
const EYE_REST_WIDTH = 52;

/** A soft oval of light round a ring: its bounding box, grown. */
function bloom(pts: readonly Pt[], k: number, pad: number): string {
  'worklet';
  let x0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // An eye squashed against the head's edge keeps its light tight to it, so none spills
  // past the silhouette.
  const squash = clamp((x1 - x0) / EYE_REST_WIDTH, 0.2, 1);
  const rx = ((x1 - x0) / 2) * k + pad * squash;
  const ry = ((y1 - y0) / 2) * k + pad;
  const out: Pt[] = [];
  for (let i = 0; i < 12; i++) {
    const th = (i / 12) * Math.PI * 2;
    out.push([cx + rx * Math.cos(th) * 1.08, cy + ry * Math.sin(th) * 1.08]);
  }
  return closedSmooth(out);
}

/**
 * The outline moved `d` inward along its normals, so a stroke `2d` wide lies just inside the
 * shape: light along the edge that never spills onto the page.
 */
function inset(pts: readonly Pt[], d: number): Pt[] {
  'worklet';
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const p = at(pts, i);
    const q = at(pts, (i + 1) % n);
    area += p[0] * q[1] - q[0] * p[1];
  }
  const sign = area > 0 ? 1 : -1;
  // Each side's inward normal, then each corner moved so both of its sides are inset by `d`.
  const normals: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = at(pts, i);
    const q = at(pts, (i + 1) % n);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    normals.push([(-sign * (q[1] - p[1])) / len, (sign * (q[0] - p[0])) / len]);
  }
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = at(pts, i);
    const a = at(normals, (i + n - 1) % n);
    const b = at(normals, i);
    // The miter: (a + b) / (1 + a·b), capped so a sharp corner can't throw the point far away.
    const k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    out.push([p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]);
  }
  return out;
}

// --- the scene --------------------------------------------------------------------------------

const REST_EYE = { open: 1, size: 1, smile: 0, inner: 0, outer: 0, flat: 0 };

export function restInput(): SceneInput {
  'worklet';
  return {
    ex: 0,
    ey: 0,
    hx: 0,
    hy: 0,
    bx: 0,
    by: 0,
    blinkL: 0,
    blinkR: 0,
    face: {
      left: REST_EYE,
      right: REST_EYE,
      glow: 0.75,
      tilt: 0,
      nod: 0,
      lookX: 0,
      lookY: 0,
      pulse: 0,
      rate: 1,
    },
    phase: 0,
    breath: 0,
    drift: 0,
  };
}

/**
 * The area the `fade` mask covers, in the drawing's units: the whole view and a margin, so blurs
 * near the edges are not cut. Renderers fill a rectangle this size with the `fade` gradient.
 */
export const MASK = { x: -120, y: -120, width: 1120, height: 1240 } as const;
/**
 * Mid-turn: how far the head leans into the turn (the same way `ROLL` tilts it), and how far the
 * chin dips, in radians.
 */
const ARC_LEAN = -0.09;
const ARC_DIP = 0.07;
/** A path that draws nothing, for a moment with no motes in the air. */
const EMPTY = 'M0 0Z';
/** Seconds for one float up and down, and one sway side to side. */
const FLOAT_S = 6.4;
const SWAY_S = 9.7;
/** The aura's half-width and half-height. */
const AURA_RX = 360;
const AURA_RY = 340;
/** Each mote's lane (beside the head's middle), size, seconds to rise, and start in its cycle. */
const MOTES = [
  { lane: -250, size: 5, period: 9, offset: 0 },
  { lane: 215, size: 4, period: 11, offset: 0.35 },
  { lane: -200, size: 3.2, period: 8, offset: 0.62 },
  { lane: 270, size: 5.5, period: 13, offset: 0.12 },
  { lane: -300, size: 3.6, period: 12, offset: 0.8 },
  { lane: 195, size: 3, period: 10, offset: 0.55 },
] as const;
/** The body's edge light: each stroke inset by half its width, so all of them end at the edge. */
const EDGE = 11;
/**
 * The loading ring, a halo round the crown: its width against the head's, how flat it is, how far
 * down the head it sits (0 the top), and each dot's radius.
 */
const ORBIT_WIDTH = 1.45;
const ORBIT_FLAT = 0.3;
const ORBIT_DROP = 0.2;
const ORBIT_DOT = 15;
/** The notification: the dot's radius and how far its ripple spreads. */
const PING_DOT = 11;
const PING_SPREAD = 46;

/** A circle as a path, drawn clockwise or the other way (a ring is one of each). */
function circle(x: number, y: number, r: number, back = false): string {
  'worklet';
  const sweep = back ? 1 : 0;
  return `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 ${sweep} ${n1(r * 2)} 0a${n1(r)} ${n1(r)} 0 1 ${sweep} ${n1(-r * 2)} 0Z`;
}

/** Rounds a polygon's corners by cutting each one (Chaikin), so the outline has no kinks. */
function rounded(pts: readonly Pt[], passes: number): Pt[] {
  'worklet';
  let cur: Pt[] = [...pts];
  for (let k = 0; k < passes; k++) {
    const next: Pt[] = [];
    const n = cur.length;
    for (let i = 0; i < n; i++) {
      const a = at(cur, i);
      const b = at(cur, (i + 1) % n);
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    cur = next;
  }
  return cur;
}

export function computeScene(i: SceneInput): Scene {
  'worklet';
  const { ex, ey, hx, hy, bx, by, face, phase, breath, drift } = i;
  // Shut eyes (asleep) sit on top of every blink.
  const shut = face.shut ?? 0;
  const blinkL = Math.max(i.blinkL, shut);
  const blinkR = Math.max(i.blinkR, shut);
  const orbit = face.orbit ?? 0;
  const ping = face.ping ?? 0;

  // Idle drift: a slow float and a slower sway, out of step so the motion never repeats exactly.
  const float = Math.sin((drift / FLOAT_S) * Math.PI * 2);
  const sway = Math.sin((drift / SWAY_S) * Math.PI * 2);

  // The expression's pulse: two sines out of step, so a fast pulse reads as speech, not a metronome.
  const turn = phase * Math.PI * 2;
  const pulse = face.pulse * (0.62 * Math.sin(turn) + 0.38 * Math.sin(turn * 1.73 + 1));
  const glow = clamp(face.glow + 0.4 * pulse, 0, 1);

  // Body: shifts and leans with the slowest spring, breathes, lifts as the stick goes up.
  const dx = bx * 16;
  const dy = by * 10 - float * 2;
  const tilt = bx * 0.03;
  const breathe = 1 + 0.012 * breath;
  const lift = (y: number): number => {
    'worklet';
    return 1000 + (y - 1000) * breathe + dy;
  };

  // Head: sits on the neck, turns and nods with the middle spring, tilts with the expression.
  // A turn follows an arc: while the head is ahead of the body (mid-turn) it leans into the turn
  // and the chin dips, then both settle as the body catches up.
  const turning = hx - bx;
  const yaw = hx * YAW;
  const pitch =
    (hy < 0 ? -hy * PITCH_UP : -hy * PITCH_DOWN) +
    face.nod +
    pulse * 0.025 -
    Math.min(1, Math.abs(turning)) * ARC_DIP;
  const roll =
    hx * ROLL +
    face.tilt +
    sway * 0.014 +
    clamp(turning, -1, 1) * ARC_LEAN +
    (face.shake ?? 0) * Math.sin(turn * 2.3 + 0.4);
  const cam: Cam = {
    jx: HEAD_X + dx * 0.6 + hx * SLIDE + sway * 3,
    jy: HEAD_Y + PIVOT + dy * 0.8 + hy * 18 - breath * 3 - float * 6,
    cosYaw: Math.cos(yaw),
    sinYaw: Math.sin(yaw),
    cosPitch: Math.cos(pitch),
    sinPitch: Math.sin(pitch),
    cosRoll: Math.cos(roll),
    sinRoll: Math.sin(roll),
  };

  // --- head: the outline of every point on the surface
  const cloud: Pt[] = [];
  for (const v of RING_V) {
    for (let s = 0; s < LON_STEPS; s++) {
      const p = onHead(cam, (s / LON_STEPS) * Math.PI * 2, v);
      cloud.push([p[0], p[1]]);
    }
  }
  const head = closedSmooth(rounded(hull(cloud), 2));
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of cloud) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const headCx = (minX + maxX) / 2;
  const headCy = (minY + maxY) / 2;
  const headW = maxX - minX;
  const headH = maxY - minY;

  // --- loading: three dots on a tilted halo round the crown; the near half passes in front
  let orbitBack = '';
  let extras = '';
  const spin = turn;
  if (orbit > 0.01) {
    const rx = (headW / 2) * ORBIT_WIDTH;
    const ry = rx * ORBIT_FLAT;
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * Math.PI * 2) / 3;
      const lx = rx * Math.cos(a);
      const ly = ry * Math.sin(a);
      const x = headCx + lx * cr - ly * sr;
      const y = minY + headH * ORBIT_DROP + lx * sr + ly * cr;
      const near = Math.sin(a);
      const r = ORBIT_DOT * orbit * (1 + 0.28 * near);
      if (r < 0.3) continue;
      if (near >= 0) extras += circle(x, y, r);
      else orbitBack += circle(x, y, r);
    }
  }

  // --- notify: a dot beside the head, a ripple spreading from it on the pulse's clock
  if (ping > 0.01) {
    const x = headCx + headW * 0.62;
    const y = headCy - headH * 0.36;
    const r = PING_DOT * ping * (1 + 0.08 * Math.sin(turn * 2));
    extras += circle(x, y, r);
    const f = phase - Math.floor(phase);
    const ring = r + 4 + PING_SPREAD * f;
    const width = 5 * (1 - f) * ping;
    if (width > 0.3) extras += circle(x, y, ring) + circle(x, y, ring - width, true);
  }

  // --- eyes: they slide ahead of the head, each blinks on its own, the expression shapes them
  // While loading, the eyes follow the leading dot round.
  const chase = orbit * Math.cos(spin);
  const lead = clamp((ex - hx) * 0.8 + face.lookX * 0.14 + chase * 0.18, -0.26, 0.26);
  const eyeV =
    EYE_V -
    clamp((ey - hy) * 0.16 + face.lookY * 0.08 - orbit * Math.sin(spin) * 0.04, -0.16, 0.16);
  const swell = 1 + 0.05 * pulse;
  const eye = (side: number, blink: number, pose: FacePose['left']): Pt[] => {
    'worklet';
    const size = Math.max(0.3, pose.size) * swell;
    const wide = EYE_A * size * (1 + 0.22 * blink);
    const tall = EYE_B * size * clamp(pose.open, 0.1, 1.6) * (1 - 0.8 * blink);
    // The eye never slides past the side of the head that faces us.
    const limb = Math.PI / 2 - 0.1 - wide;
    const lon = clamp(side * EYE_LON + lead, -limb - yaw, limb - yaw);
    return pill(cam, lon, eyeV, wide, tall, 1 - 0.3 * blink, {
      side,
      smile: pose.smile,
      inner: pose.inner,
      outer: pose.outer,
      flat: pose.flat,
    });
  };
  const left = eye(-1, blinkL, face.left);
  const right = eye(1, blinkR, face.right);
  const eyes = closedSmooth(left) + closedSmooth(right);

  // --- the light the eyes throw on the face: a patch of surface that stops at the head's edge
  const facing = Math.PI / 2 - 0.16;
  const glowPts: Pt[] = [];
  for (let s = 0; s < 20; s++) {
    const th = (s / 20) * Math.PI * 2;
    const lon = clamp(lead + 0.98 * Math.cos(th), -facing - yaw, facing - yaw);
    const p = onHead(cam, lon, eyeV + 0.02 + 0.34 * Math.sin(th));
    glowPts.push([p[0], p[1]]);
  }

  // --- body: the neck follows the head, the shoulders stay put
  const cn = 440 + dx + (cam.jx - 440 - dx) * 0.3;
  // The neck's top is tied to the head and sits low and narrow inside it, under the skull: however
  // the head turns, tilts or slides, the neck only shows below the jaw, never beside the cheek.
  const top = cn + (cam.jx - cn) * 0.7;
  const topY = cam.jy - PIVOT + 105;
  const sx = (x: number): number => {
    'worklet';
    return 440 + dx + (x - 440) * Math.cos(tilt) * (1 - 0.04 * Math.abs(bx));
  };
  const bodyLeft: Pt[] = [
    [top - 76, topY],
    [cn - 92, lift(500)],
    [cn - 102, lift(560)],
    [sx(225) - dx * 0.2, lift(628 - tilt * 140)],
    [sx(95), lift(700 - tilt * 200)],
    [sx(40), lift(745 - tilt * 200)],
    [sx(25), lift(810)],
    [sx(25), lift(1100)],
  ];
  const bodyRight: Pt[] = [
    [sx(855), lift(1100)],
    [sx(855), lift(810)],
    [sx(840), lift(745 + tilt * 200)],
    [sx(785), lift(700 + tilt * 200)],
    [sx(655) - dx * 0.2, lift(628 + tilt * 140)],
    [cn + 102, lift(560)],
    [cn + 92, lift(500)],
    [top + 76, topY],
  ];
  const shape = [...bodyLeft, ...bodyRight];
  const body = closedSmooth(shape);

  // --- the aura: an oval of light centred on the face, following the head
  // Centred low on the face, so its top has faded out before the top of the drawing.
  const centre = onHead(cam, 0, -0.5);
  const aura: Pt[] = [];
  for (let s = 0; s < 12; s++) {
    const th = (s / 12) * Math.PI * 2;
    aura.push([centre[0] + AURA_RX * Math.cos(th), centre[1] + AURA_RY * Math.sin(th)]);
  }

  // --- motes: each rises on its own lane and clock, swelling in and shrinking away
  let motes = '';
  for (const m of MOTES) {
    const t = (drift / m.period + m.offset) % 1;
    const r = m.size * Math.sin(t * Math.PI);
    if (r < 0.3) continue;
    const x = cam.jx + m.lane + 10 * Math.sin(t * Math.PI * 2 + m.offset * 7);
    const y = 560 - t * 520;
    motes += `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(r * 2)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-r * 2)} 0Z`;
  }

  return {
    aura: closedSmooth(aura),
    motes: motes || EMPTY,
    body,
    edge: closedSmooth(inset(shape, EDGE)),
    head,
    face: closedSmooth(glowPts),
    bloomL: bloom(left, 1.12, 16),
    bloomR: bloom(right, 1.12, 16),
    eyes,
    orbitBack: orbitBack || EMPTY,
    extras: extras || EMPTY,
    glow,
  };
}
