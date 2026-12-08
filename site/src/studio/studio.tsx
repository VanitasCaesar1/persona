import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import {
  darkPalette,
  lightPalette,
  Persona,
  PersonaJoystick,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bubble } from '../bubble';
import { Eyes } from '../eyes';
import { Notch } from '../notch';
import { useScheme } from '../theme';
import { Board } from './board';
import { backdropFill, paletteOf } from './colour';
import type { Part } from './colour-field';
import { poseOf } from './export';
import { LookPanel } from './look';
import { ScriptPanel } from './script';
import { ShareSheet } from './share';
import {
  type Beat,
  beatAt,
  GAZE_AT,
  lengthOf,
  load,
  readLink,
  type Studio as State,
  save,
  scriptLink,
} from './store';

const REPO = 'https://github.com/VanitasCaesar1/persona';
const LINKS = [
  { href: '../#expressions', label: 'Faces' },
  { href: '../#install', label: 'Install' },
  { href: './', label: 'Studio', current: true },
] as const;
const SPRING = { type: 'spring', stiffness: 120, damping: 18 } as const;

export function Studio() {
  const [scheme, toggleScheme] = useScheme();
  const [state, setState] = useState<State>(load);
  const [active, setActive] = useState<Part>('head');
  const [tab, setTab] = useState<'look' | 'script'>('look');
  const [sharing, setSharing] = useState(false);
  const [board, setBoard] = useState(() => readLink(location.hash).board);
  const [copied, setCopied] = useState(false);
  const reduced = useReducedMotion();
  const { look, script } = state;

  // Kept between visits, a moment after the last change.
  useEffect(() => {
    const id = window.setTimeout(() => save(state), 250);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const read = () => setBoard(readLink(location.hash).board);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const closeBoard = useCallback(() => {
    history.replaceState(null, '', location.pathname + location.search);
    setBoard(false);
  }, []);

  const palette = useMemo(() => paletteOf(look, scheme), [look, scheme]);
  const dark =
    look.backdrop === 'night' ? true : look.backdrop === 'paper' ? false : scheme === 'dark';
  const base: PersonaPalette = dark ? darkPalette : lightPalette;

  // --- playback ------------------------------------------------------------------------------
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const blinkLeft = useMotionValue(0);
  const blinkRight = useMotionValue(0);
  const total = lengthOf(script);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const clock = useRef({ start: 0, from: 0 });

  const playFrom = useCallback(
    (index: number) => {
      if (!script.length) return;
      let from = 0;
      for (let i = 0; i < index; i++) from += script[i]?.seconds ?? 0;
      clock.current = { start: performance.now(), from };
      setTime(from);
      setPlaying(true);
    },
    [script],
  );
  const stop = useCallback(() => setPlaying(false), []);

  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const tick = (now: number) => {
      const t = clock.current.from + (now - clock.current.start) / 1000;
      if (t >= total) {
        setTime(0);
        setPlaying(false);
        return;
      }
      setTime(t);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, total]);

  const now = playing && script.length ? beatAt(script, time) : null;
  const beat: Beat | undefined = now ? script[now.index] : undefined;

  // Each beat turns the figure to its gaze; stopping hands it back to the stick, centred.
  useEffect(() => {
    if (!playing) return;
    const [gx, gy] = beat ? GAZE_AT[beat.gaze] : [0, 0];
    const ax = animate(x, gx, SPRING);
    const ay = animate(y, gy, SPRING);
    return () => {
      ax.stop();
      ay.stop();
    };
  }, [playing, beat, x, y]);
  useEffect(() => {
    if (playing) return;
    animate(x, 0, SPRING);
    animate(y, 0, SPRING);
  }, [playing, x, y]);

  const expression = beat?.expression ?? look.expression;
  const pose = useMemo(() => poseOf(expression, look.glow), [expression, look.glow]);

  // --- the arrival: eyes shut, rising out of the haze, then a look round -----------------------
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (reduced) {
      setArrived(true);
      return;
    }
    blinkLeft.set(1);
    blinkRight.set(1);
    const runs = [
      animate(blinkLeft, 0, { delay: 0.75, duration: 0.18 }),
      animate(blinkRight, 0, { delay: 0.78, duration: 0.18 }),
      animate(x, [0, -0.5, 0.42, 0], { delay: 1.05, duration: 1.5, times: [0, 0.3, 0.7, 1] }),
    ];
    const id = window.setTimeout(() => setArrived(true), 2600);
    return () => {
      for (const run of runs) run.stop();
      window.clearTimeout(id);
    };
  }, [reduced, blinkLeft, blinkRight, x]);

  // --- keys: space plays, E exports ------------------------------------------------------------
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, button, [role="application"], dialog')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === ' ') {
        event.preventDefault();
        if (playing) stop();
        else playFrom(0);
      } else if (event.key.toLowerCase() === 'e') {
        setSharing(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, stop, playFrom]);

  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(420);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const box = el.getBoundingClientRect();
      setSize(Math.max(220, Math.min(540, box.width - 48, (box.height - 96) * 0.86)));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(scriptLink(script));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="studio" data-tab={tab}>
      <Notch repo={REPO} home="../" links={LINKS} scheme={scheme} onToggleScheme={toggleScheme} />

      <aside className="panel panel-look" aria-label="Look">
        <LookPanel
          look={look}
          base={base}
          palette={palette}
          active={active}
          onActive={setActive}
          onChange={(next) => setState((s) => ({ ...s, look: next }))}
        />
      </aside>

      <main className="stage-col">
        <div className={`stage stage-${look.backdrop}`} ref={stage}>
          <motion.div
            className="stage-figure"
            initial={reduced ? false : { opacity: 0, y: 26, filter: 'blur(14px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <AnimatePresence>
              {beat?.line ? (
                <motion.div
                  key="bubble"
                  className="stage-bubble"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14 } }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                >
                  <Bubble expression={beat.expression} text={beat.line} typing={false} />
                </motion.div>
              ) : null}
            </AnimatePresence>
            <Persona
              x={x}
              y={y}
              blinkLeft={blinkLeft}
              blinkRight={blinkRight}
              expression={pose}
              size={size}
              idle={look.idle}
              palette={palette}
            />
          </motion.div>
          <button
            type="button"
            className="export-button"
            onClick={() => setSharing(true)}
            aria-keyshortcuts="E"
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path
                d="M8 2v8M4.6 6.6 8 10l3.4-3.4M3 12.5h10"
                fill="none"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Export
          </button>
          <div className={`stage-stick${playing || !arrived ? ' is-quiet' : ''}`}>
            <PersonaJoystick
              x={x}
              y={y}
              size={84}
              palette={
                dark
                  ? {
                      pad: 'rgba(255,255,255,0.06)',
                      padEdge: 'rgba(255,255,255,0.1)',
                      dot: palette.headEye,
                      dotGlow: palette.eyeLight,
                    }
                  : {
                      pad: 'rgba(255,255,255,0.75)',
                      padEdge: 'rgba(23,21,31,0.1)',
                      guide: 'rgba(23,21,31,0.08)',
                      dot: palette.headEye,
                      dotGlow: palette.eyeLight,
                    }
              }
            />
          </div>
        </div>

        <Transport
          script={script}
          time={time}
          total={total}
          playing={playing}
          onPlay={() => playFrom(0)}
          onStop={stop}
          onSeek={playFrom}
        />
      </main>

      <aside className="panel panel-script" aria-label="Script">
        <ScriptPanel
          script={script}
          playing={now}
          onChange={(next) => setState((s) => ({ ...s, script: next }))}
          onPlayFrom={playFrom}
          onShare={share}
          shared={copied}
        />
      </aside>

      <nav className="tabs" aria-label="Panels">
        <div className="seg" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'look'}
            onClick={() => setTab('look')}
          >
            Look
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'script'}
            onClick={() => setTab('script')}
          >
            Script
          </button>
        </div>
      </nav>

      <ShareSheet
        open={sharing}
        onClose={() => setSharing(false)}
        figure={() => stage.current?.querySelector('.stage-figure > svg') ?? null}
        script={script}
        expression={look.expression}
        palette={palette}
        glow={look.glow}
        idle={look.idle}
        backdrop={backdropFill(look, scheme)}
        page={paletteOf(look, scheme).stage}
      />

      <AnimatePresence>
        {board ? <Board palette={palette} onClose={closeBoard} /> : null}
      </AnimatePresence>
    </div>
  );
}

/** Play and stop, the time, and the script as a strip of beats you can jump into. */
function Transport({
  script,
  time,
  total,
  playing,
  onPlay,
  onStop,
  onSeek,
}: {
  script: Beat[];
  time: number;
  total: number;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
  onSeek: (index: number) => void;
}) {
  return (
    <div className="transport">
      <button
        type="button"
        className="play"
        onClick={playing ? onStop : onPlay}
        disabled={!script.length}
        aria-label={playing ? 'Stop' : 'Play the script'}
        aria-keyshortcuts="Space"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.svg
            key={playing ? 'stop' : 'play'}
            viewBox="0 0 16 16"
            width="16"
            height="16"
            aria-hidden
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 30 }}
          >
            {playing ? (
              <rect x="4" y="4" width="8" height="8" rx="1.6" />
            ) : (
              <path d="M5 3.2v9.6L12.8 8Z" />
            )}
          </motion.svg>
        </AnimatePresence>
      </button>
      <span className="time">
        {time.toFixed(1)}
        <span> / {total.toFixed(1)} s</span>
      </span>
      <fieldset className="strip" aria-label="Beats">
        {script.map((b, i) => (
          <button
            key={b.id}
            type="button"
            className="strip-beat"
            style={{ flexGrow: b.seconds }}
            onClick={() => onSeek(i)}
            aria-label={`Play from beat ${i + 1}, ${b.expression}`}
          >
            <Eyes name={b.expression} size={16} />
          </button>
        ))}
        {total > 0 ? (
          <span
            className="playhead"
            style={{ left: `${(time / total) * 100}%`, opacity: playing ? 1 : 0 }}
            aria-hidden
          />
        ) : null}
      </fieldset>
    </div>
  );
}
