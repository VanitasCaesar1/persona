// Exports. A still is the live figure as it is this moment; a GIF or MP4 is the script played by
// the package's deterministic player, frame by frame, so every export of one script is the same.

import {
  createPlayer,
  EXPRESSIONS,
  type FacePose,
  type PersonaExpression,
  type PersonaPalette,
  stepPlayer,
  toSvg,
  VIEW,
} from 'persona-avatar/web';
import { type Beat, beatAt, GAZE_AT, lengthOf } from './store';

export type Format = 'png' | 'svg' | 'gif' | 'mp4';

/** An expression with the look's glow folded in. */
export function poseOf(name: PersonaExpression, glow: number): FacePose {
  const pose = EXPRESSIONS[name];
  return { ...pose, glow: Math.min(1, pose.glow * glow) };
}

export function heightFor(width: number): number {
  return Math.round((width * VIEW.height) / VIEW.width);
}

/** Video encoders want even sides. */
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** The live figure's SVG as a standalone document at `width`, over `background` if given. */
export function stillSvg(svg: SVGSVGElement, width: number, background: string | null): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(heightFor(width)));
  copy.removeAttribute('class');
  copy.removeAttribute('style');
  if (background) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('width', String(VIEW.width));
    rect.setAttribute('height', String(VIEW.height));
    rect.setAttribute('fill', background);
    copy.querySelector('defs')?.after(rect);
  }
  return new XMLSerializer().serializeToString(copy);
}

/** Draws an SVG document onto the canvas, replacing what was there. */
async function paint(ctx: CanvasRenderingContext2D, svg: string, background: string | null) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function stillPng(svg: string, width: number, background: string | null) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = heightFor(width);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  await paint(ctx, svg, background);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No PNG'))), 'image/png'),
  );
}

interface Film {
  script: Beat[];
  /** Used when the script is empty: a few seconds of this face, left alone. */
  expression: PersonaExpression;
  palette: PersonaPalette;
  glow: number;
  idle: boolean;
  background: string;
  width: number;
  fps: number;
  seed: number;
}

/** How long the film runs: the script, or a short idle loop without one. */
export function filmLength(script: Beat[]): number {
  return script.length ? lengthOf(script) : 4;
}

/** Plays the film through the deterministic player, handing each frame's SVG to `frame`. */
async function play(
  film: Film,
  frame: (svg: string, index: number, count: number) => Promise<void>,
  signal: AbortSignal,
) {
  const count = Math.max(1, Math.round(filmLength(film.script) * film.fps));
  const inputAt = (t: number) => {
    const at = beatAt(film.script, t);
    const beat = film.script[at.index];
    const [x, y] = beat ? GAZE_AT[beat.gaze] : [0, 0];
    return { x, y, expression: poseOf(beat?.expression ?? film.expression, film.glow) };
  };
  const player = createPlayer({ seed: film.seed, idle: film.idle, from: inputAt(0) });
  for (let i = 0; i < count; i++) {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    const t = i / film.fps;
    const input = stepPlayer(player, inputAt(t), i === 0 ? 0 : 1 / film.fps);
    const svg = toSvg(input, film.palette, {
      size: film.width,
      background: film.background,
      id: 'f',
    });
    await frame(svg, i, count);
  }
}

export async function filmGif(
  film: Film,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const canvas = document.createElement('canvas');
  canvas.width = film.width;
  canvas.height = heightFor(film.width);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No canvas');
  const gif = GIFEncoder();
  const delay = Math.round(1000 / film.fps);
  await play(
    film,
    async (svg, i, count) => {
      await paint(ctx, svg, film.background);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);
      gif.writeFrame(index, canvas.width, canvas.height, { palette, delay, repeat: 0 });
      onProgress((i + 1) / count);
      // Let the page draw the progress between frames.
      await new Promise((r) => setTimeout(r, 0));
    },
    signal,
  );
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

/** Whether this browser can write H.264 MP4 at this size. */
export async function canMp4(width: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  try {
    const { canEncodeVideo } = await import('mediabunny');
    return await canEncodeVideo('avc', { width: even(width), height: even(heightFor(width)) });
  } catch {
    return false;
  }
}

export async function filmMp4(
  film: Film,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH } = await import(
    'mediabunny'
  );
  const canvas = document.createElement('canvas');
  canvas.width = even(film.width);
  canvas.height = even(heightFor(film.width));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const source = new CanvasSource(canvas, { codec: 'avc', quality: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: film.fps });
  await output.start();
  try {
    await play(
      film,
      async (svg, i, count) => {
        await paint(ctx, svg, film.background);
        await source.add(i / film.fps, 1 / film.fps);
        onProgress((i + 1) / count);
      },
      signal,
    );
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  }
  const buffer = target.buffer;
  if (!buffer) throw new Error('No video');
  return new Blob([buffer], { type: 'video/mp4' });
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
