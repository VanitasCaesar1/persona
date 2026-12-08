import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import type { PersonaPalette } from '../core/theme';
import { PersonaJoystick } from './joystick';
import { Persona } from './persona';
import { usePalette } from './theme';

export interface PersonaStageProps {
  /** Width of the persona in points. Default 300. */
  size?: number;
  idle?: boolean;
  haptics?: boolean;
  palette?: Partial<PersonaPalette>;
  style?: StyleProp<ViewStyle>;
}

/** The persona with its joystick underneath, each with its own values. */
export function PersonaStage({
  size = 300,
  idle,
  haptics,
  palette: override,
  style,
}: PersonaStageProps) {
  const palette = usePalette(override);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  return (
    <View style={[styles.stage, { backgroundColor: palette.stage }, style]}>
      <Persona x={x} y={y} size={size} idle={idle} palette={override} />
      <PersonaJoystick x={x} y={y} haptics={haptics} palette={override} style={styles.stick} />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 28,
    borderRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  stick: { marginTop: 8 },
});
