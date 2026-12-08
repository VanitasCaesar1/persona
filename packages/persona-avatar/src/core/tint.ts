// A whole palette from up to three colours. Each colour of the default sits in a group (head,
// body, aura) at some distance from that group's anchor: lighter or darker, more or less
// colourful, a little round the hue circle. A new anchor keeps every distance, in OKLCH, so the
// light the default has (a pale crown, the colour strongest at the eyes, warmer to the chin)
// survives any hue.

import type { PersonaPalette } from './theme';

export interface Tint {
  /** The head's main colour, where the eyes sit. The default is coral. */
  head?: string;
  /** The chest's main colour. The default is lavender. */
  body?: string;
  /** The haze round the head, and the motes. */
  aura?: string;
}

type Key = keyof PersonaPalette;

/** Each group's anchor first, then the colours that follow it. */
const GROUPS: Record<keyof Tint, readonly Key[]> = {
  head: [
    'headEye',
    'headTop',
    'headMid',
    'headLow',
    'headChin',
    'rimMid',
    'eyeLight',
    'neck',
    'neckEdge',
    'chestWarm',
  ],
  body: ['lavender', 'periwinkle', 'slate', 'dusk', 'sage', 'mist', 'shoulderEdge'],
  aura: ['aura', 'mote'],
};

type Lch = [number, number, number];

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055;

function rgbToOklch([r, g, b]: [number, number, number]): Lch {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

function oklchToRgb([L, C, h]: Lch): [number, number, number] {
  const A = C * Math.cos((h * Math.PI) / 180);
  const B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const inGamut = (rgb: number[]) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** OKLCH to hex, taking colour away (never lightness) until it fits in sRGB. */
function toHex(lch: Lch): string {
  const [L, C, h] = lch;
  let lo = 0;
  let hi = C;
  let rgb = oklchToRgb([L, C, h]);
  if (!inGamut(rgb)) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToRgb([L, mid, h]))) lo = mid;
      else hi = mid;
    }
    rgb = oklchToRgb([L, lo, h]);
  }
  const byte = (c: number) =>
    Math.round(Math.min(1, Math.max(0, c)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${rgb.map(byte).join('')}`;
}

/** The colour as OKLCH, or null when it is not a hex colour. */
export function oklch(color: string): Lch | null {
  const rgb = parseHex(color);
  return rgb ? rgbToOklch(rgb) : null;
}

/** OKLCH back to a hex colour, inside sRGB. */
export function hexFromOklch(l: number, c: number, h: number): string {
  return toHex([l, c, h]);
}

/**
 * The palette `base` recoloured: each colour keeps its distance from its group's anchor, which
 * moves to the colour given. Groups left out, and colours that are not hex, stay as they are.
 */
export function tintPalette(base: PersonaPalette, tint: Tint): PersonaPalette {
  const out: PersonaPalette = { ...base };
  for (const group of Object.keys(GROUPS) as (keyof Tint)[]) {
    const wanted = tint[group];
    const keys = GROUPS[group];
    const anchorKey = keys[0];
    if (!wanted || !anchorKey) continue;
    const from = oklch(base[anchorKey]);
    const to = oklch(wanted);
    if (!from || !to) continue;
    // A grey anchor carries no hue to turn: the group goes to the new hue at its own distances.
    const turn = to[2] - from[2];
    const scale = from[1] > 0.02 ? to[1] / from[1] : 1;
    for (const key of keys) {
      const own = oklch(base[key]);
      if (!own) continue;
      const L = Math.min(0.985, Math.max(0.05, own[0] + (to[0] - from[0])));
      const C = from[1] > 0.02 ? own[1] * scale : to[1];
      const h = (own[2] + turn + 360) % 360;
      out[key] = key === anchorKey ? wanted.toLowerCase() : toHex([L, Math.min(0.37, C), h]);
    }
  }
  return out;
}
