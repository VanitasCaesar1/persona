import { motion } from 'motion/react';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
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
/** A handle's centre travels to the rim, so the colour under it is the colour it picks. */
const RADIUS = SIZE / 2;

interface Place {
  angle: number;
  reach: number;
}

/**
 * A round field of colour: hue round the edge, grey in the middle, all at one tone. A handle for
 * each part of the figure; drag one, or press anywhere on the field to send the chosen one there.
 *
 * Where a handle sits is where it was put, not worked back out from its colour: a colour the
 * screen can't show is pulled in toward grey, and its hex is rounded, so reading the place back
 * from the hex made the handle jump while it was dragged.
 */
export function ColourField({ shown, picked, active, tone, onActive, onPick }: FieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Part | null>(null);
  /** The place each handle was last put, with the colour it gave then. */
  const [places, setPlaces] = useState<Partial<Record<Part, Place & { hex: string }>>>({});
  /** Pointer to handle centre, from where the handle was grabbed. */
  const grab = useRef({ x: 0, y: 0 });
  const frame = useRef(0);
  const latest = useRef<{ part: Part; hex: string } | null>(null);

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

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Where a handle is: where it was put, while held or while its colour is still the one that gave; else read from its colour. */
  const placeOf = (part: Part): Place => {
    const put = places[part];
    // Held, a handle is where it was put: the figure takes its colour a frame later.
    if (put && (part === held || put.hex === shown[part])) return put;
    return fieldPlace(shown[part]);
  };

  const placeAt = (event: PointerEvent): Place | null => {
    const box = pad.current?.getBoundingClientRect();
    if (!box) return null;
    const dx = event.clientX + grab.current.x - (box.left + box.width / 2);
    const dy = event.clientY + grab.current.y - (box.top + box.height / 2);
    return {
      angle: (Math.atan2(dx, -dy) * 180) / Math.PI,
      reach: Math.min(1, Math.hypot(dx, dy) / ((box.width / SIZE) * RADIUS)),
    };
  };

  /** Puts a handle somewhere: it moves at once; the figure takes the colour once a frame. */
  const put = (part: Part, place: Place) => {
    const hex = fieldHex(place.angle, place.reach, tone);
    setPlaces((all) => ({ ...all, [part]: { ...place, hex } }));
    latest.current = { part, hex };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const next = latest.current;
      if (next) onPick(next.part, next.hex);
    });
  };

  const move = (part: Part, event: PointerEvent) => {
    const at = placeAt(event);
    if (at) put(part, at);
  };

  const release = () => {
    // The last colour lands now, so the handle doesn't fall back while it waits for a frame.
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      const next = latest.current;
      if (next) onPick(next.part, next.hex);
    }
    setHeld(null);
    grab.current = { x: 0, y: 0 };
  };

  const keys = (part: Part) => (event: KeyboardEvent) => {
    const { angle, reach } = placeOf(part);
    const turn = event.shiftKey ? 15 : 4;
    const step = event.shiftKey ? 0.15 : 0.05;
    let next: Place | null = null;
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
    put(part, next);
  };

  return (
    <div
      className="field"
      ref={pad}
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const handle = (event.target as HTMLElement).closest<HTMLElement>('.field-handle');
        const part = (handle?.dataset.part as Part | undefined) ?? active;
        if (handle) {
          // Keep the handle where it was under the finger: no jump to centre it.
          const box = handle.getBoundingClientRect();
          grab.current = {
            x: box.left + box.width / 2 - event.clientX,
            y: box.top + box.height / 2 - event.clientY,
          };
          onActive(part);
        } else {
          grab.current = { x: 0, y: 0 };
        }
        setHeld(part);
        event.currentTarget.setPointerCapture(event.pointerId);
        if (!handle) move(part, event);
      }}
      onPointerMove={(event) => {
        if (held) move(held, event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <canvas ref={canvas} className="field-paint" aria-hidden />
      <span className="field-sheen" aria-hidden />
      {PARTS.map((part) => {
        const { angle, reach } = placeOf(part);
        const r = (angle * Math.PI) / 180;
        const x = SIZE / 2 + Math.sin(r) * reach * RADIUS;
        const y = SIZE / 2 - Math.cos(r) * reach * RADIUS;
        const on = part === active;
        const dragged = part === held;
        return (
          <motion.button
            key={part}
            type="button"
            className="field-handle"
            data-part={part}
            data-picked={picked[part] || undefined}
            data-held={dragged || undefined}
            aria-label={`${PART_NAME[part]} colour, ${picked[part] ? shown[part] : 'default'}. Arrows move it, Delete resets it.`}
            aria-pressed={on}
            style={{ background: shown[part], zIndex: dragged ? 4 : on ? 3 : 2 }}
            initial={false}
            animate={{
              left: x - HANDLE / 2,
              top: y - HANDLE / 2,
              scale: dragged ? 1.2 : on ? 1.12 : 0.86,
            }}
            // Held, the handle is under the finger at once; let go or moved by keys, it glides.
            transition={{
              left: dragged ? { duration: 0 } : SPRING,
              top: dragged ? { duration: 0 } : SPRING,
              scale: SPRING,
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

const SPRING = { type: 'spring', stiffness: 700, damping: 40 } as const;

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
