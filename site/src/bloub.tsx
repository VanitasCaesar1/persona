import { useEffect, useId, useState } from 'react';
import { NOTIF_BLUE } from './vendor/bloub/decor';
import { BotEngine, type BotFrame } from './vendor/bloub/engine';
import { RAYON as R, DEMI_VIEWBOX as VB } from './vendor/bloub/repere';
import { SEQUENCE, STATE_BY_ID, type StateId } from './vendor/bloub/states';

/**
 * bloub by Jérémy Perret (MIT, github.com/jeremy-prt/bloub), drawn in React: its engine is vendored
 * untouched in `vendor/bloub`, and this is a port of its Vue renderer. It plays bloub's own sequence
 * of states, each held for its own duration. The body is `ink`; the eyes are holes through it.
 */
export function Bloub({
  ink,
  paper,
  playing = true,
  className,
}: {
  ink: string;
  paper: string;
  playing?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const [engine] = useState(() => new BotEngine(R, SEQUENCE[0]));
  const [frame, setFrame] = useState<BotFrame>(() => engine.sample(0));

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let index = 0;
    let started = -1;
    let enteredAt = 0;
    const tick = (now: number) => {
      if (started < 0) started = now;
      const t = (now - started) / 1000;
      const state = SEQUENCE[index] as StateId;
      if (t - enteredAt >= (STATE_BY_ID.get(state)?.duration ?? 2)) {
        index = (index + 1) % SEQUENCE.length;
        enteredAt = t;
        engine.setState(SEQUENCE[index] as StateId, t);
      }
      setFrame(engine.sample(t));
      raf = requestAnimationFrame(tick);
    };
    // Each play starts again from the resting ball.
    engine.reset(SEQUENCE[0] as StateId, 0);
    setFrame(engine.sample(0));
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, playing]);

  const mask = `${uid}-mask`;
  const dot = (d: BotFrame['dots'][number], key: string) => {
    const fill = d.color ?? (d.depth === undefined ? ink : mix(paper, ink, d.depth));
    return d.d ? (
      <path
        key={key}
        d={d.d}
        fill={fill}
        opacity={d.opacity}
        transform={`translate(${d.x} ${d.y}) rotate(${d.rot ?? 0}) scale(${R})`}
      />
    ) : (
      <circle key={key} cx={d.x} cy={d.y} r={d.r} fill={fill} opacity={d.opacity} />
    );
  };

  return (
    <svg className={className} viewBox={`${-VB} ${-VB} ${VB * 2} ${VB * 2}`} aria-hidden>
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x={-VB} y={-VB} width={VB * 2} height={VB * 2}>
          <path d={frame.bodyPath} fill="#fff" />
          {frame.eyes.map((eye, i) => (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: the two eyes keep their order
              key={i}
              d={eye.d}
              transform={eye.matrix}
              opacity={eye.alpha}
              fill="#000"
            />
          ))}
          {frame.notch ? (
            <circle cx={frame.notch.x} cy={frame.notch.y} r={frame.notch.r} fill="#000" />
          ) : null}
        </mask>
        {frame.arcs.map((arc) => (
          <linearGradient
            key={arc.id}
            id={`${uid}-${arc.id}`}
            gradientUnits="userSpaceOnUse"
            x1={arc.grad.x1}
            y1={arc.grad.y1}
            x2={arc.grad.x2}
            y2={arc.grad.y2}
          >
            {arc.grad.stops.map((c, i) => (
              <stop
                // biome-ignore lint/suspicious/noArrayIndexKey: stops are positional
                key={i}
                offset={i / (arc.grad.stops.length - 1)}
                stopColor={c}
              />
            ))}
          </linearGradient>
        ))}
      </defs>

      <g fill="none" strokeLinecap="round">
        {frame.arcs.map((arc) => (
          <path
            key={`b${arc.id}`}
            d={arc.back}
            stroke={`url(#${uid}-${arc.id})`}
            strokeWidth={arc.width}
            opacity={arc.opacity}
          />
        ))}
      </g>
      {frame.dotsBehind ? <g>{frame.dots.map((d, i) => dot(d, `pb${i}`))}</g> : null}
      <g opacity={frame.bodyAlpha}>
        <path d={frame.bodyPath} fill={paper} />
        <g mask={`url(#${mask})`}>
          <rect x={-VB} y={-VB} width={VB * 2} height={VB * 2} fill={ink} />
        </g>
      </g>
      {frame.dotsBehind ? null : <g>{frame.dots.map((d, i) => dot(d, `pf${i}`))}</g>}
      {frame.notif ? (
        <circle cx={frame.notif.x} cy={frame.notif.y} r={frame.notif.r} fill={NOTIF_BLUE} />
      ) : null}
      <g fill="none" strokeLinecap="round">
        {frame.arcs.map((arc) => (
          <path
            key={`f${arc.id}`}
            d={arc.front}
            stroke={`url(#${uid}-${arc.id})`}
            strokeWidth={arc.width}
            opacity={arc.opacity}
          />
        ))}
      </g>
    </svg>
  );
}

/** Two #rrggbb colours mixed: 0 is `a`, 1 is `b`. */
function mix(a: string, b: string, t: number) {
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
