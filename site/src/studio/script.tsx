import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { EXPRESSION_NAMES, type PersonaExpression } from 'persona-avatar/web';
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useState } from 'react';
import { Eyes } from '../eyes';
import { type Beat, GAZES, type Gaze, lengthOf, newId, PRESETS, SECONDS } from './store';

interface ScriptProps {
  script: Beat[];
  /** The beat playing now, and how far through it, while playing. */
  playing: { index: number; within: number } | null;
  onChange: (script: Beat[]) => void;
  onPlayFrom: (index: number) => void;
  onShare: () => void;
  shared: boolean;
}

const GAZE_NAME: Record<Gaze, string> = {
  ahead: 'Looks ahead',
  left: 'Looks left',
  right: 'Looks right',
  up: 'Looks up',
  down: 'Looks down',
};

/** The arrow for each gaze, as degrees from pointing up. */
const GAZE_TURN: Record<Gaze, number> = { ahead: 0, up: 0, right: 90, down: 180, left: 270 };

export function ScriptPanel({
  script,
  playing,
  onChange,
  onPlayFrom,
  onShare,
  shared,
}: ScriptProps) {
  const [picking, setPicking] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ beat: Beat; at: number } | null>(null);
  const clearRemoved = useCallback(() => setRemoved(null), []);

  const update = (id: string, patch: Partial<Beat>) =>
    onChange(script.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const remove = (id: string) => {
    const at = script.findIndex((b) => b.id === id);
    const beat = script[at];
    if (!beat) return;
    onChange(script.filter((b) => b.id !== id));
    setRemoved({ beat, at });
  };
  const undo = () => {
    if (!removed) return;
    const next = [...script];
    next.splice(removed.at, 0, removed.beat);
    onChange(next);
    setRemoved(null);
  };
  const move = (id: string, by: number) => {
    const at = script.findIndex((b) => b.id === id);
    const to = at + by;
    if (at < 0 || to < 0 || to >= script.length) return;
    const next = [...script];
    const [beat] = next.splice(at, 1);
    if (beat) next.splice(to, 0, beat);
    onChange(next);
    // The focus stays on the beat that moved, once the list has been redrawn.
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-beat="${id}"] .beat-grip`)?.focus();
    });
  };
  const add = () => {
    const last = script[script.length - 1];
    const beat: Beat = {
      id: newId(),
      expression: last?.expression === 'speaking' ? 'listening' : 'speaking',
      line: '',
      seconds: 2,
      gaze: 'ahead',
    };
    onChange([...script, beat]);
    requestAnimationFrame(() => {
      document.querySelector<HTMLInputElement>(`[data-beat="${beat.id}"] .beat-line`)?.focus();
    });
  };

  const total = lengthOf(script);
  return (
    <div className="script">
      <header className="group-head">
        <h2>Script</h2>
        <span className="script-length">{total.toFixed(1)} s</span>
        <label className="menu">
          <span className="sr">Start from</span>
          <select
            value=""
            onChange={(event) => {
              const preset = PRESETS.find((p) => p.name === event.target.value);
              if (preset) onChange(preset.beats());
            }}
          >
            <option value="" disabled>
              Start from…
            </option>
            {PRESETS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="chip" onClick={onShare} aria-live="polite">
          {shared ? 'Link copied' : 'Share'}
        </button>
      </header>

      {script.length === 0 ? (
        <div className="script-empty">
          <span className="script-empty-bubbles" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <p className="script-empty-title">Write its first line</p>
          <p className="script-empty-sub">Each beat is a face, a line and how long it holds.</p>
          <button type="button" className="chip chip-strong" onClick={add}>
            Add a beat
          </button>
        </div>
      ) : (
        <Reorder.Group axis="y" values={script} onReorder={onChange} className="beats">
          {script.map((beat, index) => (
            <BeatRow
              key={beat.id}
              beat={beat}
              index={index}
              progress={playing?.index === index ? playing.within : null}
              picking={picking === beat.id}
              onPicking={(on) => setPicking(on ? beat.id : null)}
              onChange={(patch) => update(beat.id, patch)}
              onRemove={() => remove(beat.id)}
              onMove={(by) => move(beat.id, by)}
              onPlay={() => onPlayFrom(index)}
            />
          ))}
        </Reorder.Group>
      )}

      {script.length > 0 ? (
        <button type="button" className="add-beat" onClick={add} disabled={script.length >= 40}>
          <span aria-hidden>+</span> Add a beat
        </button>
      ) : null}

      <AnimatePresence>
        {removed ? (
          <Toast key={removed.beat.id} onDone={clearRemoved}>
            Beat removed
            <button type="button" onClick={undo}>
              Undo
            </button>
          </Toast>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function BeatRow({
  beat,
  index,
  progress,
  picking,
  onPicking,
  onChange,
  onRemove,
  onMove,
  onPlay,
}: {
  beat: Beat;
  index: number;
  progress: number | null;
  picking: boolean;
  onPicking: (on: boolean) => void;
  onChange: (patch: Partial<Beat>) => void;
  onRemove: () => void;
  onMove: (by: number) => void;
  onPlay: () => void;
}) {
  const controls = useDragControls();
  const nudge = (by: number) =>
    onChange({
      seconds:
        Math.round(Math.min(SECONDS.max, Math.max(SECONDS.min, beat.seconds + by)) * 10) / 10,
    });
  const gripKeys = (event: KeyboardEvent) => {
    if (!event.altKey) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onMove(-1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      onMove(1);
    }
  };
  const nextGaze = GAZES[(GAZES.indexOf(beat.gaze) + 1) % GAZES.length] ?? 'ahead';

  return (
    <Reorder.Item
      value={beat}
      dragListener={false}
      dragControls={controls}
      className="beat"
      data-beat={beat.id}
      data-playing={progress !== null || undefined}
      layout="position"
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
      whileDrag={{ scale: 1.02, boxShadow: '0 18px 40px -18px rgba(0,0,0,0.45)', zIndex: 5 }}
    >
      {progress !== null ? (
        <span className="beat-progress" style={{ transform: `scaleX(${progress})` }} />
      ) : null}
      <button
        type="button"
        className="beat-grip"
        aria-label={`Beat ${index + 1}. Drag, or Alt with the arrow keys, to move it.`}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={gripKeys}
      >
        <svg viewBox="0 0 8 14" width="8" height="14" aria-hidden>
          <circle cx="2" cy="2" r="1.2" />
          <circle cx="6" cy="2" r="1.2" />
          <circle cx="2" cy="7" r="1.2" />
          <circle cx="6" cy="7" r="1.2" />
          <circle cx="2" cy="12" r="1.2" />
          <circle cx="6" cy="12" r="1.2" />
        </svg>
      </button>
      <button
        type="button"
        className="beat-face"
        aria-label={`Face: ${beat.expression}. Change it.`}
        aria-expanded={picking}
        onClick={() => onPicking(!picking)}
      >
        <Eyes name={beat.expression} size={22} />
      </button>
      <input
        className="beat-line"
        value={beat.line}
        placeholder={`Says nothing (${beat.expression})`}
        maxLength={120}
        aria-label={`Line for beat ${index + 1}`}
        onChange={(event) => onChange({ line: event.target.value })}
      />
      <div className="beat-tools">
        <button
          type="button"
          className="beat-gaze"
          aria-label={`${GAZE_NAME[beat.gaze]}. Change to ${GAZE_NAME[nextGaze].toLowerCase()}.`}
          data-label={GAZE_NAME[beat.gaze]}
          onClick={() => onChange({ gaze: nextGaze })}
        >
          {beat.gaze === 'ahead' ? (
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <circle cx="8" cy="8" r="2.6" />
              <circle cx="8" cy="8" r="6" fill="none" strokeWidth="1.5" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              aria-hidden
              style={{ rotate: `${GAZE_TURN[beat.gaze]}deg` }}
            >
              <path d="M8 2.5 13 9H9.6v4.5H6.4V9H3Z" />
            </svg>
          )}
        </button>
        <fieldset className="stepper" aria-label={`Holds ${beat.seconds} seconds`}>
          <button type="button" onClick={() => nudge(-0.2)} aria-label="Shorter">
            −
          </button>
          <span className="stepper-value">{beat.seconds.toFixed(1)} s</span>
          <button type="button" onClick={() => nudge(0.2)} aria-label="Longer">
            +
          </button>
        </fieldset>
        <button type="button" className="beat-play" onClick={onPlay} aria-label="Play from here">
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
            <path d="M4.5 2.8v10.4L13 8Z" />
          </svg>
        </button>
        <button type="button" className="beat-remove" onClick={onRemove} aria-label="Remove beat">
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
            <path d="m4 4 8 8M12 4l-8 8" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {picking ? (
          <motion.div
            className="beat-faces"
            role="group"
            aria-label="Face for this beat"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <div className="beat-faces-inner">
              {EXPRESSION_NAMES.map((name: PersonaExpression) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={beat.expression === name}
                  aria-label={name}
                  data-label={name}
                  onClick={() => {
                    onChange({ expression: name });
                    onPicking(false);
                  }}
                >
                  <Eyes name={name} size={20} />
                </button>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Reorder.Item>
  );
}

function Toast({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  // Long enough to read and reach for Undo.
  useEffect(() => {
    const id = window.setTimeout(onDone, 5000);
    return () => window.clearTimeout(id);
  }, [onDone]);
  return (
    <motion.div
      className="toast"
      role="status"
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, transition: { duration: 0.16 } }}
      transition={{ type: 'spring', stiffness: 520, damping: 34 }}
    >
      {children}
    </motion.div>
  );
}
