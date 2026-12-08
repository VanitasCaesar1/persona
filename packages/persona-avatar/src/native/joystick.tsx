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
 * with a little overshoot. Screen readers nudge it left, right, up or down with actions.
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
  const knobSize = Math.round(size * 0.15);
  const reach = size / 2 - knobSize / 2 - size * 0.06;
  const kx = useSharedValue(0);
  const ky = useSharedValue(0);
  const atEdge = useSharedValue(false);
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
          kx.value = e.x - size / 2;
          ky.value = e.y - size / 2;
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
          kx.value = withSpring(0, springs.knob);
          ky.value = withSpring(0, springs.knob);
        }),
    [kx, ky, atEdge, size, reach, tick],
  );

  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: kx.value }, { translateY: ky.value }],
  }));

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
        <View
          pointerEvents="none"
          style={[styles.guideX, { top: size / 2, backgroundColor: palette.guide }]}
        />
        <View
          pointerEvents="none"
          style={[styles.guideY, { left: size / 2, backgroundColor: palette.guide }]}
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
              boxShadow: `0 0 ${knobSize}px ${palette.dotGlow}`,
            },
            knob,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: { borderWidth: StyleSheet.hairlineWidth * 2, borderCurve: 'continuous' },
  guideX: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  guideY: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
  knob: { position: 'absolute' },
});
