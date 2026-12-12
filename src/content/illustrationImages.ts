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
  'thread-the-needle': require('../../assets/illustrations/thread-the-needle.png'),
  'neck-glide': require('../../assets/illustrations/neck-glide.png'),
  'doorway-pec-stretch': require('../../assets/illustrations/doorway-pec-stretch.png'),
  'eagle-arms': require('../../assets/illustrations/eagle-arms.png'),
  'wrist-flexor-stretch': require('../../assets/illustrations/wrist-flexor-stretch.png'),
  'wrist-extensor-stretch': require('../../assets/illustrations/wrist-extensor-stretch.png'),
  'ankle-rocks': require('../../assets/illustrations/ankle-rocks.png'),
  'half-kneeling-hip-flexor-reach': require('../../assets/illustrations/half-kneeling-hip-flexor-reach.png'),
  'supine-hamstring-stretch': require('../../assets/illustrations/supine-hamstring-stretch.png'),
  'standing-quad-stretch': require('../../assets/illustrations/standing-quad-stretch.png'),
  'ql-side-body-stretch': require('../../assets/illustrations/ql-side-body-stretch.png'),
  'figure-four-glute-stretch': require('../../assets/illustrations/figure-four-glute-stretch.png'),
  'calf-wall-stretch': require('../../assets/illustrations/calf-wall-stretch.png'),
  'constructive-rest': require('../../assets/illustrations/constructive-rest.jpg'),
  'childs-pose-side-reach': require('../../assets/illustrations/childs-pose-side-reach.jpg'),
  'supine-twist': require('../../assets/illustrations/supine-twist.jpg'),
  'supported-butterfly': require('../../assets/illustrations/supported-butterfly.jpg'),
  // Mobility
  'cars-primer': require('../../assets/illustrations/cars-primer.png'),
  'thoracic-rotations': require('../../assets/illustrations/thoracic-rotations.png'),
  'worlds-greatest-stretch': require('../../assets/illustrations/worlds-greatest-stretch.png'),
  'hip-circles': require('../../assets/illustrations/hip-circles.png'),
  'cossack-squat-rocks': require('../../assets/illustrations/cossack-squat-rocks.png'),
  'down-dog-to-plank-waves': require('../../assets/illustrations/down-dog-to-plank-waves.png'),
  'deep-squat-pry': require('../../assets/illustrations/deep-squat-pry.png'),
  'jefferson-curl-prep': require('../../assets/illustrations/jefferson-curl-prep.png'),
  'side-bend-reach': require('../../assets/illustrations/side-bend-reach.png'),
  'segmental-cat-cow': require('../../assets/illustrations/segmental-cat-cow.jpg'),
  'seated-spinal-waves': require('../../assets/illustrations/seated-spinal-waves.jpg'),
  'open-book-rotations': require('../../assets/illustrations/open-book-rotations.jpg'),
  'sphinx-to-child-flow': require('../../assets/illustrations/sphinx-to-child-flow.jpg'),
  'bear-hover-shoulder-taps': require('../../assets/illustrations/bear-hover-shoulder-taps.jpg'),
  'controlled-roll-down': require('../../assets/illustrations/controlled-roll-down.jpg'),
  'ninety-ninety-transitions': require('../../assets/illustrations/ninety-ninety-transitions.jpg'),
  'quadruped-rocking': require('../../assets/illustrations/quadruped-rocking.jpg'),
  'shin-box-switches': require('../../assets/illustrations/shin-box-switches.jpg'),
  'frog-rock-backs': require('../../assets/illustrations/frog-rock-backs.jpg'),
  'low-squat-hold': require('../../assets/illustrations/low-squat-hold.jpg'),
  'beast-reach': require('../../assets/illustrations/beast-reach.jpg'),
  'crab-reach': require('../../assets/illustrations/crab-reach.jpg'),
  'pigeon-switches': require('../../assets/illustrations/pigeon-switches.jpg'),
  'prone-breathing': require('../../assets/illustrations/prone-breathing.jpg'),
  // Morning
  'supine-knee-hugs': require('../../assets/illustrations/supine-knee-hugs.png'),
  'supine-knee-wipers': require('../../assets/illustrations/supine-knee-wipers.png'),
  // Workout
  'marching-in-place': require('../../assets/illustrations/marching-in-place.jpg'),
  'jumping-jacks': require('../../assets/illustrations/jumping-jacks.jpg'),
  'arm-circles': require('../../assets/illustrations/arm-circles.jpg'),
  'reverse-lunges': require('../../assets/illustrations/reverse-lunges.jpg'),
  'bodyweight-squats': require('../../assets/illustrations/bodyweight-squats.jpg'),
  'inchworm-walkouts': require('../../assets/illustrations/inchworm-walkouts.jpg'),
  'mountain-climbers': require('../../assets/illustrations/mountain-climbers.jpg'),
  'step-back-burpees': require('../../assets/illustrations/step-back-burpees.jpg'),
  'fast-feet': require('../../assets/illustrations/fast-feet.jpg'),
  'skater-steps': require('../../assets/illustrations/skater-steps.jpg'),
  'squat-to-calf-raise': require('../../assets/illustrations/squat-to-calf-raise.jpg'),
  'standing-hamstring-stretch': require('../../assets/illustrations/standing-hamstring-stretch.jpg'),
  'steady-breathing': require('../../assets/illustrations/steady-breathing.jpg'),
  'skipping': require('../../assets/illustrations/skipping.jpg'),
};

export function exerciseImageFor(exerciseId: string | null | undefined): ImageSourcePropType | null {
  if (!exerciseId) return null;
  return images[exerciseId] ?? null;
}
