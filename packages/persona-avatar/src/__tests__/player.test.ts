import { describe, expect, it } from 'bun:test';
import { EXPRESSION_NAMES, EXPRESSIONS } from '../core/expressions';
import { createPlayer, sceneAt, stepPlayer } from '../core/player';
import { computeScene, restInput } from '../core/scene';
import { toSvg } from '../core/svg';
import { darkPalette, lightPalette } from '../core/theme';
import { oklch, tintPalette } from '../core/tint';

const EMPTY = 'M0 0Z';
const withFace = (name: keyof typeof EXPRESSIONS, phase: number) =>
  computeScene({ ...restInput(), face: EXPRESSIONS[name], phase });

describe('the player', () => {
  it('draws the same frame for the same time, however the time is chunked', () => {
    const input = { x: 0.6, y: -0.3, expression: 'happy' as const };
    const a = createPlayer({ seed: 7 });
    const b = createPlayer({ seed: 7 });
    let last = stepPlayer(a, input, 0);
    for (let i = 0; i < 90; i++) last = stepPlayer(a, input, 1 / 30);
    const once = stepPlayer(b, input, 3);
    expect(last.ex).toBeCloseTo(once.ex, 9);
    expect(last.hx).toBeCloseTo(once.hx, 9);
    expect(last.bx).toBeCloseTo(once.bx, 9);
    expect(last.breath).toBeCloseTo(once.breath, 9);
    expect(computeScene(last).head).toBe(computeScene(once).head);
  });

  it('leads with the eyes, then the head, then the body', () => {
    const p = createPlayer({ idle: false });
    const s = stepPlayer(p, { x: 1, y: 0 }, 0.12);
    expect(s.ex).toBeGreaterThan(s.hx);
    expect(s.hx).toBeGreaterThan(s.bx);
    const later = stepPlayer(p, { x: 1, y: 0 }, 4);
    expect(later.bx).toBeCloseTo(1, 2);
  });

  it('blends to a new expression on a spring that overshoots a little', () => {
    const p = createPlayer({ idle: false });
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      const s = stepPlayer(p, { x: 0, y: 0, expression: 'surprised' }, 1 / 60);
      peak = Math.max(peak, s.face.left.open);
    }
    expect(peak).toBeGreaterThan(EXPRESSIONS.surprised.left.open);
    expect(p.blend.x).toBeCloseTo(1, 2);
  });

  it('breathes and blinks when idle, and holds still when not', () => {
    const awake = sceneAt(3.45, { x: 0, y: 0 });
    expect(awake.blinkL).toBeGreaterThan(0.2);
    const off = sceneAt(3.45, { x: 0, y: 0 }, { idle: false });
    expect(off.blinkL).toBe(0);
    expect(off.breath).toBe(-1);
    expect(off.drift).toBe(0);
  });

  it('starts settled on its input, so `at` 0 is the pose itself', () => {
    const s = sceneAt(0, { x: 0.4, y: 0.2, expression: 'sad' });
    expect(s.ex).toBe(0.4);
    expect(s.by).toBe(0.2);
    expect(s.face).toEqual(EXPRESSIONS.sad);
  });
});

describe('states with motion', () => {
  it('has fourteen expressions, the first ten in their old order', () => {
    expect(EXPRESSION_NAMES.length).toBe(14);
    expect(EXPRESSION_NAMES.slice(0, 10)).toEqual([
      'neutral',
      'happy',
      'surprised',
      'sad',
      'annoyed',
      'sleepy',
      'curious',
      'thinking',
      'listening',
      'speaking',
    ]);
  });

  it('draws nothing extra for the moods', () => {
    for (const name of EXPRESSION_NAMES.slice(0, 10)) {
      const s = withFace(name, 0.3);
      expect(s.extras).toBe(EMPTY);
      expect(s.orbitBack).toBe(EMPTY);
    }
  });

  it('circles three dots round the head while loading, some behind it', () => {
    let front = 0;
    let back = 0;
    for (let k = 0; k < 12; k++) {
      const s = withFace('loading', k / 12);
      front += (s.extras.match(/M/g) ?? []).length;
      back += s.orbitBack === EMPTY ? 0 : (s.orbitBack.match(/M/g) ?? []).length;
      expect(s.extras.match(/M/g)?.length ?? 0).toBeLessThanOrEqual(3);
    }
    expect(front + back).toBe(36);
    expect(back).toBeGreaterThan(6);
    expect(front).toBeGreaterThan(6);
  });

  it('moves the loading eyes with the leading dot', () => {
    const a = withFace('loading', 0).eyes;
    const b = withFace('loading', 0.5).eyes;
    expect(a).not.toBe(b);
  });

  it('pings with a ripple that spreads and thins', () => {
    const early = withFace('notify', 0.1).extras;
    const late = withFace('notify', 0.9).extras;
    expect(early).not.toBe(EMPTY);
    // A dot and a ring (two circles) early; the ring has thinned away by the end of the cycle.
    expect((early.match(/M/g) ?? []).length).toBe(3);
    expect((late.match(/M/g) ?? []).length).toBeLessThanOrEqual(3);
  });

  it('shuts the eyes when asleep', () => {
    const awake = withFace('neutral', 0).eyes;
    const asleep = computeScene({ ...restInput(), face: EXPRESSIONS.asleep }).eyes;
    const shut = computeScene({ ...restInput(), blinkL: 1, blinkR: 1, face: EXPRESSIONS.asleep });
    expect(asleep).not.toBe(awake);
    expect(asleep).toBe(shut.eyes);
  });

  it('trembles when alert', () => {
    expect(withFace('alert', 0).head).not.toBe(withFace('alert', 0.05).head);
  });

  it('keeps every path finite for every expression and phase', () => {
    for (const name of EXPRESSION_NAMES) {
      for (const phase of [0, 0.25, 0.5, 0.99]) {
        const s = withFace(name, phase);
        for (const d of Object.values(s)) {
          if (typeof d === 'string') expect(d).not.toMatch(/NaN|Infinity/);
        }
      }
    }
  });
});

describe('toSvg', () => {
  it('writes a whole document with every layer, the fade and the blurs', () => {
    const svg = toSvg(restInput(), lightPalette, { size: 440, background: '#fff', id: 'p' });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="440"')).toBe(true);
    expect(svg).toContain('id="p-mask"');
    expect(svg).toContain('feGaussianBlur');
    expect(svg).toContain('fill="#fff"');
    expect((svg.match(/<path /g) ?? []).length).toBeGreaterThan(15);
    expect(svg).not.toMatch(/NaN|undefined/);
  });

  it('is transparent unless given a background', () => {
    expect(toSvg(restInput(), darkPalette)).not.toContain('<rect width=');
  });
});

describe('tintPalette', () => {
  it('moves the head to the colour given and keeps its light', () => {
    const p = tintPalette(lightPalette, { head: '#3d7bff' });
    expect(p.headEye).toBe('#3d7bff');
    const crown = oklch(p.headTop);
    const eye = oklch(p.headEye);
    const chin = oklch(p.headChin);
    expect(crown && eye && crown[0] > eye[0]).toBe(true);
    expect(chin && eye && chin[0] > eye[0]).toBe(true);
    // Untouched groups stay as they were.
    expect(p.lavender).toBe(lightPalette.lavender);
    expect(p.aura).toBe(lightPalette.aura);
  });

  it('recolours the body and the aura on their own', () => {
    const p = tintPalette(darkPalette, { body: '#2fbf8f', aura: '#ffcc33' });
    expect(p.lavender).toBe('#2fbf8f');
    expect(p.aura).toBe('#ffcc33');
    expect(p.headEye).toBe(darkPalette.headEye);
    for (const value of Object.values(p)) expect(value).not.toMatch(/NaN/);
  });

  it('gives back hex colours inside sRGB', () => {
    const p = tintPalette(lightPalette, { head: '#00ff66', body: '#ff00aa', aura: '#0033ff' });
    for (const key of ['headTop', 'headChin', 'mist', 'mote'] as const) {
      expect(p[key]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
