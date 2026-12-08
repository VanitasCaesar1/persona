// What both entries share: the palettes and the drawing's types.

export {
  EXPRESSION_NAMES,
  EXPRESSIONS,
  type EyePose,
  type FacePose,
  mixFace,
  type PersonaExpression,
} from './core/expressions';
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
export { darkPalette, lightPalette, type PersonaPalette } from './core/theme';
