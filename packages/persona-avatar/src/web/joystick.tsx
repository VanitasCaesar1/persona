import { animate, type MotionValue, motion, useMotionValue } from 'motion/react';
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
} from 'react';
import { type PersonaPalette, SPRINGS } from '../core/theme';
import { usePalette } from './theme';

export interface PersonaJoystickProps {
  /** Written while the knob moves: -1 (left) to 1 (right). */
  x: MotionValue<number>;
  /** -1 (up) to 1 (down). */
  y: MotionValue<number>;
  /** Width and height in CSS pixels. Default 148. */
  size?: number;
  palette?: Partial<PersonaPalette>;
  className?: string;
  style?: CSSProperties;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * A pad and a knob. The knob follows the pointer inside the pad and springs back to the middle
 * with a little overshoot. The arrow keys move it while it has focus.
 */
export function PersonaJoystick({
  x,
  y,
  size = 148,
  palette: override,
  className,
  style,
}: PersonaJoystickProps) {
  const palette = usePalette(override);
  const knobSize = Math.round(size * 0.15);
  const reach = size / 2 - knobSize / 2 - size * 0.06;
  const kx = useMotionValue(0);
  const ky = useMotionValue(0);
  const pad = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());

  // The knob is the source: x and y are its place as a fraction of its reach.
  useEffect(() => {
    const stopX = kx.on('change', (v) => x.set(v / reach));
    const stopY = ky.on('change', (v) => y.set(v / reach));
    return () => {
      stopX();
      stopY();
    };
  }, [kx, ky, x, y, reach]);

  const home = () => {
    animate(kx, 0, { type: 'spring', ...SPRINGS.knob });
    animate(ky, 0, { type: 'spring', ...SPRINGS.knob });
  };

  const follow = (e: PointerEvent) => {
    const box = pad.current?.getBoundingClientRect();
    if (!box) return;
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    const d = Math.hypot(dx, dy);
    const k = d > reach ? reach / d : 1;
    kx.stop();
    ky.stop();
    kx.set(dx * k);
    ky.set(dy * k);
  };

  const steer = () => {
    let dx = 0;
    let dy = 0;
    for (const key of held.current) {
      const [ax, ay] = ARROWS[key] ?? [0, 0];
      dx += ax;
      dy += ay;
    }
    if (dx === 0 && dy === 0) return home();
    const d = Math.hypot(dx, dy);
    animate(kx, (dx / d) * reach, { type: 'spring', ...SPRINGS.knob });
    animate(ky, (dy / d) * reach, { type: 'spring', ...SPRINGS.knob });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!(e.key in ARROWS)) return;
    e.preventDefault();
    held.current.add(e.key);
    steer();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (held.current.delete(e.key)) steer();
  };

  return (
    <div
      ref={pad}
      className={className}
      role="application"
      aria-label="Look around: use the arrow keys"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the pad takes the arrow keys, so it must be focusable.
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        follow(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e);
      }}
      onPointerUp={home}
      onPointerCancel={home}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => {
        held.current.clear();
        home();
      }}
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: size * 0.2,
        background: palette.pad,
        boxShadow: `inset 0 0 0 1px ${palette.padEdge}`,
        touchAction: 'none',
        userSelect: 'none',
        cursor: 'grab',
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: size / 2,
          height: 1,
          background: palette.guide,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: size / 2,
          width: 1,
          background: palette.guide,
          pointerEvents: 'none',
        }}
      />
      <motion.div
        style={{
          x: kx,
          y: ky,
          position: 'absolute',
          left: (size - knobSize) / 2,
          top: (size - knobSize) / 2,
          width: knobSize,
          height: knobSize,
          borderRadius: '50%',
          background: palette.dot,
          boxShadow: `0 0 ${knobSize}px ${palette.dotGlow}`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
