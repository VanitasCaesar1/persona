import { motion, useMotionValue } from 'motion/react';
import { EXPRESSION_NAMES, Persona, type PersonaPalette } from 'persona-avatar/web';
import { useEffect, useRef, useState } from 'react';

/**
 * Every expression side by side, each frozen at the same moment (`at`), so they can be compared
 * and their code copied. Opened by `#board`.
 */
export function Board({ palette, onClose }: { palette: PersonaPalette; onClose: () => void }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [copied, setCopied] = useState<string | null>(null);
  const self = useRef<HTMLDivElement>(null);

  useEffect(() => {
    self.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const copy = async (name: string) => {
    try {
      await navigator.clipboard.writeText(`<Persona x={x} y={y} expression="${name}" />`);
      setCopied(name);
      window.setTimeout(() => setCopied((c) => (c === name ? null : c)), 1600);
    } catch {}
  };

  return (
    <motion.div
      ref={self}
      className="board"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="board-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
    >
      <header className="board-head">
        <div>
          <h2 id="board-title">Every face</h2>
          <p>Press one to copy its code.</p>
        </div>
        <button type="button" className="chip" onClick={onClose}>
          Done
        </button>
      </header>
      <motion.div
        className="board-grid"
        initial="hidden"
        animate="shown"
        transition={{ staggerChildren: 0.03 }}
      >
        {EXPRESSION_NAMES.map((name, i) => (
          <motion.button
            key={name}
            type="button"
            className="board-cell"
            onClick={() => copy(name)}
            variants={{ hidden: { opacity: 0, y: 14 }, shown: { opacity: 1, y: 0 } }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          >
            <Persona x={x} y={y} expression={name} size={200} palette={palette} at={0.6} />
            <span className="board-name">
              {name}
              {i >= 10 ? <span className="board-tag">moves</span> : null}
            </span>
            <code className="board-code">
              {copied === name ? 'Copied' : `expression="${name}"`}
            </code>
          </motion.button>
        ))}
      </motion.div>
    </motion.div>
  );
}
