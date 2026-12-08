import { AnimatePresence, motion } from 'motion/react';
import type { PersonaExpression } from 'persona-avatar/web';
import { Eyes } from './eyes';

/**
 * What it is saying, in a bubble off the side of its head. The bubble keeps its place and grows
 * or shrinks to the words; the mark at its start shows what the face is doing.
 */
export function Bubble({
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
