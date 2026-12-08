// OKLCH for the colour field. The field paints hue round the circle and colourfulness outward at
// one lightness (the tone); a handle's colour is the field's colour under it, so what you see is
// what you pick.

import { darkPalette, lightPalette, type PersonaPalette, tintPalette } from 'persona-avatar/web';
import type { Backdrop, Look, Picks } from './store';

export type Lch = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055;

export function oklchToRgb([L, C, h]: Lch): [number, number, number] {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function hexToOklch(hex: string): Lch | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return null;
  const [r, g, b] = [0, 2, 4].map((i) =>
    toLinear(Number.parseInt(m[1]?.slice(i, i + 2) ?? '0', 16) / 255),
  ) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

const byte = (c: number) => Math.round(Math.min(1, Math.max(0, c)) * 255);

export function rgbHex(rgb: [number, number, number]): string {
  return `#${rgb.map((c) => byte(c).toString(16).padStart(2, '0')).join('')}`;
}

/** The field: the top is this hue, and it runs clockwise. */
const HUE_AT_TOP = 20;
/** Colourfulness at the rim; the middle is nearly grey. */
const RIM_CHROMA = 0.165;
const MIDDLE_CHROMA = 0.012;

/** The colour at a point of the field: `angle` in degrees clockwise from the top, `reach` 0 to 1. */
export function fieldColour(angle: number, reach: number, tone: number): Lch {
  const r = Math.min(1, Math.max(0, reach));
  return [tone, MIDDLE_CHROMA + (RIM_CHROMA - MIDDLE_CHROMA) * r, (HUE_AT_TOP + angle + 360) % 360];
}

/** Where a colour sits on the field. Lightness is the tone's, so it is not part of the place. */
export function fieldPlace(hex: string): { angle: number; reach: number } {
  const lch = hexToOklch(hex);
  if (!lch) return { angle: 0, reach: 0 };
  return {
    angle: (lch[2] - HUE_AT_TOP + 360) % 360,
    reach: Math.min(1, Math.max(0, (lch[1] - MIDDLE_CHROMA) / (RIM_CHROMA - MIDDLE_CHROMA))),
  };
}

export function fieldHex(angle: number, reach: number, tone: number): string {
  return rgbHex(oklchToRgb(fieldColour(angle, reach, tone)));
}

/** Paints the round field into `data` (square, `size` pixels a side), with a fine grain. */
export function paintField(data: Uint8ClampedArray, size: number, tone: number): void {
  const half = size / 2;
  let seed = 9;
  const grain = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 7;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - half;
      const dy = y + 0.5 - half;
      const reach = Math.hypot(dx, dy) / half;
      const i = (y * size + x) * 4;
      if (reach > 1.02) {
        data[i + 3] = 0;
        continue;
      }
      const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const [r, g, b] = oklchToRgb(fieldColour(angle, reach, tone));
      const n = grain();
      data[i] = byte(r) + n;
      data[i + 1] = byte(g) + n;
      data[i + 2] = byte(b) + n;
      // A soft edge, a pixel and a half wide.
      data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (1.02 - reach) * (half / 1.5))));
    }
  }
}

/** The default's three anchor colours, for handles that have not moved. */
export function defaultPicks(base: PersonaPalette): Record<keyof Picks, string> {
  return { head: base.headEye, body: base.lavender, aura: base.aura };
}

const STAGE: Record<Exclude<Backdrop, 'page' | 'clear'>, string> = {
  night: '#0c0b12',
  paper: '#f6f1e8',
};

/** The palette a look draws with, on this backdrop, in this theme. */
export function paletteOf(look: Look, scheme: 'light' | 'dark'): PersonaPalette {
  const dark =
    look.backdrop === 'night' ? true : look.backdrop === 'paper' ? false : scheme === 'dark';
  const base = dark ? darkPalette : lightPalette;
  const tinted = tintPalette(base, {
    head: look.tint.head ?? undefined,
    body: look.tint.body ?? undefined,
    aura: look.tint.aura ?? undefined,
  });
  return {
    ...tinted,
    stage:
      look.backdrop === 'night' || look.backdrop === 'paper' ? STAGE[look.backdrop] : tinted.stage,
    aura: look.halo ? tinted.aura : 'transparent',
    mote: look.motes ? tinted.mote : 'transparent',
  };
}

/** The backdrop's fill for exports; `null` is see-through. */
export function backdropFill(look: Look, scheme: 'light' | 'dark'): string | null {
  if (look.backdrop === 'clear') return null;
  return paletteOf(look, scheme).stage;
}
