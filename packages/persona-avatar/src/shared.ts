// What both entries share: the palettes and the drawing's types.

export {
  EXPRESSION_NAMES,
  EXPRESSIONS,
  type EyePose,
  type FacePose,
  mixFace,
  type PersonaExpression,
} from './core/expressions';
export {
  createPlayer,
  type Player,
  type PlayerInput,
  type PlayerOptions,
  sceneAt,
  stepPlayer,
} from './core/player';
export type {
  GradientId,
  GradientSpec,
  LayerStyle,
  PathKey,
  Scene,
  SceneInput,
  Stop,
} from './core/scene';
export { computeScene, gradients, layers, restInput, VIEW } from './core/scene';
export { type SvgOptions, toSvg } from './core/svg';
export { darkPalette, lightPalette, type PersonaPalette } from './core/theme';
export { type Tint, tintPalette } from './core/tint';
