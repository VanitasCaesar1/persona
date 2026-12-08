import { EXPRESSION_NAMES, type PersonaExpression } from 'persona-avatar/web';

/** Where a beat looks while it holds. */
export type Gaze = 'ahead' | 'left' | 'right' | 'up' | 'down';
export const GAZES: readonly Gaze[] = ['ahead', 'left', 'right', 'up', 'down'];
export const GAZE_AT: Record<Gaze, [number, number]> = {
  ahead: [0, 0],
  left: [-0.75, 0.05],
  right: [0.75, 0.05],
  up: [0.1, -0.7],
  down: [0, 0.6],
};

/** One beat of a script: a face, a line, how long it holds and where it looks. */
export interface Beat {
  id: string;
  expression: PersonaExpression;
  line: string;
  seconds: number;
  gaze: Gaze;
}

export type Backdrop = 'page' | 'clear' | 'night' | 'paper';

/** The three colours a look picks. `null` keeps the default palette's own. */
export interface Picks {
  head: string | null;
  body: string | null;
  aura: string | null;
}

/** How the figure looks. */
export interface Look {
  tint: Picks;
  /** The picks' lightness, OKLCH L. */
  tone: number;
  /** How strongly the eyes glow, as a multiple of each expression's own glow. */
  glow: number;
  idle: boolean;
  /** The haze round the head. */
  halo: boolean;
  motes: boolean;
  backdrop: Backdrop;
  expression: PersonaExpression;
}

export interface Studio {
  look: Look;
  script: Beat[];
}

export const DEFAULT_LOOK: Look = {
  tint: { head: null, body: null, aura: null },
  tone: 0.7,
  glow: 1,
  idle: true,
  halo: true,
  motes: true,
  backdrop: 'page',
  expression: 'neutral',
};

export const SECONDS = { min: 0.5, max: 8, step: 0.1 } as const;

let next = 0;
export function newId(): string {
  next += 1;
  return `b${Date.now().toString(36)}${next}`;
}

const beat = (
  expression: PersonaExpression,
  line: string,
  seconds: number,
  gaze: Gaze = 'ahead',
): Beat => ({ id: newId(), expression, line, seconds, gaze });

/** Scripts to start from, each a short exchange an assistant has. */
export const PRESETS: readonly { name: string; beats: () => Beat[] }[] = [
  {
    name: 'Hello',
    beats: () => [
      beat('asleep', '', 1.6, 'down'),
      beat('alert', 'Oh! Hi.', 1.2),
      beat('happy', 'I’m here. What do you need?', 2.6),
      beat('listening', 'Go on…', 2.2),
    ],
  },
  {
    name: 'Working on it',
    beats: () => [
      beat('listening', 'Mm-hm.', 1.6),
      beat('thinking', 'Let me think.', 1.8, 'up'),
      beat('loading', 'Looking it up…', 3),
      beat('speaking', 'Found three good options.', 2.4),
      beat('happy', 'Want the first one?', 2),
    ],
  },
  {
    name: 'Heads up',
    beats: () => [
      beat('neutral', '', 1.4),
      beat('notify', 'You have a message.', 2.4, 'right'),
      beat('curious', 'From Sam, about Friday.', 2.4),
      beat('speaking', 'Shall I read it?', 2),
    ],
  },
  {
    name: 'Sorry',
    beats: () => [
      beat('thinking', 'Hmm.', 1.4, 'left'),
      beat('sad', 'I couldn’t find that.', 2.4, 'down'),
      beat('curious', 'Could you say it another way?', 2.6),
      beat('listening', '', 1.8),
    ],
  },
];

export const DEFAULT_SCRIPT = (): Beat[] => PRESETS[1]?.beats() ?? [];

const KEY = 'persona-studio';

function isExpression(value: unknown): value is PersonaExpression {
  return typeof value === 'string' && (EXPRESSION_NAMES as readonly string[]).includes(value);
}

function clampSeconds(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 2;
  return Math.round(Math.min(SECONDS.max, Math.max(SECONDS.min, n)) * 10) / 10;
}

function colour(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
}

function readBeat(raw: unknown): Beat | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  // Long keys from storage, short ones from a shared link.
  const expression = r.expression ?? r.e;
  if (!isExpression(expression)) return null;
  const gaze = r.gaze ?? r.g;
  const line = r.line ?? r.l;
  return {
    id: newId(),
    expression,
    line: typeof line === 'string' ? line.slice(0, 120) : '',
    seconds: clampSeconds(r.seconds ?? r.s),
    gaze: GAZES.includes(gaze as Gaze) ? (gaze as Gaze) : 'ahead',
  };
}

function readScript(raw: unknown): Beat[] | null {
  if (!Array.isArray(raw)) return null;
  const beats = raw.map(readBeat).filter((b): b is Beat => b !== null);
  return beats.slice(0, 40);
}

function readLook(raw: unknown): Look {
  if (!raw || typeof raw !== 'object') return DEFAULT_LOOK;
  const r = raw as Record<string, unknown>;
  const backdrops: Backdrop[] = ['page', 'clear', 'night', 'paper'];
  const t = (r.tint ?? {}) as Record<string, unknown>;
  return {
    tint: { head: colour(t.head), body: colour(t.body), aura: colour(t.aura) },
    tone:
      typeof r.tone === 'number' && Number.isFinite(r.tone)
        ? Math.min(0.88, Math.max(0.42, r.tone))
        : 0.7,
    glow:
      typeof r.glow === 'number' && Number.isFinite(r.glow)
        ? Math.min(1.4, Math.max(0.3, r.glow))
        : 1,
    idle: r.idle !== false,
    halo: r.halo !== false,
    motes: r.motes !== false,
    backdrop: backdrops.includes(r.backdrop as Backdrop) ? (r.backdrop as Backdrop) : 'page',
    expression: isExpression(r.expression) ? r.expression : 'neutral',
  };
}

/** What was kept from the last visit, then anything the link asks for on top. */
export function load(): Studio {
  let saved: unknown = null;
  try {
    const text = localStorage.getItem(KEY);
    saved = text ? JSON.parse(text) : null;
  } catch {}
  const s = (saved ?? {}) as Record<string, unknown>;
  const studio: Studio = {
    look: readLook(s.look),
    script: readScript(s.script) ?? DEFAULT_SCRIPT(),
  };
  const link = readLink(location.hash);
  if (link.face) studio.look = { ...studio.look, expression: link.face };
  if (link.script?.length) studio.script = link.script;
  return studio;
}

export function save(studio: Studio): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        look: studio.look,
        script: studio.script.map(({ id: _, ...rest }) => rest),
      }),
    );
  } catch {}
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

/** A link that opens the studio on this script. */
export function scriptLink(script: Beat[]): string {
  const data = script.map((b) => ({ e: b.expression, l: b.line, s: b.seconds, g: b.gaze }));
  const url = new URL(location.href);
  url.hash = `script=${toBase64Url(JSON.stringify(data))}`;
  return url.toString();
}

/** What a `#face=`, `#script=` or `#board` link asks for. */
export function readLink(hash: string): {
  face?: PersonaExpression;
  script?: Beat[];
  board: boolean;
} {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const face = params.get('face');
  const data = params.get('script');
  let script: Beat[] | undefined;
  if (data) {
    try {
      script = readScript(JSON.parse(fromBase64Url(data))) ?? undefined;
    } catch {}
  }
  return {
    face: isExpression(face) ? face : undefined,
    script,
    board: params.has('board'),
  };
}

/** The script's length in seconds. */
export function lengthOf(script: Beat[]): number {
  return script.reduce((sum, b) => sum + b.seconds, 0);
}

/** The beat playing at `t` seconds in, and how far through it. */
export function beatAt(script: Beat[], t: number): { index: number; within: number } {
  let start = 0;
  for (let i = 0; i < script.length; i++) {
    const b = script[i];
    if (!b) continue;
    if (t < start + b.seconds) return { index: i, within: (t - start) / b.seconds };
    start += b.seconds;
  }
  return { index: script.length - 1, within: 1 };
}
