import {
  Blur,
  Canvas,
  Group,
  LinearGradient,
  Mask,
  Paint,
  Path,
  RadialGradient,
  Rect,
  Skia,
  type SkPath,
  type SkRect,
} from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  Easing,
  ReduceMotion,
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { createAttention, stepAttention } from '../core/attention';
import { type FacePose, mixFace, type PersonaExpression, resolveFace } from '../core/expressions';
import { sceneAt } from '../core/player';
import {
  computeScene,
  type GradientSpec,
  gradients,
  type LayerStyle,
  layers,
  MASK,
  type PathKey,
  runs,
  type Scene,
  type Stop,
  VIEW,
} from '../core/scene';
import { IDLE, type PersonaPalette } from '../core/theme';
import { springs, usePalette } from './theme';

export interface PersonaProps {
  /** Where the persona looks and leans, -1 (left) to 1 (right). Drive it with `PersonaJoystick`, a scroll, a gyroscope. */
  x: SharedValue<number>;
  /** -1 (up) to 1 (down). */
  y: SharedValue<number>;
  /** 0 to 1: how shut the left eye is, on top of the idle blink. A wink is one of these at 1. */
  blinkLeft?: SharedValue<number>;
  /** The same for the right eye. */
  blinkRight?: SharedValue<number>;
  /**
   * How it feels: one of the built-in expressions (`'happy'`, `'thinking'`, `'speaking'`…) or a
   * pose of your own. Changing it blends to the new one on a spring. Default `'neutral'`.
   */
  expression?: PersonaExpression | FacePose;
  /** Width in points. The height follows. Default 300. */
  size?: number;
  /** Breathe and blink while nobody is touching it. Default true; Reduce Motion turns it off. */
  idle?: boolean;
  /** Colours; defaults to the system's light or dark set. */
  palette?: Partial<PersonaPalette>;
  /**
   * Draw one exact moment instead of animating: the figure settled on `x`, `y` and `expression`
   * and left alone this many seconds. The same `at` always draws the same frame.
   */
  at?: number;
  /** Seeds its glances. Used with `at`. Default 1. */
  seed?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A 3D head on a 2D body. The eyes follow `x` and `y` first, the head a beat later with a little
 * overshoot, and the body last: the arms swing on the gap between them.
 */
export function Persona({
  x,
  y,
  blinkLeft,
  blinkRight,
  expression,
  size = 300,
  idle = true,
  palette: override,
  at,
  seed: stillSeed,
  style,
}: PersonaProps) {
  const palette = usePalette(override);
  const reduced = useReducedMotion();
  // `at`: one exact moment, worked out once here; nothing below animates it.
  const key = typeof expression === 'object' ? JSON.stringify(expression) : (expression ?? '');
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `expression`'s contents.
  const still = useMemo(
    () =>
      at === undefined
        ? null
        : computeScene(
            sceneAt(
              at,
              {
                x: x.value,
                y: y.value,
                expression,
                blinkLeft: blinkLeft?.value,
                blinkRight: blinkRight?.value,
              },
              { idle, seed: stillSeed },
            ),
          ),
    [at, key, idle, stillSeed, x, y, blinkLeft, blinkRight],
  );

  // A glance when it is left alone, added to the stick: the eyes take all of it, the head part.
  const seed = useRef(Math.floor(Math.random() * 4294967295) + 1).current;
  const attention = useSharedValue(createAttention(seed));
  const gx = useSharedValue(0);
  const gy = useSharedValue(0);
  const follow = useSharedValue(0);
  const glanceBlink = useSharedValue(0);
  const ex = useDerivedValue(() => withSpring(x.value + gx.value, springs.eyes));
  const ey = useDerivedValue(() => withSpring(y.value + gy.value, springs.eyes));
  const hx = useDerivedValue(() => withSpring(x.value + gx.value * follow.value, springs.head));
  const hy = useDerivedValue(() => withSpring(y.value + gy.value * follow.value, springs.head));
  const bx = useDerivedValue(() => withSpring(x.value, springs.body));
  const by = useDerivedValue(() => withSpring(y.value, springs.body));

  const blink = useSharedValue(0);
  const breath = useSharedValue(-1);
  useEffect(() => {
    if (!idle || reduced) {
      blink.value = 0;
      breath.value = -1;
      return;
    }
    blink.value = withRepeat(
      withSequence(
        withDelay(
          IDLE.blinkEveryMs,
          withTiming(1, { duration: IDLE.blinkCloseMs, reduceMotion: ReduceMotion.Never }),
        ),
        withTiming(0, { duration: IDLE.blinkOpenMs, reduceMotion: ReduceMotion.Never }),
      ),
      -1,
    );
    breath.value = withRepeat(
      withTiming(1, {
        duration: IDLE.breathMs,
        easing: Easing.inOut(Easing.sin),
        reduceMotion: ReduceMotion.Never,
      }),
      -1,
      true,
    );
  }, [idle, reduced, blink, breath]);

  // A wink eases in and out, so it is never a cut.
  const lidL = useDerivedValue(() => withSpring(blinkLeft?.value ?? 0, springs.eyes));
  const lidR = useDerivedValue(() => withSpring(blinkRight?.value ?? 0, springs.eyes));

  // The expression blends from wherever the face is now to the new pose.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `expression`'s contents.
  const target = useMemo(() => resolveFace(expression), [key]);
  const from = useSharedValue<FacePose>(target);
  const to = useSharedValue<FacePose>(target);
  const blend = useSharedValue(1);
  const shown = useRef(target);
  useEffect(() => {
    if (shown.current === target) return;
    shown.current = target;
    from.value = mixFace(from.value, to.value, blend.value);
    to.value = target;
    blend.value = 0;
    blend.value = reduced ? 1 : withSpring(1, springs.face);
  }, [target, reduced, from, to, blend]);

  // The pulse's clock runs at the expression's own rate, so a change of rate never jumps. The
  // idle clock floats it and carries the motes; it stops when idle is off or motion is reduced.
  const phase = useSharedValue(0);
  const drift = useSharedValue(0);
  const drifting = idle && !reduced;
  useFrameCallback((frame) => {
    if (still) return;
    const dt = (frame.timeSincePreviousFrame ?? 16) / 1000;
    if (!reduced) {
      // Glances and the blink that comes with a big jump of the gaze.
      const a = stepAttention({ ...attention.value }, x.value, y.value, dt, idle);
      attention.value = a;
      if (gx.value !== a.gx) gx.value = a.gx;
      if (gy.value !== a.gy) gy.value = a.gy;
      if (follow.value !== a.follow) follow.value = a.follow;
      if (glanceBlink.value !== a.blink) glanceBlink.value = a.blink;
    } else if (glanceBlink.value !== 0) {
      glanceBlink.value = 0;
    }
    if (drifting) drift.value = (drift.value + Math.min(0.1, dt)) % 100000;
    const t = blend.value;
    const pulse = from.value.pulse + (to.value.pulse - from.value.pulse) * t;
    if (pulse < 0.001 || reduced) return;
    const rate = from.value.rate + (to.value.rate - from.value.rate) * t;
    phase.value = (phase.value + dt * rate) % 1000;
  });

  const scene = useDerivedValue(
    () =>
      still ??
      computeScene({
        ex: ex.value,
        ey: ey.value,
        hx: hx.value,
        hy: hy.value,
        bx: bx.value,
        by: by.value,
        blinkL: Math.max(blink.value, glanceBlink.value, lidL.value),
        blinkR: Math.max(blink.value, glanceBlink.value, lidR.value),
        face: mixFace(from.value, to.value, blend.value),
        phase: phase.value,
        breath: breath.value,
        drift: drift.value,
      }),
  );

  // Every path the layers draw is parsed once per frame, with its bounds for the gradients.
  const specs = useMemo(() => gradients(palette), [palette]);
  const list = useMemo(() => layers(palette), [palette]);
  const groups = useMemo(() => runs(list), [list]);
  const used = useMemo(() => [...new Set(list.map((layer) => layer.path))], [list]);
  const shapes = useDerivedValue(() => {
    const out = {} as Record<PathKey, Shape>;
    for (const name of used) {
      const path = parse(scene.value[name]);
      out[name] = { path, rect: path.computeTightBounds() };
    }
    return out;
  });

  const height = (size * VIEW.height) / VIEW.width;
  const fade = specs.find((g) => g.id === 'fade');
  return (
    <Canvas
      style={[{ width: size, height }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Group transform={[{ scale: size / VIEW.width }]}>
        <Mask
          mode="alpha"
          mask={
            <Rect {...MASK}>
              {fade && fade.kind === 'linear' ? (
                <LinearGradient
                  start={{ x: fade.x1, y: fade.y1 }}
                  end={{ x: fade.x2, y: fade.y2 }}
                  colors={fade.stops.map(stopColor)}
                  positions={fade.stops.map((stop) => stop.offset)}
                />
              ) : null}
            </Rect>
          }
        >
          {groups.map((run) => {
            const drawn = run.layers.map((layer) => (
              <Layer
                key={layer.key}
                layer={layer}
                shapes={shapes}
                glow={scene}
                spec={specs.find((g) => g.id === (layer.strokeGradient ?? layer.gradient))}
              />
            ));
            return run.blur > 0 ? (
              <Group
                key={run.layers[0]?.key}
                layer={
                  <Paint>
                    <Blur blur={run.blur} />
                  </Paint>
                }
              >
                {drawn}
              </Group>
            ) : (
              <Group key={run.layers[0]?.key}>{drawn}</Group>
            );
          })}
        </Mask>
      </Group>
    </Canvas>
  );
}

interface Shape {
  path: SkPath;
  rect: SkRect;
}

/** An SVG path string as a Skia path; a string Skia cannot read draws nothing. */
function parse(d: string): SkPath {
  'worklet';
  return Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
}

/** A stop's colour with its opacity folded into the alpha. */
function stopColor(stop: Stop): Float32Array {
  const c = Skia.Color(stop.color);
  return Float32Array.of(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, (c[3] ?? 1) * (stop.opacity ?? 1));
}

const Layer = memo(function Layer({
  layer,
  shapes,
  glow,
  spec,
}: {
  layer: LayerStyle;
  shapes: SharedValue<Record<PathKey, Shape>>;
  glow: SharedValue<Scene>;
  spec: GradientSpec | undefined;
}) {
  const key = layer.path;
  const path = useDerivedValue(() => shapes.value[key].path);
  const opacity = useDerivedValue(() =>
    layer.glow
      ? Math.min(1, ((layer.opacity ?? 1) * glow.value.glow) / 0.75)
      : (layer.opacity ?? 1),
  );
  const stroked = layer.strokeGradient !== undefined || layer.stroke !== undefined;
  return (
    <Path
      path={path}
      color={stroked ? layer.stroke : layer.fill}
      style={stroked ? 'stroke' : 'fill'}
      strokeWidth={layer.strokeWidth}
      strokeCap="round"
      strokeJoin="round"
      opacity={opacity}
    >
      {spec ? <Gradient spec={spec} shapes={shapes} shape={key} /> : null}
    </Path>
  );
});

/**
 * The shader for a gradient. SVG's gradients are fractions of the shape's bounding box; Skia's are
 * absolute, so the box is read from the path each frame. A radial one's radius is a fraction of
 * the box too, so it is an ellipse on a box that is not square, drawn as a circle scaled in y.
 */
function Gradient({
  spec,
  shapes,
  shape,
}: {
  spec: GradientSpec;
  shapes: SharedValue<Record<PathKey, Shape>>;
  shape: PathKey;
}) {
  const colors = useMemo(() => spec.stops.map(stopColor), [spec]);
  const positions = useMemo(() => spec.stops.map((stop) => stop.offset), [spec]);
  const user = spec.kind === 'linear' && spec.user === true;
  const start = useDerivedValue(() => {
    if (spec.kind !== 'linear') return { x: 0, y: 0 };
    if (user) return { x: spec.x1, y: spec.y1 };
    const b = shapes.value[shape].rect;
    return { x: b.x + spec.x1 * b.width, y: b.y + spec.y1 * b.height };
  });
  const end = useDerivedValue(() => {
    if (spec.kind !== 'linear') return { x: 0, y: 0 };
    if (user) return { x: spec.x2, y: spec.y2 };
    const b = shapes.value[shape].rect;
    return { x: b.x + spec.x2 * b.width, y: b.y + spec.y2 * b.height };
  });
  const radial = useDerivedValue(() => {
    if (spec.kind !== 'radial') return { r: 0, transform: [] as { scaleY: number }[] };
    const b = shapes.value[shape].rect;
    const w = Math.max(b.width, 1e-6);
    return { r: spec.r * w, transform: [{ scaleY: b.height / w }] };
  });
  const centre = useDerivedValue(() => {
    if (spec.kind !== 'radial') return { x: 0, y: 0 };
    const b = shapes.value[shape].rect;
    return { x: b.x + spec.cx * b.width, y: b.y + spec.cy * b.height };
  });
  const r = useDerivedValue(() => radial.value.r);
  const transform = useDerivedValue(() => radial.value.transform);
  if (spec.kind === 'radial') {
    return (
      <RadialGradient
        c={centre}
        r={r}
        origin={centre}
        transform={transform}
        colors={colors}
        positions={positions}
      />
    );
  }
  return <LinearGradient start={start} end={end} colors={colors} positions={positions} />;
}
