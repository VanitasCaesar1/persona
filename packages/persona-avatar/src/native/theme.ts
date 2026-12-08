import { useColorScheme } from 'react-native';
import { ReduceMotion, type WithSpringConfig } from 'react-native-reanimated';
import { darkPalette, lightPalette, type PersonaPalette, SPRINGS } from '../core/theme';

/** The palette for the system's light or dark mode, with any overrides on top. */
export function usePalette(override?: Partial<PersonaPalette>): PersonaPalette {
  const base = useColorScheme() === 'dark' ? darkPalette : lightPalette;
  return override ? { ...base, ...override } : base;
}

const follow = (c: { stiffness: number; damping: number; mass: number }): WithSpringConfig => ({
  ...c,
  // The person causes these springs, so Reduce Motion leaves them alone. Only the idle loops stop.
  reduceMotion: ReduceMotion.Never,
});

export const springs = {
  eyes: follow(SPRINGS.eyes),
  head: follow(SPRINGS.head),
  body: follow(SPRINGS.body),
  face: follow(SPRINGS.face),
  knob: follow(SPRINGS.knob),
};
