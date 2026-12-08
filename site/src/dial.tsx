import { motion } from 'motion/react';
import { EXPRESSION_NAMES, type PersonaExpression } from 'persona-avatar/web';

/** The dial holds the ten moods, one per number key; the states with motion live in the studio. */
export const MOODS = EXPRESSION_NAMES.slice(0, 10);

import type { CSSProperties, ReactNode } from 'react';
import { Eyes } from './eyes';

/** The dial's measurements, in CSS pixels. */
export const DIAL = {
  size: 252,
  /** The joystick in the middle. */
  pad: 100,
  /** From the centre to each expression. */
  ring: 91,
  /** The arc the ten expressions spread over, leaving a gap at the bottom for the follow switch. */
  sweep: 296,
} as const;

const SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const;
/** The key for each expression, in order. */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

/** Degrees clockwise from the top. */
function angleOf(index: number) {
  return -DIAL.sweep / 2 + (index * DIAL.sweep) / (MOODS.length - 1);
}

function title(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function place(angle: number, radius: number) {
  const r = (angle * Math.PI) / 180;
  return { x: Math.sin(r) * radius, y: -Math.cos(r) * radius };
}

/** Bezel ticks: a long one at each expression, short ones between, none across the gap. */
const TICKS = (() => {
  const out: { a: number; major: boolean }[] = [];
  const step = DIAL.sweep / (MOODS.length - 1) / 4;
  for (let a = -DIAL.sweep / 2; a <= DIAL.sweep / 2 + 0.01; a += step) {
    const n = Math.round((a + DIAL.sweep / 2) / step);
    out.push({ a, major: n % 4 === 0 });
  }
  return out;
})();

interface DialProps {
  expression: PersonaExpression;
  onPick: (name: PersonaExpression) => void;
  follow: boolean;
  onFollow: () => void;
  /** The joystick, set in the middle. */
  children: ReactNode;
}

/**
 * The expression dial: the joystick in the middle, the ten expressions round the bezel like the
 * hours on a watch, and a lit head that travels round to the one you pick.
 */
export function Dial({ expression, onPick, follow, onFollow, children }: DialProps) {
  const half = DIAL.size / 2;
  const index = MOODS.indexOf(expression);
  // A state from the studio's set has no place on the dial: the lit head steps out of sight.
  const active = Math.max(0, index);
  const angle = angleOf(active);
  const followAt = place(180, DIAL.ring);

  return (
    <div className="dial" style={{ width: DIAL.size, height: DIAL.size }}>
      <svg
        className="dial-ticks"
        viewBox={`${-half} ${-half} ${DIAL.size} ${DIAL.size}`}
        width={DIAL.size}
        height={DIAL.size}
        aria-hidden
      >
        {TICKS.map(({ a, major }) => {
          const from = place(a, half - 4);
          const to = place(a, half - (major ? 10 : 7));
          return (
            <line
              key={a}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              className={major ? 'major' : undefined}
            />
          );
        })}
      </svg>

      <motion.div
        className="dial-marker"
        initial={false}
        animate={{ rotate: angle, opacity: index < 0 ? 0 : 1 }}
        transition={SPRING}
        aria-hidden
      >
        <span className="dial-spill" style={{ top: half - DIAL.ring - 46 }} />
        <motion.span
          className="dial-lit"
          style={{ top: half - DIAL.ring - 23 }}
          initial={false}
          animate={{ rotate: -angle }}
          transition={SPRING}
        />
      </motion.div>

      <fieldset className="dial-faces" aria-label="Expression">
        {MOODS.map((name, i) => {
          const a = angleOf(i);
          const at = place(a, DIAL.ring);
          const out = place(a, 1);
          const on = expression === name;
          // Choosing the lit one again goes back to neutral, so its label says so.
          const back = on && name !== 'neutral';
          return (
            <button
              key={name}
              type="button"
              className="dial-face"
              aria-pressed={on}
              aria-label={name}
              data-label={back ? 'Back to neutral' : title(name)}
              data-key={back ? 'Esc' : KEYS[i]}
              style={
                {
                  left: half + at.x - 20,
                  top: half + at.y - 20,
                  '--ux': out.x.toFixed(3),
                  '--uy': out.y.toFixed(3),
                } as CSSProperties
              }
              onClick={() => onPick(name)}
            >
              <Eyes name={name} size={30} />
            </button>
          );
        })}
      </fieldset>

      <button
        type="button"
        className="dial-face dial-follow"
        aria-pressed={follow}
        aria-label="Follow the cursor"
        data-label={follow ? 'Following you' : 'Follow the cursor'}
        data-key="F"
        style={
          {
            left: half + followAt.x - 16,
            top: half + followAt.y - 16,
            '--ux': 0,
            '--uy': 1,
          } as CSSProperties
        }
        onClick={onFollow}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden>
          <path d="M5.5 4 19 10.2l-6 1.9-2 6Z" fill="currentColor" />
        </svg>
      </button>

      <div className="dial-pad" style={{ width: DIAL.pad, height: DIAL.pad }}>
        {children}
      </div>
    </div>
  );
}
