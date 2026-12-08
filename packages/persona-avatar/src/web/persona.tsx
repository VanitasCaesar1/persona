import {
  animate,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { type CSSProperties, useEffect, useId, useMemo, useRef } from 'react';
import { createAttention, stepAttention } from '../core/attention';
import { type FacePose, mixFace, type PersonaExpression, resolveFace } from '../core/expressions';
import { sceneAt } from '../core/player';
import {
  blurId,
  computeScene,
  gradients,
  layers,
  MASK,
  type PathKey,
  restInput,
  runs,
  type Scene,
  VIEW,
} from '../core/scene';
import { IDLE, type PersonaPalette, SPRINGS } from '../core/theme';
import { usePalette } from './theme';

export interface PersonaProps {
  /** Where the persona looks and leans, -1 (left) to 1 (right). Drive it with `PersonaJoystick`, a pointer, a scroll. */
  x: MotionValue<number>;
  /** -1 (up) to 1 (down). */
  y: MotionValue<number>;
  /** 0 to 1: how shut the left eye is, on top of the idle blink. A wink is one of these at 1. */
  blinkLeft?: MotionValue<number>;
  /** The same for the right eye. */
  blinkRight?: MotionValue<number>;
  /**
   * How it feels: one of the built-in expressions (`'happy'`, `'thinking'`, `'speaking'`…) or a
   * pose of your own. Changing it blends to the new one on a spring. Default `'neutral'`.
   */
  expression?: PersonaExpression | FacePose;
  /** Width in CSS pixels. The height follows. Default 300. */
  size?: number;
  /** Breathe and blink while nobody is touching it. Default true; reduced motion turns it off. */
  idle?: boolean;
  /** Colours; defaults to the system's light or dark set. */
  palette?: Partial<PersonaPalette>;
  /**
   * Draw one exact moment instead of animating: the figure settled on `x`, `y` and `expression`
   * and left alone this many seconds. Thumbnails and boards use it; the same `at` always draws the
   * same frame.
   */
  at?: number;
  /** Seeds its glances, so two personas with one seed glance alike. Used with `at`. Default 1. */
  seed?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * A 3D head on a 2D body. The eyes follow `x` and `y` first, the head a beat later with a little
 * overshoot, and the body last: the arms swing on the gap between them.
 */
export function Persona(props: PersonaProps) {
  return props.at === undefined ? <Live {...props} /> : <Still {...props} at={props.at} />;
}

/** One exact moment, drawn once. */
function Still({
  x,
  y,
  blinkLeft,
  blinkRight,
  expression,
  size = 300,
  idle = true,
  palette: override,
  at,
  seed,
  className,
  style,
}: PersonaProps & { at: number }) {
  const palette = usePalette(override);
  const id = useId();
  const scene = computeScene(
    sceneAt(
      at,
      {
        x: x.get(),
        y: y.get(),
        expression,
        blinkLeft: blinkLeft?.get(),
        blinkRight: blinkRight?.get(),
      },
      { idle, seed },
    ),
  );
  return (
    <Drawing
      palette={palette}
      prefix={`persona-${id.replace(/:/g, '')}`}
      scene={scene}
      size={size}
      className={className}
      style={style}
    />
  );
}

function Live({
  x,
  y,
  blinkLeft,
  blinkRight,
  expression,
  size = 300,
  idle = true,
  palette: override,
  className,
  style,
}: PersonaProps) {
  const palette = usePalette(override);
  const reduced = useReducedMotion();
  const id = useId();
  const prefix = `persona-${id.replace(/:/g, '')}`;
  const paths = useRef<Record<string, SVGPathElement | null>>({});

  // Where the eyes and the head aim: the stick, plus a glance when it is left alone.
  const eyeX = useMotionValue(x.get());
  const eyeY = useMotionValue(y.get());
  const headX = useMotionValue(x.get());
  const headY = useMotionValue(y.get());
  const ex = useSpring(eyeX, SPRINGS.eyes);
  const ey = useSpring(eyeY, SPRINGS.eyes);
  const hx = useSpring(headX, SPRINGS.head);
  const hy = useSpring(headY, SPRINGS.head);
  const bx = useSpring(x, SPRINGS.body);
  const by = useSpring(y, SPRINGS.body);
  const blink = useMotionValue(0);
  // A blink of its own: with a big jump of the gaze, or a look away.
  const glanceBlink = useMotionValue(0);
  const attention = useRef(createAttention(seedFrom(id)));
  const breath = useMotionValue(-1);
  // A wink eases in and out, so it is never a cut.
  const none = useMotionValue(0);
  const lidL = useSpring(blinkLeft ?? none, SPRINGS.eyes);
  const lidR = useSpring(blinkRight ?? none, SPRINGS.eyes);

  // The expression blends from wherever the face is now to the new pose.
  const key = typeof expression === 'object' ? JSON.stringify(expression) : (expression ?? '');
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `expression`'s contents.
  const target = useMemo(() => resolveFace(expression), [key]);
  const pose = useRef({ from: target, to: target });
  const blend = useMotionValue(1);
  const phase = useMotionValue(0);
  const drift = useMotionValue(0);
  useEffect(() => {
    const p = pose.current;
    if (p.to === target) return;
    p.from = mixFace(p.from, p.to, blend.get());
    p.to = target;
    blend.jump(0);
    if (reduced) {
      blend.set(1);
      return;
    }
    const run = animate(blend, 1, { type: 'spring', ...SPRINGS.face });
    return () => run.stop();
  }, [target, reduced, blend]);

  // The stick reaches the aims at once; the glance is added on top, the head taking part of it.
  useEffect(() => {
    const aim = () => {
      const a = attention.current;
      eyeX.set(x.get() + a.gx);
      eyeY.set(y.get() + a.gy);
      headX.set(x.get() + a.gx * a.follow);
      headY.set(y.get() + a.gy * a.follow);
    };
    aim();
    const stops = [x.on('change', aim), y.on('change', aim)];
    if (reduced)
      return () => {
        for (const stop of stops) stop();
      };
    let frameId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const a = attention.current;
      const gx = a.gx;
      const gy = a.gy;
      stepAttention(a, x.get(), y.get(), (now - last) / 1000, idle);
      last = now;
      if (a.gx !== gx || a.gy !== gy) aim();
      if (a.blink !== glanceBlink.get()) glanceBlink.set(a.blink);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => {
      for (const stop of stops) stop();
      cancelAnimationFrame(frameId);
      glanceBlink.set(0);
    };
  }, [x, y, idle, reduced, eyeX, eyeY, headX, headY, glanceBlink]);

  // The pulse's clock runs at the expression's own rate, so a change of rate never jumps. The
  // idle clock floats it and carries the motes; it stops when idle is off or motion is reduced.
  useEffect(() => {
    if (reduced) return;
    let frameId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const { from, to } = pose.current;
      const t = blend.get();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (idle) drift.set((drift.get() + dt) % 100000);
      if (from.pulse + (to.pulse - from.pulse) * t > 0.001) {
        phase.set((phase.get() + dt * (from.rate + (to.rate - from.rate) * t)) % 1000);
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [reduced, idle, blend, phase, drift]);

  useEffect(() => {
    if (!idle || reduced) {
      blink.set(0);
      breath.set(-1);
      return;
    }
    const cycle = IDLE.blinkEveryMs + IDLE.blinkCloseMs + IDLE.blinkOpenMs;
    const blinking = animate(blink, [0, 0, 1, 0], {
      duration: cycle / 1000,
      times: [0, IDLE.blinkEveryMs / cycle, (IDLE.blinkEveryMs + IDLE.blinkCloseMs) / cycle, 1],
      ease: 'linear',
      repeat: Number.POSITIVE_INFINITY,
    });
    const breathing = animate(breath, [-1, 1], {
      duration: IDLE.breathMs / 1000,
      ease: 'easeInOut',
      repeat: Number.POSITIVE_INFINITY,
      repeatType: 'reverse',
    });
    return () => {
      blinking.stop();
      breathing.stop();
    };
  }, [idle, reduced, blink, breath]);

  // Everything is one pure function of a few numbers. Paint it whenever any of them changes.
  useEffect(() => {
    const sources = [
      ex,
      ey,
      hx,
      hy,
      bx,
      by,
      blink,
      glanceBlink,
      breath,
      lidL,
      lidR,
      blend,
      phase,
      drift,
    ];
    let frameId = 0;
    const paint = () => {
      frameId = 0;
      const scene = computeScene({
        ex: ex.get(),
        ey: ey.get(),
        hx: hx.get(),
        hy: hy.get(),
        bx: bx.get(),
        by: by.get(),
        blinkL: Math.max(blink.get(), glanceBlink.get(), lidL.get()),
        blinkR: Math.max(blink.get(), glanceBlink.get(), lidR.get()),
        face: mixFace(pose.current.from, pose.current.to, blend.get()),
        phase: phase.get(),
        breath: breath.get(),
        drift: drift.get(),
      });
      for (const node of Object.values(paths.current)) {
        const key = node?.dataset.path as PathKey | undefined;
        if (!node || !key) continue;
        node.setAttribute('d', scene[key]);
        const base = node.dataset.glow;
        if (base)
          node.setAttribute('opacity', String(Math.min(1, (Number(base) * scene.glow) / 0.75)));
      }
    };
    const schedule = () => {
      if (!frameId) frameId = requestAnimationFrame(paint);
    };
    const stops = sources.map((value) => value.on('change', schedule));
    paint();
    return () => {
      for (const stop of stops) stop();
      cancelAnimationFrame(frameId);
    };
  }, [ex, ey, hx, hy, bx, by, blink, glanceBlink, breath, lidL, lidR, blend, phase, drift]);

  const first = computeScene({ ...restInput(), face: target });
  return (
    <Drawing
      palette={palette}
      prefix={prefix}
      scene={first}
      size={size}
      className={className}
      style={style}
      paths={paths.current}
    />
  );
}

/**
 * The SVG: gradients, blurs and the fade in `defs`, then each run of layers. The live persona
 * keeps refs to the paths and repaints them; a still one draws `scene` and is done.
 */
function Drawing({
  palette,
  prefix,
  scene,
  size,
  className,
  style,
  paths,
}: {
  palette: PersonaPalette;
  prefix: string;
  scene: Scene;
  size: number;
  className?: string;
  style?: CSSProperties;
  paths?: Record<string, SVGPathElement | null>;
}) {
  const height = (size * VIEW.height) / VIEW.width;
  return (
    <svg
      width={size}
      height={height}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      className={className}
      style={{ display: 'block', ...style }}
      aria-hidden
    >
      <defs>
        {gradients(palette).map((g) => {
          const stops = g.stops.map((stop) => (
            <stop
              key={stop.offset}
              offset={stop.offset}
              stopColor={stop.color}
              stopOpacity={stop.opacity ?? 1}
            />
          ));
          return g.kind === 'radial' ? (
            <radialGradient key={g.id} id={`${prefix}-${g.id}`} cx={g.cx} cy={g.cy} r={g.r}>
              {stops}
            </radialGradient>
          ) : (
            <linearGradient
              key={g.id}
              id={`${prefix}-${g.id}`}
              x1={g.x1}
              y1={g.y1}
              x2={g.x2}
              y2={g.y2}
              gradientUnits={g.user ? 'userSpaceOnUse' : 'objectBoundingBox'}
            >
              {stops}
            </linearGradient>
          );
        })}
        {/* One filter per blur, though several runs may share it. */}
        {[...new Set(runs(layers(palette)).map((run) => run.blur))]
          .filter((blur) => blur > 0)
          .map((blur) => (
            <filter
              key={blur}
              id={`${prefix}-${blurId(blur)}`}
              filterUnits="userSpaceOnUse"
              x={-100}
              y={-100}
              width={VIEW.width + 200}
              height={VIEW.height + 200}
            >
              <feGaussianBlur stdDeviation={blur} />
            </filter>
          ))}
        <mask id={`${prefix}-mask`} maskUnits="userSpaceOnUse" {...MASK}>
          <rect {...MASK} fill={`url(#${prefix}-fade)`} />
        </mask>
      </defs>
      <g mask={`url(#${prefix}-mask)`}>
        {runs(layers(palette)).map((run) => {
          const drawn = run.layers.map((layer) => (
            <path
              key={layer.key}
              ref={
                paths
                  ? (node) => {
                      paths[layer.key] = node;
                    }
                  : undefined
              }
              data-path={layer.path}
              data-glow={layer.glow ? layer.opacity : undefined}
              d={scene[layer.path]}
              fill={layer.gradient ? `url(#${prefix}-${layer.gradient})` : layer.fill}
              stroke={
                layer.strokeGradient ? `url(#${prefix}-${layer.strokeGradient})` : layer.stroke
              }
              strokeWidth={layer.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={
                layer.glow ? Math.min(1, ((layer.opacity ?? 1) * scene.glow) / 0.75) : layer.opacity
              }
            />
          ));
          return run.blur > 0 ? (
            <g key={run.layers[0]?.key} filter={`url(#${prefix}-${blurId(run.blur)})`}>
              {drawn}
            </g>
          ) : (
            drawn
          );
        })}
      </g>
    </svg>
  );
}

/** A seed for the glances from React's id, so personas on one page glance at different times. */
function seedFrom(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
