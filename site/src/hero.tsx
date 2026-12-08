import { AnimatePresence, animate, type MotionValue, motion, useMotionValue } from 'motion/react';
import {
  EXPRESSION_NAMES,
  Persona,
  type PersonaExpression,
  PersonaJoystick,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DIAL, Dial } from './dial';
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
  const stick = useRef<HTMLDivElement>(null);
  /** Who is steering right now: a finger or mouse on the stick, or keys held. */
  const steering = useRef({ pointer: false, keys: new Set<string>() });
  const [size, setSize] = useState(520);
  const [beat, setBeat] = useState(0);
  const [follow, setFollow] = useState(true);
  /** Focus: everything else fades away and the face fills the screen. */
  const [focused, setFocused] = useState(false);
  const [lens, setLens] = useState({ x: 0, y: 0, scale: 1 });
  const stage = useRef<HTMLButtonElement>(null);
  const focusedRef = useRef(false);
  focusedRef.current = focused;
  const step = SCRIPT[beat % SCRIPT.length] ?? SCRIPT[0];

  // The figure's width: as wide as fits, never wider than 560.
  useEffect(() => {
    const fit = () =>
      setSize(
        Math.min(560, Math.round(window.innerWidth - 32), Math.round(window.innerHeight * 0.56)),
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

  // It looks at the pointer, wherever it is on the page, except while someone is steering.
  useEffect(() => {
    if ((!follow && !focused) || !matchMedia('(pointer: fine)').matches) return;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const move = (event: PointerEvent) => {
      if (steering.current.pointer || steering.current.keys.size) return;
      const box = figure.current?.getBoundingClientRect();
      if (!box) return;
      // Focused, the face is in the middle of the screen, wherever the figure was laid out.
      const cx = focusedRef.current ? window.innerWidth / 2 : box.left + box.width / 2;
      const cy = focusedRef.current ? window.innerHeight * 0.42 : box.top + box.height * 0.3;
      x.set(clamp((event.clientX - cx) / (window.innerWidth * 0.4)));
      y.set(clamp((event.clientY - cy) / (window.innerHeight * 0.45)));
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      animate(x, 0, { type: 'spring', stiffness: 180, damping: 20 });
      animate(y, 0, { type: 'spring', stiffness: 180, damping: 20 });
    };
  }, [follow, focused, x, y]);

  const enter = useCallback(() => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const scale = Math.min(
      (window.innerHeight * 0.86) / box.height,
      (window.innerWidth * 0.94) / box.width,
      2.2,
    );
    setLens({
      x: window.innerWidth / 2 - (box.left + box.width / 2),
      y: window.innerHeight / 2 - (box.top + box.height / 2),
      scale,
    });
    setFocused(true);
  }, []);

  // While focused: the page is still, and a click anywhere, a scroll or a resize brings it back.
  useEffect(() => {
    const root = document.documentElement;
    if (!focused) {
      if (root.dataset.focus === 'on') root.dataset.focus = 'off';
      return;
    }
    root.dataset.focus = 'on';
    const leave = () => setFocused(false);
    const click = (event: MouseEvent) => {
      if (!stage.current?.contains(event.target as Node)) leave();
    };
    const wheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) > 24) leave();
    };
    window.addEventListener('click', click);
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('resize', leave);
    return () => {
      window.removeEventListener('click', click);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('resize', leave);
    };
  }, [focused]);

  const typed = useTyped(
    auto && step ? step.line : captionFor(expression),
    Boolean(auto && step?.speaks),
  );
  const wink = useCallback((lid: MotionValue<number>) => {
    animate(lid, [0, 1, 1, 0], { duration: 0.55, times: [0, 0.16, 0.7, 1], ease: 'easeOut' });
  }, []);

  // Letting go of the stick, anywhere on the page.
  useEffect(() => {
    const release = () => {
      steering.current.pointer = false;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, []);

  // Picking the expression already showing goes back to neutral, the default.
  const current = useRef(expression);
  current.current = expression;
  const choose = useCallback(
    (name: PersonaExpression) => {
      onTakeOver();
      onExpression(name === current.current && name !== 'neutral' ? 'neutral' : name);
    },
    [onExpression, onTakeOver],
  );

  // Keyboard: 1 to 0 pick an expression, Esc goes back to neutral, Q and E wink, WASD steer the
  // stick, F follows.
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const typing = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      return (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        Boolean(el?.closest('input, textarea, select, [contenteditable="true"]'))
      );
    };
    // WASD drive the real stick, so the knob moves with the face.
    const press = (type: 'keydown' | 'keyup', key: string) => {
      const pad = stick.current?.querySelector('[role="application"]');
      pad?.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
    };
    const down = (event: KeyboardEvent) => {
      if (typing(event)) return;
      const key = event.key.toLowerCase();
      const arrow = WASD[key];
      if (arrow) {
        event.preventDefault();
        if (event.repeat) return;
        steering.current.keys.add(key);
        onTakeOver();
        press('keydown', arrow);
        return;
      }
      if (event.repeat) return;
      const index = SHORTCUTS.indexOf(key);
      if (index >= 0) {
        const name = EXPRESSION_NAMES[index];
        if (name) choose(name);
      } else if (key === 'escape' && focusedRef.current) {
        setFocused(false);
      } else if (key === 'escape') {
        onTakeOver();
        onExpression('neutral');
      } else if (key === 'q') wink(blinkLeft);
      else if (key === 'e') wink(blinkRight);
      else if (key === 'f') setFollow((on) => !on);
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const arrow = WASD[key];
      if (arrow && steering.current.keys.delete(key)) press('keyup', arrow);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [choose, onExpression, onTakeOver, wink, blinkLeft, blinkRight]);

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
          <Bubble
            expression={expression}
            text={typed}
            typing={Boolean(auto && step?.speaks && typed.length < step.line.length)}
          />
          <motion.button
            ref={stage}
            type="button"
            className="stage"
            aria-pressed={focused}
            aria-label={focused ? 'Leave focus' : 'Focus on Persona'}
            onClick={() => (focused ? setFocused(false) : enter())}
            initial={false}
            animate={focused ? lens : { x: 0, y: 0, scale: 1 }}
            transition={focused ? LENS_IN : LENS_OUT}
          >
            <Persona
              x={x}
              y={y}
              blinkLeft={blinkLeft}
              blinkRight={blinkRight}
              expression={expression}
              size={size}
              palette={palette}
            />
          </motion.button>
        </div>
        <AnimatePresence>
          {focused ? (
            <motion.p
              className="focus-hint"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.35, duration: 0.4 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              <span className="hint-fine">
                <kbd>Esc</kbd> or click to return
              </span>
              <span className="hint-touch">Tap to return</span>
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      <motion.div
        className="controls"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <button
          type="button"
          className="wink"
          onClick={() => wink(blinkLeft)}
          data-label="Wink left"
          aria-label="Wink left"
        >
          <svg viewBox="0 0 28 20" width="26" height="19" aria-hidden>
            <path
              d="M3.5 11.5c2.6-2.8 6-2.8 8.6 0"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <ellipse cx="20.5" cy="10" rx="3.2" ry="4.4" fill="currentColor" />
          </svg>
        </button>

        <Dial
          expression={expression}
          onPick={choose}
          follow={follow}
          onFollow={() => setFollow((on) => !on)}
        >
          <div
            ref={stick}
            onPointerDown={() => {
              steering.current.pointer = true;
              onTakeOver();
            }}
          >
            <PersonaJoystick x={x} y={y} palette={pad} size={DIAL.pad} />
          </div>
        </Dial>

        <button
          type="button"
          className="wink"
          onClick={() => wink(blinkRight)}
          data-label="Wink right"
          aria-label="Wink right"
        >
          <svg viewBox="0 0 28 20" width="26" height="19" aria-hidden>
            <ellipse cx="7.5" cy="10" rx="3.2" ry="4.4" fill="currentColor" />
            <path
              d="M15.9 11.5c2.6-2.8 6-2.8 8.6 0"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </motion.div>
      <p className="keys">
        <span>
          <kbd>1</kbd>–<kbd>0</kbd> faces
        </span>
        <span>
          <kbd>Q</kbd>
          <kbd>E</kbd> wink
        </span>
        <span>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> look
        </span>
        <span>
          <kbd>F</kbd> follow
        </span>
        <span>
          <kbd>Esc</kbd> neutral
        </span>
        <span>click the face to focus</span>
      </p>
    </section>
  );
}

function captionFor(name: PersonaExpression): string {
  return name === 'neutral' ? 'At rest' : `${name[0]?.toUpperCase()}${name.slice(1)}`;
}

/** The keys for the ten expressions, in order. */
const SHORTCUTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const WASD: Record<string, string> = {
  w: 'ArrowUp',
  a: 'ArrowLeft',
  s: 'ArrowDown',
  d: 'ArrowRight',
};

/**
 * What it is saying, in a bubble off the side of its head. The bubble keeps its place and grows
 * or shrinks to the words; the mark at its start shows what the face is doing.
 */
function Bubble({
  expression,
  text,
  typing,
}: {
  expression: PersonaExpression;
  text: string;
  typing: boolean;
}) {
  const voice = expression === 'listening' || expression === 'speaking';
  return (
    <motion.div className="bubble" layout transition={BUBBLE} aria-live="polite">
      <motion.span className="bubble-mark" layout="position" transition={BUBBLE} aria-hidden>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={voice ? 'voice' : expression === 'thinking' ? 'thinking' : expression}
            className="bubble-mark-inner"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
          >
            {voice ? (
              <span className={`wave ${expression}`}>
                <i />
                <i />
                <i />
                <i />
              </span>
            ) : expression === 'thinking' ? (
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
            ) : (
              <span className="bubble-egg">
                <Eyes name={expression} size={16} />
              </span>
            )}
          </motion.span>
        </AnimatePresence>
      </motion.span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={typing ? 'typing' : text}
          className="bubble-text"
          layout="position"
          initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -6, filter: 'blur(4px)', transition: { duration: 0.14 } }}
          transition={BUBBLE}
        >
          {text}
          {typing ? <span className="caret" /> : null}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
}

const BUBBLE = { type: 'spring', stiffness: 420, damping: 34 } as const;
/** Into focus on a soft spring; back out a little quicker. */
const LENS_IN = { type: 'spring', stiffness: 170, damping: 24, mass: 1 } as const;
const LENS_OUT = { type: 'spring', stiffness: 240, damping: 30 } as const;
