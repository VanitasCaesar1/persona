import { animate, motion, useMotionValue } from 'motion/react';
import {
  EXPRESSION_NAMES,
  Persona,
  type PersonaExpression,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useEffect, useRef } from 'react';
import { Heading } from './heading';

interface FacesProps {
  palette: PersonaPalette;
  current: PersonaExpression;
  onPick: (name: PersonaExpression) => void;
}

const RISE = {
  hidden: { opacity: 0, y: 48, scale: 0.94 },
  shown: { opacity: 1, y: 0, scale: 1 },
};

/** A contact sheet: every expression, live, all of them watching the pointer. */
export function Faces({ palette, current, onPick }: FacesProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sheet.current;
    if (!el || !matchMedia('(pointer: fine)').matches) return;
    let inView = false;
    const seen = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (!inView) {
        animate(x, 0, { duration: 0.5 });
        animate(y, 0, { duration: 0.5 });
      }
    });
    seen.observe(el);
    const move = (event: PointerEvent) => {
      if (!inView) return;
      const r = el.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      x.set(clamp(((event.clientX - r.left) / r.width) * 2 - 1));
      y.set(clamp(((event.clientY - r.top) / r.height) * 2 - 1) * 0.8);
    };
    window.addEventListener('pointermove', move);
    return () => {
      seen.disconnect();
      window.removeEventListener('pointermove', move);
    };
  }, [x, y]);

  return (
    <section id="expressions" className="faces" aria-labelledby="faces-title">
      <div className="faces-head">
        <Heading id="faces-title" plain="Fourteen faces," accent="one head." />
        <p className="sub">
          Ten moods, then four states that move on their own: loading, a ping, asleep and alert.
          Each blends into the next on a spring.
        </p>
      </div>
      <motion.div
        className="sheet"
        ref={sheet}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.25 }}
        transition={{ staggerChildren: 0.05 }}
      >
        {EXPRESSION_NAMES.map((name) => (
          <motion.button
            key={name}
            type="button"
            className="frame"
            aria-pressed={current === name}
            onClick={() => onPick(name)}
            variants={RISE}
            transition={{ type: 'spring', stiffness: 160, damping: 22 }}
          >
            <span className="frame-figure">
              <Persona x={x} y={y} expression={name} size={220} palette={palette} idle={false} />
            </span>
            <span className="frame-name">{name}</span>
          </motion.button>
        ))}
      </motion.div>
    </section>
  );
}
