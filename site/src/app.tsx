import {
  darkPalette,
  EXPRESSION_NAMES,
  lightPalette,
  type PersonaExpression,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useState } from 'react';
import { Code, CopyCommand } from './code';
import { Eyes } from './eyes';
import { Hero } from './hero';
import { useScheme } from './theme';

const REPO = 'https://github.com/VanitasCaesar1/persona';

const HINTS: Record<PersonaExpression, string> = {
  neutral: 'At rest',
  happy: 'Eyes arch into smiles',
  surprised: 'Eyes open wide',
  sad: 'Lids fall at the outer corners',
  annoyed: 'Lids slant to the nose',
  sleepy: 'Heavy lids, slow pulse',
  curious: 'One eye wide, head tilted',
  thinking: 'Looks up and away',
  listening: 'A soft, steady pulse',
  speaking: 'Glows as it talks',
};

export function App() {
  const [scheme, toggleScheme] = useScheme();
  const palette = scheme === 'dark' ? darkPalette : lightPalette;
  // The joystick, frosted to sit in the glass dock.
  const pad: Partial<PersonaPalette> =
    scheme === 'dark'
      ? { pad: 'rgba(255,255,255,0.06)', padEdge: 'rgba(255,255,255,0.1)' }
      : {
          pad: 'rgba(255,255,255,0.7)',
          padEdge: 'rgba(23,21,31,0.1)',
          guide: 'rgba(23,21,31,0.08)',
          dot: '#ff6f7d',
          dotGlow: 'rgba(255,111,125,0.6)',
        };
  const [expression, setExpression] = useState<PersonaExpression>('listening');
  const [auto, setAuto] = useState(true);

  return (
    <>
      <div className="veil" aria-hidden />
      <header className="bar">
        <a className="mark" href="#top">
          <svg viewBox="0 0 64 64" width="22" height="22" aria-hidden>
            <use href="#mark-head" />
          </svg>
          Persona
        </a>
        <nav>
          <a href="#install">Install</a>
          <a href="#api">API</a>
          <a href={REPO}>GitHub</a>
          <button
            type="button"
            className="icon"
            onClick={toggleScheme}
            aria-label={`Switch to ${scheme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {scheme === 'dark' ? (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
                </g>
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <path
                  d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6Z"
                  fill="currentColor"
                />
              </svg>
            )}
          </button>
        </nav>
      </header>

      <main id="top">
        <Hero
          palette={palette}
          pad={pad}
          expression={expression}
          onExpression={setExpression}
          auto={auto}
          onTakeOver={() => setAuto(false)}
        />

        <section className="pitch" aria-labelledby="pitch">
          <h2 id="pitch">
            Every AI ships the same glowing orb. <em>Give yours a face.</em>
          </h2>
          <div className="pitch-side">
            <p>
              A head that turns in real 3D, eyes that feel, a body that breathes. One joystick
              steers it, ten expressions colour it, and it is drawn in code: no Rive file, no native
              module.
            </p>
            <CopyCommand command="npx expo install persona-avatar" />
            <div className="links">
              <a className="button" href="#install">
                Get started
              </a>
              <a className="button quiet" href={REPO}>
                Source on GitHub
              </a>
            </div>
          </div>
        </section>

        <section className="moods" aria-labelledby="moods">
          <h2 id="moods">Ten expressions</h2>
          <p className="sub">
            Each one blends into the next on a spring. Pick one and the face at the top takes it on.
          </p>
          <div className="grid">
            {EXPRESSION_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                className="mood"
                aria-pressed={expression === name}
                onClick={() => {
                  setAuto(false);
                  setExpression(name);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <Eyes name={name} size={44} />
                <span className="name">{name}</span>
                <span className="hint">{HINTS[name]}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="feel">
          <article>
            <h3>Eyes, head, body</h3>
            <p>
              Push the stick and the eyes arrive first, the head swings round a beat later with a
              little overshoot, and the body leans last. Three springs, one input.
            </p>
          </article>
          <article>
            <h3>A real 3D head</h3>
            <p>
              The head is an egg turned and projected with perspective every frame. The eyes sit on
              its surface, so they squash and slip round the edge as it turns.
            </p>
          </article>
          <article>
            <h3>Alive when idle</h3>
            <p>
              Left alone it floats, breathes and blinks, wrapped in a soft aura with motes of light
              drifting past. Reduce motion stills all of it.
            </p>
          </article>
        </section>

        <section id="install" className="install" aria-labelledby="install-title">
          <h2 id="install-title">Install</h2>
          <Code
            tabs={[
              {
                label: 'React Native',
                command:
                  'npx expo install persona-avatar react-native-reanimated react-native-gesture-handler @shopify/react-native-skia expo-haptics',
                code: `import { useSharedValue } from 'react-native-reanimated';
import { Persona, PersonaJoystick } from 'persona-avatar';

export function Assistant() {
  const x = useSharedValue(0); // -1 left … 1 right
  const y = useSharedValue(0); // -1 up … 1 down
  return (
    <>
      <Persona x={x} y={y} expression="listening" size={300} />
      <PersonaJoystick x={x} y={y} />
    </>
  );
}`,
              },
              {
                label: 'Web',
                command: 'npm install persona-avatar motion',
                code: `import { useMotionValue } from 'motion/react';
import { Persona, PersonaJoystick } from 'persona-avatar/web';

export function Assistant() {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  return (
    <>
      <Persona x={x} y={y} expression="speaking" size={300} />
      <PersonaJoystick x={x} y={y} />
    </>
  );
}`,
              },
            ]}
          />
          <p className="note">
            React Native needs a <code>GestureHandlerRootView</code> round the app.{' '}
            <code>Persona</code> only reads <code>x</code> and <code>y</code>, so anything can steer
            it: a scroll, a gyroscope, the cursor, your assistant's own state.
          </p>
        </section>

        <section id="api" className="api" aria-labelledby="api-title">
          <h2 id="api-title">API</h2>
          <div className="table">
            {[
              [
                'Persona',
                'The character. x, y, expression, blinkLeft, blinkRight, size, idle, palette.',
              ],
              [
                'PersonaJoystick',
                'The pad and knob. Writes x and y. A haptic tick at the edge; arrow keys on the web.',
              ],
              ['PersonaStage', 'Both, in one card.'],
              [
                'EXPRESSIONS, mixFace',
                'The ten built-in poses, and the blend between two. Start your own from EXPRESSIONS.neutral.',
              ],
              [
                'lightPalette, darkPalette',
                'Every colour, from the aura to the joystick. Pass a partial one as palette.',
              ],
            ].map(([name, what]) => (
              <div className="tr" key={name}>
                <code>{name}</code>
                <p>{what}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <p>
          MIT · Original design by <a href="https://x.com/alanomrv">alanomrv</a>, made in Rive (
          <a href="https://x.com/alanomrv/status/2130294575193641092">the clip</a>). Persona
          rebuilds it in code.
        </p>
        <a href={REPO}>github.com/VanitasCaesar1/persona</a>
      </footer>

      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <defs>
          <linearGradient id="mark-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d6b6cf" />
            <stop offset=".5" stopColor="#f56c70" />
            <stop offset=".78" stopColor="#ff8a3e" />
            <stop offset="1" stopColor="#ffd422" />
          </linearGradient>
          <g id="mark-head">
            <path
              d="M32 4c11 0 18 8 18 19 0 14-9 37-18 37S14 37 14 23C14 12 21 4 32 4Z"
              fill="url(#mark-grad)"
            />
            <ellipse cx="25" cy="30" rx="3.4" ry="4.4" fill="#fff" />
            <ellipse cx="39" cy="30" rx="3.4" ry="4.4" fill="#fff" />
          </g>
        </defs>
      </svg>
    </>
  );
}
