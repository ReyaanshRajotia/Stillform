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
  'quad-sit': require('../../assets/illustrations/quad-sit.png'),
  'downward-dog': require('../../assets/illustrations/downward-dog.jpg'),
  'forward-fold': require('../../assets/illustrations/forward-fold.png'),
  'couch-stretch': require('../../assets/illustrations/couch-stretch.png'),
  'lunge-stretch': require('../../assets/illustrations/lunge-stretch.jpg'),
  'pigeon-fold': require('../../assets/illustrations/pigeon-fold.jpg'),
  'frog-stretch': require('../../assets/illustrations/frog-stretch.png'),
  'pancake-fold': require('../../assets/illustrations/pancake-fold.png'),
  'legs-up-the-wall': require('../../assets/illustrations/legs-up-the-wall.jpg'),
  // Posture & Decompression
  'seated-forward-spine-stretch': require('../../assets/illustrations/seated-forward-spine-stretch.png'),
  'cobra-pose': require('../../assets/illustrations/cobra-pose.png'),
  'cat-cow': require('../../assets/illustrations/cat-cow.png'),
  'glute-bridge-hold': require('../../assets/illustrations/glute-bridge-hold.png'),
  'tadasana': require('../../assets/illustrations/tadasana.png'),
  'dead-hang': require('../../assets/illustrations/dead-hang.jpg'),
  'viparita-karani': require('../../assets/illustrations/viparita-karani.png'),
  'legs-overhead-variation': require('../../assets/illustrations/legs-overhead-variation.png'),
};

export function exerciseImageFor(exerciseId: string | null | undefined): ImageSourcePropType | null {
  if (!exerciseId) return null;
  return images[exerciseId] ?? null;
}
