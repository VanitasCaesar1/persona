// Colours and motion shared by both renderers. Measured from the reference clip: a white page, a
// soft mannequin whose head runs mauve, coral, orange, yellow, and a chest of lavender, blue and sage.

export interface PersonaPalette {
  /** The page behind the persona. The chest fades into it. */
  stage: string;
  /** The eyes and the tight halo round them. */
  eye: string;
  /** The pink-red light the eyes throw on the face. */
  eyeLight: string;
  /** The head from the crown to the chin. */
  headTop: string;
  headMid: string;
  headEye: string;
  headLow: string;
  headChin: string;
  /** The haze round the head. */
  aura: string;
  /** The specks of light drifting past it. */
  mote: string;
  /** The pale tint the head's edge melts into. */
  rimMid: string;
  /** The neck's core, and the light along its edges and the shoulders'. */
  neck: string;
  neckEdge: string;
  shoulderEdge: string;
  /**
   * The chest, muted as in the clip: rose under the neck, mauve-beige then slate down the middle,
   * greyed lavender and periwinkle at the shoulders, an olive warmth right of centre, pale mint
   * at the bottom.
   */
  chestWarm: string;
  dusk: string;
  slate: string;
  lavender: string;
  periwinkle: string;
  sage: string;
  mist: string;
  /** Joystick: the pad, its rim, its guide lines, the dot and the dot's glow. */
  pad: string;
  padEdge: string;
  guide: string;
  dot: string;
  dotGlow: string;
}

const shared = {
  eye: '#ffffff',
  eyeLight: '#ff4f66',
  headTop: '#d6b6cf',
  headMid: '#c47aa2',
  headEye: '#f56c70',
  headLow: '#ff8a3e',
  headChin: '#ffd422',
  rimMid: '#ffd6d6',
  neck: '#ff8a32',
  neckEdge: '#ffe066',
  shoulderEdge: '#ece6f8',
  chestWarm: '#d27d6e',
  dusk: '#b89a92',
  slate: '#adb5c0',
  lavender: '#9e90d0',
  periwinkle: '#a3bde2',
  sage: '#c6c47a',
  mist: '#cde2de',
  padEdge: 'rgba(255, 255, 255, 0.08)',
  guide: 'rgba(255, 255, 255, 0.1)',
  dot: '#eaf2ff',
  dotGlow: 'rgba(140, 185, 255, 0.85)',
};

export const lightPalette: PersonaPalette = {
  ...shared,
  stage: '#ffffff',
  aura: '#ffb3a8',
  mote: '#f58aa0',
  pad: '#151517',
};

export const darkPalette: PersonaPalette = {
  ...shared,
  stage: '#0c0b12',
  // Cooler, deeper lows: the mask fades the chest out, so it never greys toward the page.
  slate: '#8487b6',
  mist: '#6c6aa0',
  // A violet haze reads as light on a dark page, where a coral one turns maroon.
  aura: '#a585ff',
  shoulderEdge: '#b4a6ee',
  mote: '#ffe9f0',
  pad: '#1d1c24',
};

/**
 * Three springs follow the stick at different speeds: the eyes first, the head a beat behind with
 * a little overshoot, the body last and loosest. Expressions blend on their own spring.
 */
export const SPRINGS = {
  eyes: { stiffness: 520, damping: 34, mass: 1 },
  head: { stiffness: 170, damping: 19, mass: 1 },
  body: { stiffness: 60, damping: 11, mass: 1 },
  /** One expression melting into the next, with a touch of overshoot. */
  face: { stiffness: 230, damping: 21, mass: 1 },
  /** The knob returning to the middle. */
  knob: { stiffness: 380, damping: 14, mass: 1 },
} as const;

/** Idle motion, in milliseconds. */
export const IDLE = {
  breathMs: 3000,
  blinkEveryMs: 3400,
  blinkCloseMs: 80,
  blinkOpenMs: 140,
} as const;
