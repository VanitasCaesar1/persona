import { animate, type MotionValue, motion, useMotionValue, useTransform } from 'motion/react';
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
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
 * with a little overshoot; a tether from the middle shows which way it points, and the knob glows
 * brighter the further it goes. The arrow keys move it while it has focus.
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
  const knobSize = Math.round(size * 0.2);
  const reach = size / 2 - knobSize / 2 - size * 0.07;
  const kx = useMotionValue(0);
  const ky = useMotionValue(0);
  const pad = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<string>());
  const [holding, setHolding] = useState(false);
  // The tether: as long as the knob is far, turned towards it.
  const tetherLength = useTransform(() => Math.hypot(kx.get(), ky.get()));
  const tetherAngle = useTransform(() => (Math.atan2(ky.get(), kx.get()) * 180) / Math.PI);
  // Out at the rim the knob glows its brightest.
  const glow = useTransform(
    () => 0.45 + 0.55 * Math.min(1, Math.hypot(kx.get(), ky.get()) / reach),
  );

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
        // No text selection when a drag leaves the pad; focus by hand so the arrows still work.
        e.preventDefault();
        // `focusVisible: false`: a press is not keyboard focus, so no focus ring.
        e.currentTarget.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
        e.currentTarget.setPointerCapture(e.pointerId);
        setHolding(true);
        follow(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e);
      }}
      onPointerUp={() => {
        setHolding(false);
        home();
      }}
      onPointerCancel={() => {
        setHolding(false);
        home();
      }}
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
        // A shallow well: shaded at the top edge, lit at the bottom, ringed by the pad's rim.
        boxShadow: `inset 0 ${size * 0.03}px ${size * 0.08}px rgba(0, 0, 0, 0.28), inset 0 -1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px ${palette.padEdge}`,
        touchAction: 'none',
        userSelect: 'none',
        cursor: holding ? 'grabbing' : 'grab',
        ...style,
      }}
    >
      {/* How far the knob can go, and a tick at each of the four ways. */}
      <svg
        width={size}
        height={size}
        viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}
        aria-hidden
      >
        <circle r={reach} fill="none" stroke={palette.guide} strokeDasharray="1.5 4.5" />
        {[0, 90, 180, 270].map((a) => (
          <line
            key={a}
            x1={reach + 4}
            x2={reach + 9}
            y1={0}
            y2={0}
            stroke={palette.guide}
            strokeWidth={1.5}
            strokeLinecap="round"
            transform={`rotate(${a})`}
          />
        ))}
        <circle r={1.6} fill={palette.guide} />
      </svg>
      <motion.div
        style={{
          position: 'absolute',
          left: size / 2,
          top: size / 2 - 1,
          height: 2,
          width: tetherLength,
          rotate: tetherAngle,
          transformOrigin: '0 50%',
          borderRadius: 1,
          background: `linear-gradient(90deg, transparent, ${palette.dotGlow})`,
          opacity: glow,
          pointerEvents: 'none',
        }}
      />
      {/* The knob's glow, under it. */}
      <motion.div
        style={{
          x: kx,
          y: ky,
          position: 'absolute',
          left: size / 2 - knobSize * 0.85,
          top: size / 2 - knobSize * 0.85,
          width: knobSize * 1.7,
          height: knobSize * 1.7,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${palette.dotGlow}, transparent 68%)`,
          opacity: glow,
          pointerEvents: 'none',
        }}
      />
      <motion.div
        animate={{ scale: holding ? 1.14 : 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 26 }}
        style={{
          x: kx,
          y: ky,
          position: 'absolute',
          left: (size - knobSize) / 2,
          top: (size - knobSize) / 2,
          width: knobSize,
          height: knobSize,
          borderRadius: '50%',
          // A domed cap: lit from above, with the glow under it.
          background: `radial-gradient(circle at 50% 30%, #ffffff, ${palette.dot} 55%, color-mix(in srgb, ${palette.dot} 78%, #000) 100%)`,
          // Sitting on the pad: a contact shadow under it and a hairline rim round it.
          boxShadow: `0 ${knobSize * 0.12}px ${knobSize * 0.3}px rgba(0, 0, 0, 0.4), inset 0 0 0 0.5px rgba(255, 255, 255, 0.7)`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
