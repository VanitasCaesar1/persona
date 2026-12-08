// One moment as a standalone SVG document: the same layers, gradients, blurs and fade the
// renderers draw, written out as a string. For files, servers, and drawing onto a canvas.

import {
  blurId,
  computeScene,
  gradients,
  layers,
  MASK,
  runs,
  type Scene,
  type SceneInput,
  VIEW,
} from './scene';
import type { PersonaPalette } from './theme';

export interface SvgOptions {
  /** Width in pixels; the height follows. Default 880, the drawing's own width. */
  size?: number;
  /** A colour to fill behind it. Default none: transparent. */
  background?: string;
  /** Prefixes the ids inside, so several documents can be inlined on one page. Default `persona`. */
  id?: string;
}

function attr(value: string | number): string {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** One moment, from a scene's input (or a scene already computed), as an SVG document. */
export function toSvg(
  input: SceneInput | Scene,
  palette: PersonaPalette,
  options: SvgOptions = {},
): string {
  const scene: Scene = 'aura' in input ? input : computeScene(input);
  const width = options.size ?? VIEW.width;
  const height = (width * VIEW.height) / VIEW.width;
  const id = options.id ?? 'persona';
  const ref = (name: string) => `url(#${id}-${name})`;

  const defs: string[] = [];
  for (const g of gradients(palette)) {
    const stops = g.stops
      .map(
        (s) =>
          `<stop offset="${s.offset}" stop-color="${attr(s.color)}" stop-opacity="${s.opacity ?? 1}"/>`,
      )
      .join('');
    defs.push(
      g.kind === 'radial'
        ? `<radialGradient id="${id}-${g.id}" cx="${g.cx}" cy="${g.cy}" r="${g.r}">${stops}</radialGradient>`
        : `<linearGradient id="${id}-${g.id}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" gradientUnits="${g.user ? 'userSpaceOnUse' : 'objectBoundingBox'}">${stops}</linearGradient>`,
    );
  }
  const groups = runs(layers(palette));
  const blurs = new Set<number>();
  for (const run of groups) {
    if (run.blur <= 0 || blurs.has(run.blur)) continue;
    blurs.add(run.blur);
    defs.push(
      `<filter id="${id}-${blurId(run.blur)}" filterUnits="userSpaceOnUse" x="-100" y="-100" width="${VIEW.width + 200}" height="${VIEW.height + 200}"><feGaussianBlur stdDeviation="${run.blur}"/></filter>`,
    );
  }
  defs.push(
    `<mask id="${id}-mask" maskUnits="userSpaceOnUse" x="${MASK.x}" y="${MASK.y}" width="${MASK.width}" height="${MASK.height}"><rect x="${MASK.x}" y="${MASK.y}" width="${MASK.width}" height="${MASK.height}" fill="${ref('fade')}"/></mask>`,
  );

  const body: string[] = [];
  for (const run of groups) {
    const paths = run.layers.map((layer) => {
      const opacity = layer.glow
        ? Math.min(1, ((layer.opacity ?? 1) * scene.glow) / 0.75)
        : (layer.opacity ?? 1);
      const fill = layer.gradient ? ref(layer.gradient) : (layer.fill ?? 'none');
      const stroke = layer.strokeGradient ? ref(layer.strokeGradient) : layer.stroke;
      return `<path d="${attr(scene[layer.path])}" fill="${attr(fill)}"${
        stroke
          ? ` stroke="${attr(stroke)}" stroke-width="${layer.strokeWidth ?? 1}" stroke-linecap="round" stroke-linejoin="round"`
          : ''
      } opacity="${Number(opacity.toFixed(3))}"/>`;
    });
    body.push(
      run.blur > 0 ? `<g filter="${ref(blurId(run.blur))}">${paths.join('')}</g>` : paths.join(''),
    );
  }

  const background = options.background
    ? `<rect width="${VIEW.width}" height="${VIEW.height}" fill="${attr(options.background)}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Number(height.toFixed(2))}" viewBox="0 0 ${VIEW.width} ${VIEW.height}"><defs>${defs.join('')}</defs>${background}<g mask="${ref('mask')}">${body.join('')}</g></svg>`;
}
