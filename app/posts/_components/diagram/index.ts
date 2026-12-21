/**
 * Topic-agnostic diagram kit for post figures: technical-drawing SVG shapes,
 * a pausable animation clock, timed steps, playback controls and captions.
 *
 * See README.md in this folder for the design rules and an example.
 */
export { Figure, useLoop, useReducedMotion } from './figure'
export {
  Box,
  Chip,
  Cylinder,
  Hatches,
  Packet,
  Wire,
  hatchUrl,
  useHatchIds,
} from './shapes'
export type { HatchIds, HatchName } from './shapes'
export {
  InlineCode,
  PlaybackControls,
  StepCaption,
  StepTrack,
  ToggleGroup,
  useSteps,
} from './steps'
export type { StepBase } from './steps'
export { Note } from './note'
export { default as styles } from './styles.module.css'
