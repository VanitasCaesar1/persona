import { animate, motion, useMotionValue, useSpring } from 'motion/react';
import { Persona, type PersonaPalette } from 'persona-avatar/web';
import { useEffect, useRef } from 'react';
import { Heading } from './heading';
import { FROM_LEFT, FROM_RIGHT, REVEAL_SPRING, RISE_IN, useReveal } from './reveal';

/** The library's own springs (core/theme.ts SPRINGS), so the trace shows what the figure does. */
const SPRINGS = {
  eyes: { stiffness: 520, damping: 34, mass: 1 },
  head: { stiffness: 170, damping: 19, mass: 1 },
  body: { stiffness: 60, damping: 11, mass: 1 },
} as const;

/** Where the stick goes while nobody is steering: hard left, hard right, back to the middle. */
const STEPS = [0.9, -0.9, 0.35, -0.6, 0];
const STEP_MS = 1500;
/** Seconds of history on the trace. */
const SPAN = 4.5;
const W = 600;
const H = 220;
/** The trace's height on the page, in CSS pixels. */
const TRACE_PX = 260;

const PARTS = [
  {
    key: 'eyes',
    name: 'Eyes',
    note: 'Arrive first, stiff and fast, so the look reads as intent.',
  },
  {
    key: 'head',
    name: 'Head',
    note: 'Swings round a beat later and overshoots a little, like a real neck.',
  },
  {
    key: 'body',
    name: 'Body',
    note: 'Leans last and slowest; the arms swing on the gap between the two.',
  },
] as const;

export function Springs({ palette }: { palette: PersonaPalette }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const eyes = useSpring(x, SPRINGS.eyes);
  const head = useSpring(x, SPRINGS.head);
  const body = useSpring(x, SPRINGS.body);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const lines = useRef<Record<string, SVGPathElement | null>>({});
  const input = useRef<SVGPathElement>(null);
  const heads = useRef<Record<string, HTMLSpanElement | null>>({});

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const history: { t: number; v: number[] }[] = [];
    let visible = false;
    let hovering = false;
    let frame = 0;
    let stepTimer = 0;
    let step = 0;

    const advance = () => {
      if (!hovering) {
        step = (step + 1) % STEPS.length;
        x.set(STEPS[step] ?? 0);
      }
      stepTimer = window.setTimeout(advance, STEP_MS);
    };

    const draw = (now: number) => {
      const t = now / 1000;
      history.push({ t, v: [x.get(), eyes.get(), head.get(), body.get()] });
      while (history.length && (history[0]?.t ?? t) < t - SPAN) history.shift();
      const toPath = (i: number) =>
        history
          .map((p, n) => {
            const px = W - ((t - p.t) / SPAN) * W;
            const py = H / 2 - (p.v[i] ?? 0) * (H / 2 - 18);
            return `${n ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
          })
          .join('');
      input.current?.setAttribute('d', toPath(0));
      const latest = history.at(-1)?.v ?? [];
      PARTS.forEach((part, i) => {
        lines.current[part.key]?.setAttribute('d', toPath(i + 1));
        // The pen: where each part is right now, at the trace's leading edge.
        const dot = heads.current[part.key];
        if (dot) {
          const cy = H / 2 - (latest[i + 1] ?? 0) * (H / 2 - 18);
          dot.style.transform = `translateY(${((cy / H) * TRACE_PX).toFixed(1)}px)`;
        }
      });
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (visible) return;
      visible = true;
      if (!reduced) {
        frame = requestAnimationFrame(draw);
        stepTimer = window.setTimeout(advance, 600);
      }
    };
    const stop = () => {
      visible = false;
      cancelAnimationFrame(frame);
      clearTimeout(stepTimer);
    };

    const seen = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()));
    seen.observe(section);

    const box = stage.current;
    const enter = () => {
      hovering = true;
    };
    const leave = () => {
      hovering = false;
      animate(y, 0, { duration: 0.4 });
    };
    const move = (event: PointerEvent) => {
      if (!box) return;
      const r = box.getBoundingClientRect();
      x.set(Math.max(-1, Math.min(1, ((event.clientX - r.left) / r.width) * 2 - 1)));
      y.set(Math.max(-1, Math.min(1, ((event.clientY - r.top) / r.height) * 2 - 1)) * 0.6);
    };
    box?.addEventListener('pointerenter', enter);
    box?.addEventListener('pointerleave', leave);
    box?.addEventListener('pointermove', move);

    return () => {
      stop();
      seen.disconnect();
      box?.removeEventListener('pointerenter', enter);
      box?.removeEventListener('pointerleave', leave);
      box?.removeEventListener('pointermove', move);
    };
  }, [x, y, eyes, head, body]);

  const reveal = useReveal(0.12, 0.25);
  const rows = useReveal(0.07, 0.4);
  return (
    <motion.section ref={root} className="springs" aria-labelledby="springs-title" {...reveal}>
      <div className="springs-copy">
        <Heading id="springs-title" plain="One input," accent="three springs." />
        <motion.p className="sub" variants={RISE_IN} transition={REVEAL_SPRING}>
          The stick only says where to look. Each part gets there on its own spring, so the figure
          moves like something with weight.
        </motion.p>
      </div>

      <motion.div
        className="springs-stage"
        ref={stage}
        variants={FROM_LEFT}
        transition={REVEAL_SPRING}
      >
        <Persona x={x} y={y} expression="curious" size={360} palette={palette} idle={false} />
      </motion.div>

      <motion.div className="springs-trace" variants={FROM_RIGHT} transition={REVEAL_SPRING}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="axis" />
          <path ref={input} className="trace input" />
          {PARTS.map((part) => (
            <path
              key={part.key}
              ref={(el) => {
                lines.current[part.key] = el;
              }}
              className={`trace ${part.key}`}
            />
          ))}
        </svg>
        {PARTS.map((part) => (
          <span
            key={part.key}
            ref={(el) => {
              heads.current[part.key] = el;
            }}
            className={`pen ${part.key}`}
            aria-hidden
          />
        ))}
        <span className="trace-edge top">right</span>
        <span className="trace-edge bottom">left</span>
        <motion.ol className="parts" {...rows}>
          <motion.li className="part input" variants={RISE_IN} transition={REVEAL_SPRING}>
            <b>Stick</b>
            <span>Where you point. It jumps; nothing else does.</span>
          </motion.li>
          {PARTS.map((part) => (
            <motion.li
              key={part.key}
              className={`part ${part.key}`}
              variants={RISE_IN}
              transition={REVEAL_SPRING}
            >
              <b>{part.name}</b>
              <span>{part.note}</span>
            </motion.li>
          ))}
        </motion.ol>
      </motion.div>
    </motion.section>
  );
}
