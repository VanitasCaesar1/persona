import { useSyncExternalStore } from 'react';
import { darkPalette, lightPalette, type PersonaPalette } from '../core/theme';

const query = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** The palette for the system's light or dark mode, with any overrides on top. */
export function usePalette(override?: Partial<PersonaPalette>): PersonaPalette {
  const dark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
  const base = dark ? darkPalette : lightPalette;
  return override ? { ...base, ...override } : base;
}
