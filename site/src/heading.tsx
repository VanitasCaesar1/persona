import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

interface HeadingProps {
  id: string;
  /** The plain words, then the italic ones. */
  plain: string;
  accent?: string;
  /** Anything after the words, such as code. */
  children?: ReactNode;
}

const WORD = {
  hidden: { opacity: 0, y: '0.5em', filter: 'blur(10px)' },
  shown: { opacity: 1, y: '0em', filter: 'blur(0px)' },
};

/** A section's title: its words rise out of a blur, one after another, as it scrolls in. */
export function Heading({ id, plain, accent, children }: HeadingProps) {
  const reduced = useReducedMotion();
  const words = [
    ...plain.split(' ').map((w) => ({ w, em: false })),
    ...(accent ? accent.split(' ').map((w) => ({ w, em: true })) : []),
  ];
  if (reduced) {
    return (
      <h2 id={id}>
        {plain} {accent ? <em>{accent}</em> : null}
        {children}
      </h2>
    );
  }
  return (
    <motion.h2
      id={id}
      className="reveal"
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.6 }}
      transition={{ staggerChildren: 0.06 }}
      aria-label={`${plain} ${accent ?? ''}`.trim()}
    >
      {words.map(({ w, em }, i) => (
        <motion.span
          // biome-ignore lint/suspicious/noArrayIndexKey: the words never reorder.
          key={i}
          className={em ? 'word em' : 'word'}
          variants={WORD}
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          aria-hidden
        >
          {w}
        </motion.span>
      ))}
      {children}
    </motion.h2>
  );
}
