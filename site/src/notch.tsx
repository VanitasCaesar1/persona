import { motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef } from 'react';

interface NotchProps {
  repo: string;
  /** Where the mark goes, and the links before GitHub. */
  home?: string;
  links?: readonly { href: string; label: string; current?: boolean }[];
  scheme: 'light' | 'dark';
  onToggleScheme: () => void;
}

/**
 * The header, as a MacBook notch: true black in both themes, hanging from the top edge with the
 * concave shoulders a real notch has. The little head in it watches the pointer.
 */
const LANDING = [
  { href: '#expressions', label: 'Faces' },
  { href: '#install', label: 'Install' },
  { href: '#api', label: 'API' },
  { href: 'studio/', label: 'Studio' },
] as const;

export function Notch({
  repo,
  home = '#top',
  links = LANDING,
  scheme,
  onToggleScheme,
}: NotchProps) {
  const mark = useRef<HTMLSpanElement>(null);
  const lookX = useSpring(useMotionValue(0), { stiffness: 300, damping: 26 });
  const lookY = useSpring(useMotionValue(0), { stiffness: 300, damping: 26 });

  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const move = (event: PointerEvent) => {
      const box = mark.current?.getBoundingClientRect();
      if (!box) return;
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const length = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, length / 240);
      lookX.set((dx / length) * reach * 3.2);
      lookY.set((dy / length) * reach * 2.6);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [lookX, lookY]);

  return (
    <header className="notch">
      <a className="notch-mark" href={home} aria-label="Persona, back to the top">
        <span className="notch-head" ref={mark} aria-hidden>
          <motion.span className="notch-eyes" style={{ x: lookX, y: lookY }}>
            <i />
            <i />
          </motion.span>
        </span>
        <span className="notch-name">Persona</span>
      </a>
      <nav aria-label="Sections">
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={'current' in link && link.current ? 'page' : undefined}
          >
            {link.label}
          </a>
        ))}
        <a href={repo} className="notch-gh">
          <span className="sr">GitHub</span>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
            />
          </svg>
        </a>
        <button
          type="button"
          className="notch-theme"
          onClick={onToggleScheme}
          aria-label={`Switch to ${scheme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {scheme === 'dark' ? (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
              <circle cx="12" cy="12" r="4.2" fill="currentColor" />
              <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
              </g>
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
              <path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </nav>
    </header>
  );
}
