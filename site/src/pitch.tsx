import {
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { Persona, type PersonaPalette } from 'persona-avatar/web';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Bloub } from './bloub';
import { CopyCommand } from './code';

/**
 * The pitch, told by scrolling in three beats: the glowing orb assistants ship, melting into the
 * blob the rest ship (bloub, by Jérémy Perret, MIT), dissolving into a face, the next step after
 * both. With reduced motion it is one still screen with both.
 */
export function Pitch({ palette, repo }: { palette: PersonaPalette; repo: string }) {
  const reduced = useReducedMotion();
  const scene = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: scene, offset: ['start start', 'end end'] });
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [size, setSize] = useState(420);
  const tone = useTone();

  useEffect(() => {
    const fit = () =>
      setSize(
        Math.min(460, Math.round(window.innerWidth * 0.8), Math.round(window.innerHeight * 0.5)),
      );
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // The face looks at the pointer while the scene is on screen.
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const move = (event: PointerEvent) => {
      const box = scene.current?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
      x.set(clamp((event.clientX / window.innerWidth) * 2 - 1));
      y.set(clamp((event.clientY / window.innerHeight) * 2 - 1) * 0.8);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [x, y]);

  // One: the orb. Two: it melts into a blob. Three: the blob dissolves into a face.
  const orbOpacity = useTransform(p, [0.16, 0.3], [1, 0]);
  const meltOpacity = useTransform(p, [0.16, 0.3], [0, 1]);
  const orbSoften = useTransform(p, [0.16, 0.3], ['blur(0px)', 'blur(14px)']);
  // bloub plays from its resting ball each time its beat comes on screen, and stops when it goes.
  const [bloubOn, setBloubOn] = useState(false);
  useMotionValueEvent(meltOpacity, 'change', (v) => setBloubOn(v > 0.02 && p.get() < 0.56));
  useMotionValueEvent(p, 'change', (v) => setBloubOn(meltOpacity.get() > 0.02 && v < 0.56));
  const blobScale = useTransform(p, [0, 0.36, 0.56], [1, 1.08, 0.2]);
  const blobOpacity = useTransform(p, [0.42, 0.56], [1, 0]);
  const blobBlur = useTransform(p, [0.4, 0.56], ['blur(0px)', 'blur(24px)']);
  const faceOpacity = useTransform(p, [0.46, 0.62], [0, 1]);
  const faceScale = useTransform(p, [0.46, 0.66], [0.7, 1]);
  const faceBlur = useTransform(p, [0.46, 0.62], ['blur(24px)', 'blur(0px)']);
  const lineOne = useTransform(p, [0.14, 0.22], [1, 0]);
  const lineOneY = useTransform(p, [0.14, 0.22], ['0%', '-30%']);
  const lineTwo = useTransform(p, [0.18, 0.28, 0.4, 0.48], [0, 1, 1, 0]);
  const lineTwoY = useTransform(p, [0.18, 0.28, 0.4, 0.48], ['30%', '0%', '0%', '-30%']);
  const lineThree = useTransform(p, [0.5, 0.6], [0, 1]);
  const lineThreeY = useTransform(p, [0.5, 0.6], ['30%', '0%']);
  const rest = useTransform(p, [0.72, 0.84], [0, 1]);
  const restY = useTransform(p, [0.72, 0.84], [24, 0]);

  if (reduced) {
    return (
      <section className="pitch-still" aria-labelledby="pitch">
        <Persona x={x} y={y} expression="happy" size={size * 0.8} palette={palette} />
        <h2 id="pitch">
          Every AI ships a glowing orb or a blob. <em>Give yours a face.</em>
        </h2>
        <Rest repo={repo} />
      </section>
    );
  }

  return (
    <section ref={scene} className="pitch-scene" aria-labelledby="pitch">
      <div className="pitch-stage">
        <h2 id="pitch" className="pitch-lines">
          <Line opacity={lineOne} y={lineOneY}>
            Every AI ships a <span className="glow-word">glowing orb.</span>
          </Line>
          <Line opacity={lineTwo} y={lineTwoY}>
            Or a <span className="glow-word">blob.</span>
          </Line>
          <Line opacity={lineThree} y={lineThreeY}>
            <em>Give yours a face.</em>
          </Line>
        </h2>

        <div className="pitch-centre">
          <motion.div
            className="big-blob"
            style={{ scale: blobScale, opacity: blobOpacity, filter: blobBlur }}
            aria-hidden
          >
            <motion.span className="blob-glow" style={{ opacity: orbOpacity }} />
            <motion.span className="blob-bloub" style={{ opacity: meltOpacity }}>
              <Bloub ink={tone.ink} paper={tone.paper} playing={bloubOn} />
            </motion.span>
            <motion.span className="blob-orb" style={{ opacity: orbOpacity, filter: orbSoften }} />
          </motion.div>
          <motion.div
            className="pitch-face"
            style={{ opacity: faceOpacity, scale: faceScale, filter: faceBlur }}
            aria-hidden
          >
            <Persona x={x} y={y} expression="happy" size={size} palette={palette} />
          </motion.div>
        </div>

        <motion.div className="pitch-rest" style={{ opacity: rest, y: restY }}>
          <Rest repo={repo} />
        </motion.div>
      </div>
    </section>
  );
}

function Line({
  opacity,
  y,
  children,
}: {
  opacity: MotionValue<number>;
  y: MotionValue<string>;
  children: ReactNode;
}) {
  return (
    <motion.span className="pitch-line" style={{ opacity, y }}>
      {children}
    </motion.span>
  );
}

function Rest({ repo }: { repo: string }) {
  return (
    <>
      <p>
        A head that turns in real 3D, eyes that glance and blink, a body that breathes. Drawn in
        code, so it ships inside your app: no Rive file, no native module, no video.
      </p>
      <CopyCommand command="npx expo install persona-avatar" />
      <div className="links">
        <a className="button" href="#install">
          Get started
        </a>
        <a className="button quiet" href={repo}>
          Source on GitHub
        </a>
      </div>
    </>
  );
}

/**
 * The page's ink and paper as #rrggbb, for bloub, which mixes them itself. Read from the theme
 * tokens, and read again when the theme changes.
 */
function useTone() {
  const [tone, setTone] = useState(readTone);
  useEffect(() => {
    const update = () => setTone(readTone());
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', update);
    const watch = new MutationObserver(update);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      dark.removeEventListener('change', update);
      watch.disconnect();
    };
  }, []);
  return tone;
}

function readTone() {
  const css = getComputedStyle(document.documentElement);
  const hex = (name: string, fallback: string) => {
    const v = css.getPropertyValue(name).trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  };
  return { ink: hex('--ink', '#111014'), paper: hex('--page', '#ffffff') };
}
