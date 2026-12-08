import { AnimatePresence, animate, type MotionValue, motion, useMotionValue } from 'motion/react';
import {
  EXPRESSION_NAMES,
  Persona,
  type PersonaExpression,
  PersonaJoystick,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useEffect, useRef, useState } from 'react';
import { Eyes } from './eyes';

/** What it says while nobody is steering: an assistant's day in five beats. */
const SCRIPT: { expression: PersonaExpression; line: string; ms: number; speaks?: boolean }[] = [
  { expression: 'listening', line: 'Listening…', ms: 2600 },
  { expression: 'thinking', line: 'Thinking…', ms: 2300 },
  { expression: 'speaking', line: 'Hi. I’m Persona.', ms: 2400, speaks: true },
  { expression: 'happy', line: 'A face for your assistant.', ms: 2600, speaks: true },
  { expression: 'curious', line: 'Push the stick. I’ll look.', ms: 3000, speaks: true },
];

/** Types a line out, a letter at a time, when `speaks`; shows it whole otherwise. */
function useTyped(line: string, speaks: boolean) {
  const [shown, setShown] = useState(line);
  useEffect(() => {
    if (!speaks || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(line);
      return;
    }
    let i = 0;
    setShown('');
    const id = window.setInterval(() => {
      i += 1;
      setShown(line.slice(0, i));
      if (i >= line.length) window.clearInterval(id);
    }, 38);
    return () => window.clearInterval(id);
  }, [line, speaks]);
  return shown;
}

interface HeroProps {
  palette: PersonaPalette;
  pad: Partial<PersonaPalette>;
  expression: PersonaExpression;
  onExpression: (name: PersonaExpression) => void;
  /** True until someone takes over: then the script stops and the face is theirs. */
  auto: boolean;
  onTakeOver: () => void;
}

export function Hero({ palette, pad, expression, onExpression, auto, onTakeOver }: HeroProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const blinkLeft = useMotionValue(0);
  const blinkRight = useMotionValue(0);
  const figure = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(520);
  const [beat, setBeat] = useState(0);
  const [follow, setFollow] = useState(true);
  const step = SCRIPT[beat % SCRIPT.length] ?? SCRIPT[0];

  // The figure's width: as wide as fits, never wider than 560.
  useEffect(() => {
    const fit = () =>
      setSize(
        Math.min(560, Math.round(window.innerWidth - 32), Math.round(window.innerHeight * 0.62)),
      );
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // The script: each beat sets the face and the caption, then moves on.
  useEffect(() => {
    if (!auto || !step) return;
    onExpression(step.expression);
    const id = window.setTimeout(() => setBeat((b) => b + 1), step.ms);
    return () => window.clearTimeout(id);
  }, [auto, step, onExpression]);

  // It looks at the pointer, wherever it is on the page.
  useEffect(() => {
    if (!follow || !matchMedia('(pointer: fine)').matches) return;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const move = (event: PointerEvent) => {
      const box = figure.current?.getBoundingClientRect();
      if (!box) return;
      x.set(clamp((event.clientX - (box.left + box.width / 2)) / (window.innerWidth * 0.4)));
      y.set(clamp((event.clientY - (box.top + box.height * 0.3)) / (window.innerHeight * 0.45)));
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      animate(x, 0, { type: 'spring', stiffness: 180, damping: 20 });
      animate(y, 0, { type: 'spring', stiffness: 180, damping: 20 });
    };
  }, [follow, x, y]);

  const typed = useTyped(
    auto && step ? step.line : captionFor(expression),
    Boolean(auto && step?.speaks),
  );
  const wink = (lid: MotionValue<number>) => {
    animate(lid, [0, 1, 1, 0], { duration: 0.55, times: [0, 0.16, 0.7, 1], ease: 'easeOut' });
  };

  return (
    <section className="hero" aria-label="Persona, live">
      <p className="tagline">
        A face for your <em>AI assistant</em>
        <span> · React Native &amp; web</span>
      </p>

      <div className="theatre">
        <h1 className="wordmark" aria-label="Persona">
          Persona
        </h1>

        <div className="figure" ref={figure}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={auto ? `beat-${beat}` : expression}
              className="caption"
              initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(6px)', transition: { duration: 0.18 } }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              aria-live="polite"
            >
              <span className={`pulse ${expression}`} aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {typed}
              {auto && step?.speaks && typed.length < step.line.length ? (
                <span className="caret" />
              ) : null}
            </motion.div>
          </AnimatePresence>
          <Persona
            x={x}
            y={y}
            blinkLeft={blinkLeft}
            blinkRight={blinkRight}
            expression={expression}
            size={size}
            palette={palette}
          />
        </div>
      </div>

      <motion.div
        className="dock"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div onPointerDown={onTakeOver}>
          <PersonaJoystick x={x} y={y} palette={pad} size={84} />
        </div>
        <fieldset className="moods-row" aria-label="Expression">
          {EXPRESSION_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              className="face-button"
              aria-pressed={expression === name}
              aria-label={name}
              title={name}
              onClick={() => {
                onTakeOver();
                onExpression(name);
              }}
            >
              <Eyes name={name} />
              <span>{name}</span>
            </button>
          ))}
        </fieldset>
        <div className="dock-end">
          <button
            type="button"
            className="round follow"
            aria-pressed={follow}
            onClick={() => setFollow((on) => !on)}
            title={follow ? 'Stop following the cursor' : 'Follow the cursor'}
            aria-label="Follow the cursor"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path d="M5 3.5 19 10l-6.2 1.8L10.9 18Z" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            className="round"
            onClick={() => wink(blinkLeft)}
            title="Wink left"
            aria-label="Wink left"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path
                d="M4 13c2.2-2.4 5-2.4 7 0"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              <ellipse cx="17" cy="12" rx="2.6" ry="3.4" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            className="round"
            onClick={() => wink(blinkRight)}
            title="Wink right"
            aria-label="Wink right"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <ellipse cx="7" cy="12" rx="2.6" ry="3.4" fill="currentColor" />
              <path
                d="M13 13c2.2-2.4 5-2.4 7 0"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </motion.div>
    </section>
  );
}

function captionFor(name: PersonaExpression): string {
  return name === 'neutral' ? 'At rest.' : `${name[0]?.toUpperCase()}${name.slice(1)}.`;
}
