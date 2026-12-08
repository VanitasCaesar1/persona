import { useMotionValue } from 'motion/react';
import {
  darkPalette,
  lightPalette,
  Persona,
  type PersonaExpression,
  type PersonaPalette,
} from 'persona-avatar/web';
import { useState } from 'react';
import { CopyCommand, Install } from './code';
import { Faces } from './faces';
import { Hero } from './hero';
import { Notch } from './notch';
import { Springs } from './springs';
import { useScheme } from './theme';

const REPO = 'https://github.com/VanitasCaesar1/persona';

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
  const still = useMotionValue(0);
  const pick = (name: PersonaExpression) => {
    setAuto(false);
    setExpression(name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div className="veil" aria-hidden />
      <Notch repo={REPO} scheme={scheme} onToggleScheme={toggleScheme} />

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
            Every AI ships the same glowing <span className="orb" aria-hidden /> orb.
            <br />
            <em>
              Give yours a{' '}
              <svg className="inline-face" viewBox="0 0 64 64" aria-hidden>
                <use href="#mark-head" />
              </svg>{' '}
              face.
            </em>
          </h2>
          <div className="pitch-side">
            <p>
              A head that turns in real 3D, eyes that feel, a body that breathes. It is drawn in
              code, so it ships inside your app: no Rive file, no native module, no video.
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

        <Faces palette={palette} current={expression} onPick={pick} />

        <Springs palette={palette} />

        <section id="install" className="install" aria-labelledby="install-title">
          <div className="section-head">
            <h2 id="install-title">
              In your app <em>in three steps.</em>
            </h2>
          </div>
          <Install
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
                note: (
                  <>
                    <code>Persona</code> only reads <code>x</code> and <code>y</code>, so a scroll,
                    the gyroscope or your assistant's own state can drive it instead of the
                    joystick. Wrap the app in <code>GestureHandlerRootView</code>. Runs in Expo Go.
                  </>
                ),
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
                note: (
                  <>
                    <code>Persona</code> only reads <code>x</code> and <code>y</code>: point them at
                    the cursor, a scroll position or your assistant's state. The joystick takes
                    arrow keys too.
                  </>
                ),
              },
            ]}
          />
        </section>

        <section id="api" className="api" aria-labelledby="api-title">
          <div className="section-head">
            <h2 id="api-title">
              <code className="title-code">&lt;Persona /&gt;</code>
            </h2>
          </div>
          <div className="props">
            {(
              [
                ['x, y', 'shared value', 'Where it looks, -1 to 1. Right and down are positive.'],
                ['expression', 'name | FacePose', 'One of the ten, or a pose of your own.'],
                ['blinkLeft, blinkRight', 'shared value', '0 open, 1 shut. Animate it to wink.'],
                ['size', 'number', 'Width in points. The height follows.'],
                ['idle', 'boolean', 'Float, breathe and blink when left alone. On by default.'],
                ['palette', 'Partial<PersonaPalette>', 'Any colour, from the aura to the eyes.'],
              ] as const
            ).map(([name, type, what]) => (
              <div className="prop" key={name}>
                <code>{name}</code>
                <span className="type">{type}</span>
                <p>{what}</p>
              </div>
            ))}
          </div>
          <p className="also">
            Also exported: <code>PersonaJoystick</code> (the pad, with a haptic tick at the edge),{' '}
            <code>PersonaStage</code> (both in one card), <code>EXPRESSIONS</code> and{' '}
            <code>mixFace</code> (the poses and the blend between two), and{' '}
            <code>lightPalette</code>, <code>darkPalette</code>.
          </p>
        </section>
      </main>

      <footer>
        <div className="footer-figure" aria-hidden>
          <Persona x={still} y={still} expression="sleepy" size={150} palette={palette} />
        </div>
        <div className="footer-text">
          <p>
            Original design by <a href="https://x.com/alanomrv">alanomrv</a>, made in Rive (
            <a href="https://x.com/alanomrv/status/2130294575193641092">the clip</a>). Persona
            rebuilds it in code.
          </p>
          <p className="footer-meta">
            MIT · <a href={REPO}>github.com/VanitasCaesar1/persona</a>
          </p>
        </div>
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
