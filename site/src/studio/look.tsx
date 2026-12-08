import { useMotionValue } from 'motion/react';
import {
  EXPRESSION_NAMES,
  Persona,
  type PersonaExpression,
  type PersonaPalette,
} from 'persona-avatar/web';
import { memo } from 'react';
import { defaultPicks, fieldHex, fieldPlace } from './colour';
import { ColourField, PART_NAME, PARTS, type Part, PartGlyph } from './colour-field';
import type { Backdrop, Look, Picks } from './store';

/** Looks to start from: three colours and a tone. */
const PRESETS: readonly { name: string; tint: Picks; tone: number }[] = [
  { name: 'Ember', tint: { head: null, body: null, aura: null }, tone: 0.7 },
  { name: 'Tide', tint: { head: '#3f86ff', body: '#4fc7b4', aura: '#7cb7ff' }, tone: 0.68 },
  { name: 'Moss', tint: { head: '#5fb35a', body: '#c2b356', aura: '#b5df7c' }, tone: 0.7 },
  { name: 'Orchid', tint: { head: '#d35ad6', body: '#7d6cff', aura: '#ff8fd6' }, tone: 0.66 },
  { name: 'Dune', tint: { head: '#e0894a', body: '#c9a27c', aura: '#ffd7a0' }, tone: 0.74 },
  { name: 'Mono', tint: { head: '#9b98a6', body: '#c9c7d0', aura: '#e8e6ef' }, tone: 0.76 },
];

const BACKDROPS: readonly { id: Backdrop; name: string }[] = [
  { id: 'page', name: 'Page' },
  { id: 'clear', name: 'Clear' },
  { id: 'night', name: 'Night' },
  { id: 'paper', name: 'Paper' },
];

interface LookProps {
  look: Look;
  base: PersonaPalette;
  palette: PersonaPalette;
  active: Part;
  onActive: (part: Part) => void;
  onChange: (look: Look) => void;
}

export function LookPanel({ look, base, palette, active, onActive, onChange }: LookProps) {
  const defaults = defaultPicks(base);
  const shown: Record<Part, string> = {
    head: look.tint.head ?? defaults.head,
    body: look.tint.body ?? defaults.body,
    aura: look.tint.aura ?? defaults.aura,
  };
  const picked: Record<Part, boolean> = {
    head: look.tint.head !== null,
    body: look.tint.body !== null,
    aura: look.tint.aura !== null,
  };
  const set = (patch: Partial<Look>) => onChange({ ...look, ...patch });
  const pick = (part: Part, hex: string | null) => set({ tint: { ...look.tint, [part]: hex } });
  const retone = (tone: number) => {
    const tint = { ...look.tint };
    for (const part of PARTS) {
      const hex = tint[part];
      if (!hex) continue;
      const { angle, reach } = fieldPlace(hex);
      tint[part] = fieldHex(angle, reach, tone);
    }
    set({ tone, tint });
  };

  return (
    <div className="look">
      <section className="group" aria-labelledby="colour-title">
        <header className="group-head">
          <h2 id="colour-title">Colour</h2>
          {picked.head || picked.body || picked.aura ? (
            <button
              type="button"
              className="link"
              onClick={() => set({ tint: { head: null, body: null, aura: null }, tone: 0.7 })}
            >
              Reset
            </button>
          ) : null}
        </header>
        <div className="field-wrap">
          <ColourField
            shown={shown}
            picked={picked}
            active={active}
            tone={look.tone}
            onActive={onActive}
            onPick={pick}
          />
        </div>
        <fieldset className="parts" aria-label="Colour for">
          {PARTS.map((part) => (
            <button
              key={part}
              type="button"
              aria-pressed={active === part}
              className="part"
              onClick={() => onActive(part)}
            >
              <span className="part-dot" style={{ background: shown[part] }}>
                <PartGlyph part={part} />
              </span>
              {PART_NAME[part]}
            </button>
          ))}
        </fieldset>
        <fieldset className="presets" aria-label="Starting colours">
          {PRESETS.map((preset) => {
            const swatch = {
              head: preset.tint.head ?? defaultPicks(base).head,
              body: preset.tint.body ?? defaultPicks(base).body,
              aura: preset.tint.aura ?? defaultPicks(base).aura,
            };
            const on =
              preset.tint.head === look.tint.head &&
              preset.tint.body === look.tint.body &&
              preset.tint.aura === look.tint.aura;
            return (
              <button
                key={preset.name}
                type="button"
                className="preset"
                aria-pressed={on}
                aria-label={preset.name}
                data-label={preset.name}
                onClick={() => set({ tint: preset.tint, tone: preset.tone })}
                style={{
                  background: `radial-gradient(circle at 50% 50%, ${swatch.head} 0 30%, transparent 32%), linear-gradient(180deg, ${swatch.aura}, ${swatch.body})`,
                }}
              />
            );
          })}
        </fieldset>
        <Slider
          label="Tone"
          value={look.tone}
          min={0.46}
          max={0.86}
          step={0.01}
          track={`linear-gradient(90deg, ${fieldHex(fieldPlace(shown[active]).angle, fieldPlace(shown[active]).reach, 0.46)}, ${fieldHex(fieldPlace(shown[active]).angle, fieldPlace(shown[active]).reach, 0.86)})`}
          format={(v) => `${Math.round(((v - 0.46) / 0.4) * 100)}%`}
          onChange={retone}
        />
        <Slider
          label="Glow"
          value={look.glow}
          min={0.3}
          max={1.4}
          step={0.05}
          track={`linear-gradient(90deg, color-mix(in srgb, ${palette.eye} 10%, ${palette.headEye}), ${palette.eye})`}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(glow) => set({ glow })}
        />
      </section>

      <section className="group" aria-labelledby="face-title">
        <header className="group-head">
          <h2 id="face-title">Face</h2>
          <a className="link" href="#board">
            See all
          </a>
        </header>
        <Faces
          palette={palette}
          current={look.expression}
          onPick={(expression) => set({ expression })}
        />
      </section>

      <section className="group" aria-labelledby="show-title">
        <header className="group-head">
          <h2 id="show-title">Show</h2>
        </header>
        <Switch label="Breathing" on={look.idle} onChange={(idle) => set({ idle })} />
        <Switch label="Aura" on={look.halo} onChange={(halo) => set({ halo })} />
        <Switch label="Motes" on={look.motes} onChange={(motes) => set({ motes })} />
        <fieldset className="backdrops" aria-label="Backdrop">
          {BACKDROPS.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={look.backdrop === b.id}
              className="backdrop"
              data-backdrop={b.id}
              onClick={() => set({ backdrop: b.id })}
            >
              <span className="backdrop-swatch" aria-hidden />
              {b.name}
            </button>
          ))}
        </fieldset>
      </section>
    </div>
  );
}

/** Every expression as a live headshot, each one exact frame of it (`at`), in today's colours. */
const Faces = memo(function Faces({
  palette,
  current,
  onPick,
}: {
  palette: PersonaPalette;
  current: PersonaExpression;
  onPick: (name: PersonaExpression) => void;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  return (
    <fieldset className="faces-grid" aria-label="Expression">
      {EXPRESSION_NAMES.map((name, i) => (
        <button
          key={name}
          type="button"
          aria-pressed={current === name}
          className="face"
          onClick={() => onPick(name)}
          data-moves={i >= 10 || undefined}
        >
          <span className="face-shot">
            <Persona x={x} y={y} expression={name} size={132} palette={palette} at={0.35} />
          </span>
          <span className="face-name">{name}</span>
        </button>
      ))}
    </fieldset>
  );
});

function Slider({
  label,
  value,
  min,
  max,
  step,
  track,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  track: string;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <label className="slider">
      <span className="slider-label">
        {label}
        <output>{format(value)}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--track': track, '--fill': `${fill}%` } as React.CSSProperties}
      />
    </label>
  );
}

function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="switch">
      {label}
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch-track" aria-hidden>
        <span className="switch-knob" />
      </span>
    </label>
  );
}
