import {
  type MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { Persona, type PersonaPalette } from 'persona-avatar/web';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CopyCommand } from './code';

/**
 * The pitch, told by scrolling: the blob every assistant ships fills the screen, then dissolves
 * into a face, the next step after it. With reduced motion it is one still screen with both.
 */
export function Pitch({ palette, repo }: { palette: PersonaPalette; repo: string }) {
  const reduced = useReducedMotion();
  const scene = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: scene, offset: ['start start', 'end end'] });
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [size, setSize] = useState(420);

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

  const blobScale = useTransform(p, [0, 0.3, 0.5], [1, 1.08, 0.2]);
  const blobOpacity = useTransform(p, [0.32, 0.5], [1, 0]);
  const blobBlur = useTransform(p, [0.3, 0.5], ['blur(0px)', 'blur(24px)']);
  const faceOpacity = useTransform(p, [0.38, 0.56], [0, 1]);
  const faceScale = useTransform(p, [0.38, 0.6], [0.7, 1]);
  const faceBlur = useTransform(p, [0.38, 0.56], ['blur(24px)', 'blur(0px)']);
  const lineOne = useTransform(p, [0.05, 0.3, 0.42], [1, 1, 0]);
  const lineOneY = useTransform(p, [0.3, 0.42], ['0%', '-30%']);
  const lineTwo = useTransform(p, [0.44, 0.56], [0, 1]);
  const lineTwoY = useTransform(p, [0.44, 0.56], ['30%', '0%']);
  const rest = useTransform(p, [0.7, 0.82], [0, 1]);
  const restY = useTransform(p, [0.7, 0.82], [24, 0]);

  if (reduced) {
    return (
      <section className="pitch-still" aria-labelledby="pitch">
        <Persona x={x} y={y} expression="happy" size={size * 0.8} palette={palette} />
        <h2 id="pitch">
          Every AI ships the same glowing blob. <em>Give yours a face.</em>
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
            Every AI ships the same <span className="glow-word">glowing blob.</span>
          </Line>
          <Line opacity={lineTwo} y={lineTwoY}>
            <em>Give yours a face.</em>
          </Line>
        </h2>

        <div className="pitch-centre">
          <motion.div
            className="big-blob"
            style={{ scale: blobScale, opacity: blobOpacity, filter: blobBlur }}
            aria-hidden
          >
            <span className="blob-glow" />
            <span className="blob-body">
              <i />
              <i />
              <i />
            </span>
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
