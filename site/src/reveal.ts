import { useReducedMotion } from 'motion/react';

/** One thing rising out of a blur into place, the same move the headings make with their words. */
export const RISE_IN = {
  hidden: { opacity: 0, y: 28, filter: 'blur(8px)' },
  shown: { opacity: 1, y: 0, filter: 'blur(0px)' },
};

export const FROM_LEFT = {
  hidden: { opacity: 0, x: -48, scale: 0.94 },
  shown: { opacity: 1, x: 0, scale: 1 },
};

export const FROM_RIGHT = {
  hidden: { opacity: 0, x: 48 },
  shown: { opacity: 1, x: 0 },
};

export const REVEAL_SPRING = { type: 'spring', stiffness: 170, damping: 24 } as const;

/**
 * Props for a group that reveals as it scrolls into view, once, its children following one after
 * another. Its children take `variants` (RISE_IN and the rest). With reduced motion the group gets
 * no start state, so everything simply shows.
 */
export function useReveal(stagger = 0.08, amount = 0.2) {
  const reduced = useReducedMotion();
  if (reduced) return {};
  return {
    initial: 'hidden',
    whileInView: 'shown',
    viewport: { once: true, amount },
    transition: { staggerChildren: stagger },
  } as const;
}
