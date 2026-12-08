import { describe, expect, it } from 'bun:test';
import { EXPRESSION_NAMES, EXPRESSIONS, type FacePose, mixFace } from '../core/expressions';
import { computeScene, gradients, layers, restInput, runs, type SceneInput } from '../core/scene';
import { darkPalette, lightPalette } from '../core/theme';

const at = (x: number, y: number, extra: Partial<SceneInput> = {}) =>
  computeScene({ ...restInput(), ex: x, ey: y, hx: x, hy: y, bx: x, by: y, ...extra });

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const num = (list: number[], i: number) => list[i] ?? Number.NaN;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The bounding box of a path's points. Curve controls lie inside the outline's hull. */
const box = (d: string): Box => {
  const n = numbers(d);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) {
    xs.push(num(n, i));
    ys.push(num(n, i + 1));
  }
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    x: (x0 + Math.max(...xs)) / 2,
    y: (y0 + Math.max(...ys)) / 2,
    w: Math.max(...xs) - x0,
    h: Math.max(...ys) - y0,
  };
};

/** The two eyes, as separate paths: left then right. */
const eyes = (d: string): [Box, Box] => {
  const parts = d.split('Z').filter((part) => part.length > 0);
  return [box(parts[0] ?? ''), box(parts[1] ?? '')];
};

/** The points of one eye's outline: [x, y] pairs, left eye first. */
const eyePoints = (d: string, which: 0 | 1): [number, number][] => {
  const n = numbers(d.split('Z').filter((part) => part.length > 0)[which] ?? '');
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([num(n, i), num(n, i + 1)]);
  return out;
};

/** The top of an eye's outline near its left and right ends. */
const topAtEnds = (d: string, which: 0 | 1) => {
  const pts = eyePoints(d, which);
  const b = box(d.split('Z').filter((part) => part.length > 0)[which] ?? '');
  const topNear = (x: number) =>
    Math.min(...pts.filter((p) => Math.abs(p[0] - x) < b.w * 0.2).map((p) => p[1]));
  return { left: topNear(b.x - b.w * 0.3), right: topNear(b.x + b.w * 0.3) };
};

const face = (name: keyof typeof EXPRESSIONS, extra: Partial<SceneInput> = {}) =>
  computeScene({ ...restInput(), face: EXPRESSIONS[name], ...extra });

describe('computeScene', () => {
  it('draws every path, with finite numbers, across the whole stick range', () => {
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      for (const y of [-1, -0.5, 0, 0.5, 1]) {
        for (const blink of [0, 1]) {
          const expression = EXPRESSION_NAMES[(x + 1) * 2 + (y + 1) * 4] ?? 'neutral';
          const scene = at(x, y, {
            blinkL: blink,
            blinkR: 1 - blink,
            face: EXPRESSIONS[expression],
            phase: x + y,
            breath: x,
          });
          for (const key of Object.keys(scene) as (keyof typeof scene)[]) {
            if (key === 'glow') continue;
            const d = scene[key];
            expect(d.length).toBeGreaterThan(0);
            expect(d).not.toContain('NaN');
            for (const v of numbers(d)) expect(Number.isFinite(v)).toBe(true);
          }
        }
      }
    }
  });

  it('lists each layer once, points them at paths and gradients that exist', () => {
    const scene = at(0, 0);
    for (const palette of [lightPalette, darkPalette]) {
      const list = layers(palette);
      expect(new Set(list.map((l) => l.key)).size).toBe(list.length);
      const ids = new Set(gradients(palette).map((g) => g.id));
      for (const layer of list) {
        expect(scene[layer.path]).toBeDefined();
        if (layer.gradient) expect(ids.has(layer.gradient)).toBe(true);
        if (layer.strokeGradient) expect(ids.has(layer.strokeGradient)).toBe(true);
      }
    }
  });

  it('is left-right symmetrical at rest, with the eyes on the middle line', () => {
    const [left, right] = eyes(at(0, 0).eyes);
    expect(Math.abs(left.x + right.x - 880)).toBeLessThan(2);
    expect(Math.abs(left.w - right.w)).toBeLessThan(1);
    expect(Math.abs(box(at(0, 0).head).x - 440)).toBeLessThan(2);
  });

  it('turns the head toward the stick and squashes the eye that turns away', () => {
    const [l0, r0] = eyes(at(0, 0).eyes);
    const [l1, r1] = eyes(at(1, 0).eyes);
    expect(box(at(1, 0).head).x).toBeGreaterThan(box(at(0, 0).head).x);
    expect(l1.x).toBeGreaterThan(l0.x);
    expect(r1.x).toBeGreaterThan(r0.x);
    // Turned right, the right eye slides toward the edge and gets narrower than the left.
    expect(r1.w).toBeLessThan(l1.w);
    const [l2, r2] = eyes(at(-1, 0).eyes);
    expect(l2.w).toBeLessThan(r2.w);
  });

  it('nods with the stick: up lifts the face, down lowers it', () => {
    const eyeY = (y: number) => eyes(at(0, y).eyes)[0].y;
    expect(eyeY(-1)).toBeLessThan(eyeY(0));
    expect(eyeY(1)).toBeGreaterThan(eyeY(0));
  });

  it('turns the eyes into thin bars on a blink', () => {
    const [open] = eyes(at(0, 0).eyes);
    const [shut] = eyes(at(0, 0, { blinkL: 1, blinkR: 1 }).eyes);
    expect(shut.h).toBeLessThan(open.h / 3);
    expect(shut.w).toBeGreaterThan(open.w);
  });

  it('winks one eye at a time', () => {
    const [left, right] = eyes(at(0, 0, { blinkL: 1 }).eyes);
    expect(left.h).toBeLessThan(right.h / 3);
    const [l2, r2] = eyes(at(0, 0, { blinkR: 1 }).eyes);
    expect(r2.h).toBeLessThan(l2.h / 3);
  });

  it('arches the eyes on a happy face', () => {
    const [round] = eyes(at(0, 0).eyes);
    const [happy] = eyes(face('happy').eyes);
    expect(happy.h).toBeLessThan(round.h * 0.75);
    // The arch's middle sits above the round eye's: the lower edge has lifted.
    expect(happy.y).toBeLessThan(round.y);
  });

  it('opens the eyes wide when surprised and lowers a lid when sleepy', () => {
    const [round] = eyes(at(0, 0).eyes);
    expect(eyes(face('surprised').eyes)[0].h).toBeGreaterThan(round.h * 1.3);
    const n = EXPRESSIONS.neutral;
    const lidded = { ...n.left, flat: 0.6 };
    const [sleepy] = eyes(at(0, 0, { face: { ...n, left: lidded, right: lidded } }).eyes);
    expect(sleepy.h).toBeLessThan(round.h * 0.6);
    // The bottom stays put: the lid comes down from the top.
    expect(Math.abs(sleepy.y + sleepy.h / 2 - (round.y + round.h / 2))).toBeLessThan(round.h * 0.2);
  });

  it('slants the lids toward the nose when annoyed and away from it when sad', () => {
    // Annoyed: the left eye's lid is lower (a bigger y) at its right end, the end by the nose.
    const cross = topAtEnds(face('annoyed').eyes, 0);
    expect(cross.right).toBeGreaterThan(cross.left);
    const crossR = topAtEnds(face('annoyed').eyes, 1);
    expect(crossR.left).toBeGreaterThan(crossR.right);
    const sad = topAtEnds(face('sad').eyes, 0);
    expect(sad.left).toBeGreaterThan(sad.right);
  });

  it('tilts and nods the head with the expression', () => {
    const rest = box(at(0, 0).head);
    expect(box(face('curious').head).x).not.toBeCloseTo(rest.x, 0);
    const eyeY = (name: keyof typeof EXPRESSIONS) => eyes(face(name).eyes)[0].y;
    expect(eyeY('sad')).toBeGreaterThan(eyes(at(0, 0).eyes)[0].y);
  });

  it('pulses the glow with the phase while speaking, and holds still when neutral', () => {
    const phases = Array.from({ length: 20 }, (_, i) => i / 20);
    const glows = phases.map((phase) => face('speaking', { phase }).glow);
    expect(Math.max(...glows) - Math.min(...glows)).toBeGreaterThan(0.1);
    expect(face('neutral', { phase: 0.1 }).glow).toBe(face('neutral', { phase: 0.3 }).glow);
    expect(face('sad').glow).toBeLessThan(face('surprised').glow);
    expect(at(0, 0).glow).toBeCloseTo(0.75);
  });

  it('blends two poses, with the ends exact', () => {
    const a = EXPRESSIONS.neutral;
    const b = EXPRESSIONS.surprised;
    expect(mixFace(a, b, 0)).toEqual(a);
    expect(mixFace(a, b, 1)).toEqual(b);
    const half: FacePose = mixFace(a, b, 0.5);
    expect(half.left.open).toBeCloseTo((a.left.open + b.left.open) / 2);
    expect(half.glow).toBeCloseTo((a.glow + b.glow) / 2);
  });

  it('keeps the edge light inside the body and the eye light round the eyes', () => {
    const scene = at(0.4, -0.3);
    const body = box(scene.body);
    const lip = box(scene.edge);
    expect(lip.w).toBeLessThan(body.w);
    expect(Math.abs(lip.x - body.x)).toBeLessThan(2);
    const [left, right] = eyes(scene.eyes);
    const bl = box(scene.bloomL);
    const br = box(scene.bloomR);
    expect(Math.abs(bl.x - left.x)).toBeLessThan(2);
    expect(bl.w).toBeGreaterThan(left.w);
    expect(Math.abs(br.y - right.y)).toBeLessThan(2);
  });

  it('swings the chin and slides the head over the neck when it turns', () => {
    const head = (x: number) => box(at(x, 0).head);
    // The head moves a good way across, not just its eyes.
    expect(head(1).x - head(0).x).toBeGreaterThan(25);
    expect(head(0).x - head(-1).x).toBeGreaterThan(25);
    // And the outline changes shape: the chin leads, so the box widens its lean.
    expect(Math.abs(head(1).w - head(0).w)).toBeGreaterThan(1);
  });

  it('keeps both eyes on the face at a full turn, and leads the turn with the chin', () => {
    for (const x of [-1, 1]) {
      const scene = at(x, 0);
      const head = box(scene.head);
      for (const eye of eyes(scene.eyes)) {
        expect(eye.x - eye.w / 2).toBeGreaterThan(head.x - head.w / 2);
        expect(eye.x + eye.w / 2).toBeLessThan(head.x + head.w / 2);
        // The far eye is squashed but still a real eye, not a sliver at the edge.
        expect(eye.w).toBeGreaterThan(eyes(at(0, 0).eyes)[0].w * 0.45);
      }
    }
    // The head tilts into the turn: its lowest point (the chin) swings further than its middle.
    const lowest = (d: string) => {
      const n = numbers(d);
      let best = [0, Number.NEGATIVE_INFINITY];
      for (let i = 0; i + 1 < n.length; i += 2)
        if (num(n, i + 1) > (best[1] ?? 0)) best = [num(n, i), num(n, i + 1)];
      return best[0] ?? 0;
    };
    const turn = lowest(at(1, 0).head) - lowest(at(0, 0).head);
    expect(turn).toBeGreaterThan(box(at(1, 0).head).x - box(at(0, 0).head).x);
  });

  it('groups the body into blurred runs and leaves the head and eyes sharp', () => {
    const list = runs(layers(lightPalette));
    const bodyRun = list.find((run) => run.layers.some((l) => l.path === 'body'));
    expect(bodyRun?.blur).toBeGreaterThan(0);
    const sharp = list
      .filter((run) => run.blur === 0)
      .flatMap((run) => run.layers.map((l) => l.path));
    expect(sharp).toContain('head');
    expect(sharp).toContain('eyes');
    expect(list.flatMap((run) => run.layers).length).toBe(layers(lightPalette).length);
  });

  it('lets the eyes slide ahead of the head', () => {
    const settled = eyes(computeScene({ ...restInput(), ex: 0.5, hx: 0.5, bx: 0.5 }).eyes)[0];
    const leading = eyes(computeScene({ ...restInput(), ex: 0.5, hx: 0.1, bx: 0 }).eyes)[0];
    const lagging = eyes(computeScene({ ...restInput(), ex: 0.1, hx: 0.1, bx: 0 }).eyes)[0];
    expect(leading.x).toBeGreaterThan(lagging.x);
    expect(settled.x).toBeGreaterThan(lagging.x);
  });

  it('moves the body more slowly than the head, and the neck follows the head', () => {
    // The path starts at the middle of the neck's top, which sits under the head.
    const neckTop = (input: Partial<SceneInput>) =>
      num(numbers(computeScene({ ...restInput(), ...input }).body), 0);
    expect(neckTop({ hx: 1, bx: 0 })).toBeGreaterThan(neckTop({ hx: 0, bx: 0 }));
    // The body's own shift is slower: same head, further body, the whole shape moves right.
    const bodyX = (bx: number) => box(computeScene({ ...restInput(), bx }).body).x;
    expect(bodyX(1)).toBeGreaterThan(bodyX(0));
    expect(bodyX(0.4)).toBeLessThan(bodyX(1));
  });

  it('floats and sways the head on the idle clock, and holds still when it stops', () => {
    const head = (drift: number) => box(computeScene({ ...restInput(), drift }).head);
    expect(head(0)).toEqual(head(0));
    // A quarter of the float's cycle in, the head is at its highest.
    expect(head(1.6).y).toBeLessThan(head(0).y - 3);
    expect(head(4.8).y).toBeGreaterThan(head(0).y + 3);
  });

  it('carries motes of light up past the head, outside its outline', () => {
    const scene = (drift: number) => computeScene({ ...restInput(), drift });
    // Each mote is `M(x - r) y a r r …`: its centre is the first number plus the third.
    const motes = (drift: number) =>
      scene(drift)
        .motes.split('Z')
        .filter((m) => m.length > 3)
        .map((m) => {
          const n = numbers(m);
          return { x: num(n, 0) + num(n, 2), y: num(n, 1) };
        });
    expect(motes(3).length).toBeGreaterThan(2);
    // They rise: the same mote is higher a moment later.
    const first = (drift: number) => motes(drift)[0]?.y ?? Number.NaN;
    expect(first(3.5)).toBeLessThan(first(3));
    const head = box(scene(3).head);
    for (const m of motes(3)) {
      expect(Math.abs(m.x - head.x)).toBeGreaterThan(head.w / 2);
    }
  });

  it('wraps the head in an aura that follows it', () => {
    const aura = (hx: number) => box(computeScene({ ...restInput(), hx, ex: hx }).aura);
    const head = box(computeScene(restInput()).head);
    expect(aura(0).w).toBeGreaterThan(head.w * 1.8);
    expect(aura(1).x).toBeGreaterThan(aura(0).x);
  });

  it('masks the chest out to nothing before the bottom edge, whatever the page', () => {
    for (const palette of [lightPalette, darkPalette]) {
      const fade = gradients(palette).find((g) => g.id === 'fade');
      if (fade?.kind !== 'linear') throw new Error('fade must be linear');
      expect(fade.y2).toBeLessThan(1000);
      // Fully shown above the chest, fully gone at the end: no stage colour is painted.
      expect(fade.stops[0]).toMatchObject({ opacity: 1 });
      expect(fade.stops.at(-1)).toMatchObject({ opacity: 0 });
      expect(fade.y1).toBeGreaterThan(box(computeScene(restInput()).head).y + 200);
    }
  });

  it('keeps the aura inside the top of the drawing', () => {
    // Its light is gone by 82% of the way out (see the aura gradient), even looking up.
    const aura = box(computeScene({ ...restInput(), hy: -1, ey: -1 }).aura);
    expect(aura.y - (aura.h / 2) * 0.82).toBeGreaterThan(-10);
  });

  it('breathes: the chest rises and falls', () => {
    const top = (breath: number) => box(computeScene({ ...restInput(), breath }).body).y;
    expect(top(1)).not.toBe(top(-1));
  });
});
