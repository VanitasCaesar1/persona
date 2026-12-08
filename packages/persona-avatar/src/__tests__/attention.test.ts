import { describe, expect, it } from 'bun:test';
import { ATTENTION, createAttention, stepAttention } from '../core/attention';
import { EXPRESSIONS } from '../core/expressions';
import { computeScene, restInput } from '../core/scene';

const FRAME = 1 / 60;

/** Runs the stepper for `seconds` with the stick held at (x, y); returns every frame's state. */
function run(a = createAttention(7), seconds: number, x = 0, y = 0, alive = true) {
  const frames: { t: number; gx: number; gy: number; follow: number; blink: number }[] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    stepAttention(a, x, y, FRAME, alive);
    frames.push({ t: a.t, gx: a.gx, gy: a.gy, follow: a.follow, blink: a.blink });
  }
  return { a, frames };
}

describe('attention', () => {
  it('holds still until the stick has settled, then glances', () => {
    const { frames } = run(undefined, 12);
    const first = frames.find((f) => f.gx !== 0 || f.gy !== 0);
    expect(first).toBeDefined();
    expect(first?.t ?? 0).toBeGreaterThanOrEqual(ATTENTION.settle);
    // Glances come and go: the eyes return to the point they were given between them.
    const back = frames.filter((f) => f.t > (first?.t ?? 0) && f.gx === 0 && f.gy === 0);
    expect(back.length).toBeGreaterThan(0);
  });

  it('keeps glances within reach', () => {
    const { frames } = run(createAttention(3), 120);
    for (const f of frames) {
      expect(Math.abs(f.gx)).toBeLessThanOrEqual(ATTENTION.away.x + 1e-9);
      expect(Math.abs(f.gy)).toBeLessThanOrEqual(ATTENTION.away.y + 1e-9);
      expect(f.follow === 0 || f.follow === ATTENTION.awayFollow).toBe(true);
    }
    // Over two minutes there are both kinds.
    expect(frames.some((f) => f.follow > 0)).toBe(true);
    expect(frames.some((f) => f.follow === 0 && f.gx !== 0)).toBe(true);
  });

  it('never glances when not alive', () => {
    const { frames } = run(undefined, 20, 0, 0, false);
    expect(frames.every((f) => f.gx === 0 && f.gy === 0)).toBe(true);
  });

  it('drops a glance the moment the stick moves', () => {
    const a = createAttention(11);
    const { frames } = run(a, 12);
    // Step until mid-glance, then move the stick.
    while (a.gx === 0 && a.gy === 0) stepAttention(a, 0, 0, FRAME, true);
    stepAttention(a, 0.3, 0, FRAME, true);
    expect(a.gx).toBe(0);
    expect(a.gy).toBe(0);
    expect(frames.length).toBeGreaterThan(0);
  });

  it('blinks once with a big, quick jump of the gaze', () => {
    const a = createAttention(5);
    run(a, 0.5, -1, 0, false);
    // Hard left to hard right in a few frames.
    const frames: number[] = [];
    for (let i = 0; i < 4; i++) {
      stepAttention(a, -1 + (i + 1) * 0.5, 0, FRAME, false);
      frames.push(a.blink);
    }
    for (let i = 0; i < 30; i++) {
      stepAttention(a, 1, 0, FRAME, false);
      frames.push(a.blink);
    }
    expect(Math.max(...frames)).toBeGreaterThan(0.8);
    // Open again by the end, and only one blink.
    expect(frames.at(-1)).toBe(0);
    const starts = frames.filter((b, i) => b > 0 && (frames[i - 1] ?? 0) === 0).length;
    expect(starts).toBe(1);
  });

  it('does not blink for slow steering', () => {
    const a = createAttention(9);
    let peak = 0;
    for (let i = 0; i <= 180; i++) {
      stepAttention(a, -1 + (2 * i) / 180, 0, FRAME, false);
      peak = Math.max(peak, a.blink);
    }
    expect(peak).toBe(0);
  });

  it('repeats exactly for the same seed', () => {
    const one = run(createAttention(42), 30).frames;
    const two = run(createAttention(42), 30).frames;
    expect(one).toEqual(two);
  });
});

describe('arcing turns', () => {
  const face = EXPRESSIONS.neutral;

  it('shapes the head differently mid-turn than once the body has caught up', () => {
    const settled = computeScene({ ...restInput(), face, ex: 0.8, hx: 0.8, bx: 0.8 }).head;
    const mid = computeScene({ ...restInput(), face, ex: 0.8, hx: 0.8, bx: 0.2 }).head;
    expect(mid).not.toBe(settled);
  });

  it('draws nothing different at rest', () => {
    const rest = computeScene({ ...restInput(), face });
    const again = computeScene({ ...restInput(), face, hx: 0, bx: 0 });
    expect(rest.head).toBe(again.head);
  });
});
