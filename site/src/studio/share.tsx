import { AnimatePresence, motion } from 'motion/react';
import type { PersonaExpression, PersonaPalette } from 'persona-avatar/web';
import { useEffect, useRef, useState } from 'react';
import {
  canMp4,
  download,
  type Format,
  filmGif,
  filmLength,
  filmMp4,
  stillPng,
  stillSvg,
} from './export';
import type { Beat } from './store';

interface ShareProps {
  open: boolean;
  onClose: () => void;
  /** The live figure, for stills. */
  figure: () => SVGSVGElement | null;
  script: Beat[];
  expression: PersonaExpression;
  palette: PersonaPalette;
  glow: number;
  idle: boolean;
  /** The backdrop's colour; `null` when the backdrop is see-through. */
  backdrop: string | null;
  /** The page's own colour, for formats that cannot be see-through. */
  page: string;
}

const FORMATS: readonly { id: Format; name: string; what: string }[] = [
  { id: 'png', name: 'PNG', what: 'This moment' },
  { id: 'svg', name: 'SVG', what: 'This moment, as vectors' },
  { id: 'gif', name: 'GIF', what: 'The script' },
  { id: 'mp4', name: 'MP4', what: 'The script' },
];

const SIZES: Record<Format, readonly number[]> = {
  png: [512, 1024, 2048],
  svg: [512, 1024, 2048],
  gif: [320, 480],
  mp4: [720, 1080],
};

type State =
  | { kind: 'ready' }
  | { kind: 'working'; done: number }
  | { kind: 'saved'; name: string }
  | { kind: 'failed'; message: string };

export function ShareSheet(props: ShareProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { open, onClose } = props;

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes it through the dialog's own cancel event; this only catches a click on the backdrop.
    <dialog
      ref={dialog}
      className="sheet-dialog"
      aria-labelledby="share-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <AnimatePresence onExitComplete={() => dialog.current?.close()}>
        {open ? <Sheet key="sheet" {...props} /> : null}
      </AnimatePresence>
    </dialog>
  );
}

function Sheet({
  onClose,
  figure,
  script,
  expression,
  palette,
  glow,
  idle,
  backdrop,
  page,
}: ShareProps) {
  const [format, setFormat] = useState<Format>('png');
  const [size, setSize] = useState(1024);
  const [clear, setClear] = useState(backdrop === null);
  const [state, setState] = useState<State>({ kind: 'ready' });
  const [mp4, setMp4] = useState<boolean | null>(null);
  const abort = useRef<AbortController | null>(null);
  const moving = format === 'gif' || format === 'mp4';
  const seconds = filmLength(script);

  useEffect(() => {
    canMp4(1080).then(setMp4);
  }, []);
  useEffect(() => () => abort.current?.abort(), []);

  const choose = (next: Format) => {
    setFormat(next);
    const sizes = SIZES[next];
    if (!sizes.includes(size)) setSize(sizes[Math.min(1, sizes.length - 1)] ?? 512);
    setState({ kind: 'ready' });
  };

  const go = async () => {
    const controller = new AbortController();
    abort.current = controller;
    const name = `persona-${moving && script.length ? 'script' : expression}`;
    const fill = clear && !moving ? null : (backdrop ?? page);
    try {
      setState({ kind: 'working', done: 0 });
      let blob: Blob;
      let file: string;
      if (!moving) {
        const svgEl = figure();
        if (!svgEl) throw new Error('The figure is not on the page');
        const svg = stillSvg(svgEl, size, fill);
        blob =
          format === 'svg'
            ? new Blob([svg], { type: 'image/svg+xml' })
            : await stillPng(svg, size, fill);
        file = `${name}.${format}`;
      } else {
        const film = {
          script,
          expression,
          palette,
          glow,
          idle,
          background: backdrop ?? page,
          width: size,
          fps: format === 'gif' ? 25 : 30,
          seed: 7,
        };
        const progress = (done: number) => setState({ kind: 'working', done });
        blob =
          format === 'gif'
            ? await filmGif(film, progress, controller.signal)
            : await filmMp4(film, progress, controller.signal);
        file = `${name}.${format}`;
      }
      download(blob, file);
      setState({ kind: 'saved', name: file });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setState({ kind: 'ready' });
        return;
      }
      setState({
        kind: 'failed',
        message: error instanceof Error ? error.message : 'Something went wrong',
      });
    }
  };

  const working = state.kind === 'working';
  return (
    <motion.div
      className="share"
      tabIndex={-1}
      autoFocus
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.98, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
    >
      <header className="share-head">
        <h2 id="share-title">Export</h2>
        <button type="button" className="share-close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
            <path d="m4 4 8 8M12 4l-8 8" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <fieldset className="formats" aria-label="Format">
        {FORMATS.map((f) => {
          const off = f.id === 'mp4' && mp4 === false;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={format === f.id}
              className="format"
              disabled={working || off}
              onClick={() => choose(f.id)}
            >
              <FormatIcon format={f.id} />
              <span className="format-name">{f.name}</span>
              <span className="format-what">
                {off
                  ? 'Not in this browser'
                  : f.id === 'gif' || f.id === 'mp4'
                    ? script.length
                      ? `${f.what}, ${seconds.toFixed(1)}\u00a0s`
                      : `${seconds}\u00a0s of ${expression}`
                    : f.what}
              </span>
            </button>
          );
        })}
      </fieldset>

      <div className="share-row">
        <span className="share-label" id="size-label">
          Width
        </span>
        <fieldset className="seg" aria-labelledby="size-label">
          {SIZES[format].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={size === s}
              disabled={working}
              onClick={() => setSize(s)}
            >
              {s}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="share-row">
        <span className="share-label" id="bg-label">
          Background
        </span>
        <fieldset className="seg" aria-labelledby="bg-label">
          <button
            type="button"
            aria-pressed={moving ? false : clear}
            disabled={working || moving}
            onClick={() => setClear(true)}
          >
            See-through
          </button>
          <button
            type="button"
            aria-pressed={moving ? true : !clear}
            disabled={working}
            onClick={() => setClear(false)}
          >
            Backdrop
          </button>
        </fieldset>
      </div>
      {moving ? (
        <p className="share-note">
          GIF and MP4 can’t be see-through, so they keep the backdrop
          {backdrop === null ? ' (the page colour)' : ''}.
        </p>
      ) : null}

      <div className="share-go">
        {working ? (
          <>
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(state.done * 100)}
              aria-label="Exporting"
            >
              <span style={{ transform: `scaleX(${state.done})` }} />
            </div>
            <button type="button" className="chip" onClick={() => abort.current?.abort()}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="primary" onClick={go}>
            {state.kind === 'saved' ? 'Download again' : `Download ${format.toUpperCase()}`}
          </button>
        )}
      </div>
      <p className="share-status" role="status">
        {state.kind === 'saved'
          ? `Saved ${state.name}`
          : state.kind === 'failed'
            ? `Couldn’t export: ${state.message}`
            : state.kind === 'working' && moving
              ? `Drawing frame by frame… ${Math.round(state.done * 100)}%`
              : ''}
      </p>
    </motion.div>
  );
}

function FormatIcon({ format }: { format: Format }) {
  if (format === 'png')
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" fill="none" strokeWidth="1.6" />
        <circle cx="9" cy="10" r="1.8" />
        <path
          d="m5 18 5-5 3 3 2.5-2.5L20 18"
          fill="none"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (format === 'svg')
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <path d="M4 18C6 9 11 5 20 6" fill="none" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="2.5" y="16.5" width="3" height="3" rx="0.6" />
        <rect x="18.5" y="4.5" width="3" height="3" rx="0.6" />
        <path d="M5 18 11 7" fill="none" strokeWidth="1" strokeDasharray="1.5 2" />
      </svg>
    );
  if (format === 'gif')
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <rect x="3.5" y="5.5" width="11" height="13" rx="3" fill="none" strokeWidth="1.6" />
        <path
          d="M17 7.5a6 6 0 0 1 0 9M19.6 5.4a9 9 0 0 1 0 13.2"
          fill="none"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <rect x="3.5" y="5.5" width="17" height="13" rx="3.5" fill="none" strokeWidth="1.6" />
      <path d="M10.2 9.2v5.6l4.6-2.8Z" />
    </svg>
  );
}
