import { motion } from 'motion/react';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react';
import { fieldHex, fieldPlace, paintField } from './colour';
import type { Picks } from './store';

export type Part = keyof Picks;
export const PARTS: readonly Part[] = ['head', 'body', 'aura'];
export const PART_NAME: Record<Part, string> = { head: 'Head', body: 'Body', aura: 'Aura' };

interface FieldProps {
  /** Each part's colour as shown: its pick, or the default's own. */
  shown: Record<Part, string>;
  /** Which parts have been picked (the rest show the default's colour). */
  picked: Record<Part, boolean>;
  active: Part;
  tone: number;
  onActive: (part: Part) => void;
  onPick: (part: Part, hex: string | null) => void;
}

const SIZE = 232;
const HANDLE = 30;

/**
 * A round field of colour: hue round the edge, grey in the middle, all at one tone. A handle for
 * each part of the figure; drag one, or press anywhere on the field to send the chosen one there.
 */
export function ColourField({ shown, picked, active, tone, onActive, onPick }: FieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const dragging = useRef<Part | null>(null);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const px = Math.round(SIZE * Math.min(2, window.devicePixelRatio || 1));
    c.width = px;
    c.height = px;
    const image = ctx.createImageData(px, px);
    paintField(image.data, px, tone);
    ctx.putImageData(image, 0, 0);
  }, [tone]);

  const placeAt = (event: PointerEvent) => {
    const box = pad.current?.getBoundingClientRect();
    if (!box) return null;
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    return {
      angle: (Math.atan2(dx, -dy) * 180) / Math.PI,
      reach: Math.min(1, Math.hypot(dx, dy) / (box.width / 2)),
    };
  };

  const move = (part: Part, event: PointerEvent) => {
    const at = placeAt(event);
    if (at) onPick(part, fieldHex(at.angle, at.reach, tone));
  };

  const keys = (part: Part) => (event: KeyboardEvent) => {
    const { angle, reach } = fieldPlace(shown[part]);
    const turn = event.shiftKey ? 15 : 4;
    const step = event.shiftKey ? 0.15 : 0.05;
    let next: { angle: number; reach: number } | null = null;
    if (event.key === 'ArrowLeft') next = { angle: angle - turn, reach };
    if (event.key === 'ArrowRight') next = { angle: angle + turn, reach };
    if (event.key === 'ArrowUp') next = { angle, reach: Math.min(1, reach + step) };
    if (event.key === 'ArrowDown') next = { angle, reach: Math.max(0, reach - step) };
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onPick(part, null);
      return;
    }
    if (!next) return;
    event.preventDefault();
    onPick(part, fieldHex(next.angle, next.reach, tone));
  };

  return (
    <div
      className="field"
      ref={pad}
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('.field-handle')) return;
        event.preventDefault();
        dragging.current = active;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(active, event);
      }}
      onPointerMove={(event) => {
        if (dragging.current) move(dragging.current, event);
      }}
      onPointerUp={() => {
        dragging.current = null;
      }}
      onPointerCancel={() => {
        dragging.current = null;
      }}
    >
      <canvas ref={canvas} className="field-paint" aria-hidden />
      <span className="field-sheen" aria-hidden />
      {PARTS.map((part) => {
        const { angle, reach } = fieldPlace(shown[part]);
        const r = (angle * Math.PI) / 180;
        const x = SIZE / 2 + Math.sin(r) * reach * (SIZE / 2 - HANDLE / 2 - 4);
        const y = SIZE / 2 - Math.cos(r) * reach * (SIZE / 2 - HANDLE / 2 - 4);
        const on = part === active;
        return (
          <motion.button
            key={part}
            type="button"
            className="field-handle"
            data-part={part}
            data-picked={picked[part] || undefined}
            aria-label={`${PART_NAME[part]} colour, ${picked[part] ? shown[part] : 'default'}. Arrows move it, Delete resets it.`}
            aria-pressed={on}
            style={{ background: shown[part], zIndex: on ? 3 : 2 }}
            initial={false}
            animate={{ left: x - HANDLE / 2, top: y - HANDLE / 2, scale: on ? 1.12 : 0.86 }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
            onPointerDown={(event) => {
              event.preventDefault();
              onActive(part);
              dragging.current = part;
              pad.current?.setPointerCapture(event.pointerId);
            }}
            onFocus={() => onActive(part)}
            onKeyDown={keys(part)}
          >
            <PartGlyph part={part} />
          </motion.button>
        );
      })}
    </div>
  );
}

/** A tiny drawing of each part: the head, the shoulders, the haze. */
export function PartGlyph({ part }: { part: Part }) {
  if (part === 'head')
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
        <path d="M8 2c2.7 0 4.3 2.2 4.3 5 0 3.6-2.4 7-4.3 7S3.7 10.6 3.7 7c0-2.8 1.6-5 4.3-5Z" />
      </svg>
    );
  if (part === 'body')
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
        <path d="M6.3 3h3.4l.4 4.2c2.6.6 4.4 2 4.9 4.8H1c.5-2.8 2.3-4.2 4.9-4.8Z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
      <circle cx="8" cy="8" r="5.2" fill="none" strokeWidth="2.2" />
      <circle cx="8" cy="8" r="1.8" />
    </svg>
  );
}
