import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import type { PersonaPalette } from '../core/theme';
import { springs, usePalette } from './theme';

export interface PersonaJoystickProps {
  /** Written while the knob moves: -1 (left) to 1 (right). */
  x: SharedValue<number>;
  /** -1 (up) to 1 (down). */
  y: SharedValue<number>;
  /** Width and height in points. Default 148. */
  size?: number;
  /** A light tap when the knob reaches the edge. Default true. */
  haptics?: boolean;
  palette?: Partial<PersonaPalette>;
  style?: StyleProp<ViewStyle>;
}

/**
 * A pad and a knob. The knob follows the finger inside the pad and springs back to the middle
 * with a little overshoot; a tether from the middle shows which way it points, and the knob glows
 * brighter the further it goes. Screen readers nudge it left, right, up or down with actions.
 */
export function PersonaJoystick({
  x,
  y,
  size = 148,
  haptics = true,
  palette: override,
  style,
}: PersonaJoystickProps) {
  const palette = usePalette(override);
  const knobSize = Math.round(size * 0.2);
  const reach = size / 2 - knobSize / 2 - size * 0.07;
  const kx = useSharedValue(0);
  const ky = useSharedValue(0);
  const atEdge = useSharedValue(false);
  const held = useSharedValue(0);
  const nudge = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(nudge.current), []);

  // The knob is the source: x and y are the knob's place as a fraction of its reach.
  useAnimatedReaction(
    () => kx.value,
    (px) => {
      x.value = px / reach;
    },
  );
  useAnimatedReaction(
    () => ky.value,
    (py) => {
      y.value = py / reach;
    },
  );

  const tick = useCallback(() => {
    if (haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [haptics]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((e) => {
          'worklet';
          cancelAnimation(kx);
          cancelAnimation(ky);
          // A touch near a corner starts the knob at its reach, not beyond it.
          const dx = e.x - size / 2;
          const dy = e.y - size / 2;
          const d = Math.hypot(dx, dy);
          const k = d > reach ? reach / d : 1;
          kx.value = dx * k;
          ky.value = dy * k;
          held.value = withSpring(1, springs.eyes);
        })
        .onUpdate((e) => {
          'worklet';
          const dx = e.x - size / 2;
          const dy = e.y - size / 2;
          const d = Math.hypot(dx, dy);
          const k = d > reach ? reach / d : 1;
          kx.value = dx * k;
          ky.value = dy * k;
          const edge = d >= reach;
          if (edge && !atEdge.value) runOnJS(tick)();
          atEdge.value = edge;
        })
        .onFinalize(() => {
          'worklet';
          atEdge.value = false;
          held.value = withSpring(0, springs.eyes);
          kx.value = withSpring(0, springs.knob);
          ky.value = withSpring(0, springs.knob);
        }),
    [kx, ky, atEdge, held, size, reach, tick],
  );

  const knob = useAnimatedStyle(() => ({
    transform: [
      { translateX: kx.value },
      { translateY: ky.value },
      { scale: 1 + 0.14 * held.value },
    ],
  }));
  // Out at the rim the knob glows its brightest.
  const glow = useAnimatedStyle(() => ({
    opacity: 0.45 + 0.55 * Math.min(1, Math.hypot(kx.value, ky.value) / reach),
    transform: [{ translateX: kx.value }, { translateY: ky.value }],
  }));
  // The tether: from the middle to the knob, turned towards it.
  const tether = useAnimatedStyle(() => {
    const length = Math.hypot(kx.value, ky.value);
    return {
      width: length,
      opacity: Math.min(1, length / (reach * 0.3)) * 0.8,
      transform: [{ rotate: `${Math.atan2(ky.value, kx.value)}rad` }],
    };
  });

  const press = (dx: number, dy: number) => {
    clearTimeout(nudge.current);
    kx.value = withSpring(dx * reach, springs.knob);
    ky.value = withSpring(dy * reach, springs.knob);
    nudge.current = setTimeout(() => {
      kx.value = withSpring(0, springs.knob);
      ky.value = withSpring(0, springs.knob);
    }, 900);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size,
            borderRadius: size * 0.2,
            backgroundColor: palette.pad,
            borderColor: palette.padEdge,
          },
          style,
        ]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Look around"
        accessibilityHint="Moves where the character looks"
        accessibilityActions={[
          { name: 'left', label: 'Look left' },
          { name: 'right', label: 'Look right' },
          { name: 'up', label: 'Look up' },
          { name: 'down', label: 'Look down' },
        ]}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName;
          if (name === 'left') press(-1, 0);
          else if (name === 'right') press(1, 0);
          else if (name === 'up') press(0, -1);
          else if (name === 'down') press(0, 1);
        }}
      >
        {/* How far the knob can go. */}
        <View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: reach * 2,
              height: reach * 2,
              borderRadius: reach,
              left: size / 2 - reach - 1,
              top: size / 2 - reach - 1,
              borderColor: palette.guide,
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.centre,
            { left: size / 2 - 2.5, top: size / 2 - 2.5, backgroundColor: palette.guide },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.tether,
            { left: size / 2 - 1, top: size / 2 - 2, backgroundColor: palette.dotGlow },
            tether,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.knob,
            {
              width: knobSize,
              height: knobSize,
              borderRadius: knobSize / 2,
              left: (size - knobSize) / 2 - 1,
              top: (size - knobSize) / 2 - 1,
              boxShadow: `0 0 ${knobSize * 1.1}px ${palette.dotGlow}`,
            },
            glow,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.knob,
            {
              width: knobSize,
              height: knobSize,
              borderRadius: knobSize / 2,
              left: (size - knobSize) / 2 - 1,
              top: (size - knobSize) / 2 - 1,
              backgroundColor: palette.dot,
              boxShadow: `0 ${knobSize * 0.08}px ${knobSize * 0.2}px rgba(0, 0, 0, 0.3), inset 0 ${knobSize * 0.12}px ${knobSize * 0.12}px rgba(255, 255, 255, 0.7)`,
            },
            knob,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderCurve: 'continuous',
    // A shallow well.
    boxShadow: 'inset 0 4px 12px rgba(0, 0, 0, 0.28)',
  },
  ring: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed' },
  centre: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  tether: { position: 'absolute', height: 2, borderRadius: 1, transformOrigin: 'left center' },
  knob: { position: 'absolute' },
});
