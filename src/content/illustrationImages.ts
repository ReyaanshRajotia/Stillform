/**
 * Guide illustrations, one per exercise.
 *
 * These are the detailed instructional images shown in place of the vector rig
 * wherever a movement is being performed. The bundled SVGs remain the fallback
 * for movements whose guide image has not been drawn yet, so an exercise is
 * never left without a visual.
 *
 * Only statically-required images can be bundled by Metro, so every entry is a
 * literal `require`; `exerciseImageFor` is the single read path.
 */
import type { ImageSourcePropType } from 'react-native';

const images: Record<string, ImageSourcePropType> = {
  // Night Reset
  'quad-sit': require('../../assets/illustrations/quad-sit.jpg'),
  'downward-dog': require('../../assets/illustrations/downward-dog.jpg'),
  'forward-fold': require('../../assets/illustrations/forward-fold.jpg'),
  'lunge-stretch': require('../../assets/illustrations/lunge-stretch.jpg'),
  'pigeon-fold': require('../../assets/illustrations/pigeon-fold.jpg'),
  'frog-stretch': require('../../assets/illustrations/frog-stretch.jpg'),
  'pancake-fold': require('../../assets/illustrations/pancake-fold.jpg'),
  'legs-up-the-wall': require('../../assets/illustrations/legs-up-the-wall.jpg'),
  // Added to Posture & Decompression and Morning Unlock
  'dead-hang': require('../../assets/illustrations/dead-hang.jpg'),
};

export function exerciseImageFor(exerciseId: string | null | undefined): ImageSourcePropType | null {
  if (!exerciseId) return null;
  return images[exerciseId] ?? null;
}
