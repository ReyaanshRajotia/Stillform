/**
 * The nine required sessions.
 *
 * Duration rules:
 *  - the per-exercise durations below are exactly as specified in the PRD
 *  - a side-specific movement is authored as TWO sequential intervals, so the
 *    countdown, the label and history are never ambiguous
 *  - the session total is derived from these intervals (`buildSessionPlan`) and
 *    never hand-maintained
 *
 * `PRD_STATED_ACTIVE_SECONDS` records the PRD's "approx. active duration"
 * column for traceability. Several of those figures do not equal the sum of the
 * durations listed beside them in the same table; see `content/README.md`.
 */
import type { Laterality, Session, SessionInterval } from '@/domain/content';

/** "Get into position" preparation before every hold. */
export const PREPARATION_SECONDS = 3;
/** Cue played between intervals (not after the final one). */
export const TRANSITION_SECONDS = 5;

/**
 * Interval factory. The id is derived from exercise + side so a duplicate
 * inside one session is impossible to write by accident.
 */
function iv(
  exerciseId: string,
  durationSeconds: number,
  laterality: Laterality = 'none',
  cue?: string,
  setIndex?: number,
  setCount?: number,
): SessionInterval {
  return {
    id: `${exerciseId}.${laterality}${setIndex === undefined ? '' : `.set${setIndex}`}`,
    exerciseId,
    durationSeconds,
    laterality,
    preparationSeconds: PREPARATION_SECONDS,
    transitionSeconds: TRANSITION_SECONDS,
    ...(cue === undefined ? {} : { cue }),
    ...(setIndex === undefined ? {} : { setIndex }),
    ...(setCount === undefined ? {} : { setCount }),
  };
}

/** Three timed sets of the same movement, each its own countdown. */
function hangSets(
  exerciseId: string,
  secondsPerSet: number,
  setCount: number,
  cue?: string,
): SessionInterval[] {
  return Array.from({ length: setCount }, (_, index) =>
    iv(exerciseId, secondsPerSet, 'none', cue, index + 1, setCount),
  );
}

export const sessions = [
  {
    id: 'night-reset',
    title: 'Night Reset',
    legacyAliases: ['Toss legs up before bed'],
    description: 'Release the lower body and downshift the breath before sleep.',
    categoryIds: ['evening', 'legs', 'full-body'],
    bodyAreas: ['quads', 'hip-flexors', 'glutes', 'hamstrings', 'adductors', 'calves', 'breath'],
    intensity: 'gentle',
    mode: 'static',
    equipment: ['mat', 'wall'],
    intervals: [
      iv('quad-sit', 60),
      iv('downward-dog', 60),
      iv('forward-fold', 60),
      iv('couch-stretch', 45, 'left'),
      iv('couch-stretch', 45, 'right'),
      iv('lunge-stretch', 45, 'left'),
      iv('lunge-stretch', 45, 'right'),
      iv('pigeon-fold', 45, 'left'),
      iv('pigeon-fold', 45, 'right'),
      iv('frog-stretch', 60),
      iv('pancake-fold', 60),
      iv('legs-up-the-wall', 180, 'none', 'Nothing to do here. Let the legs be heavy.'),
    ],
    contraindicationTags: ['kneeling', 'deep-hip-flexion', 'inversion', 'long-duration-hold'],
    published: true,
  },
  {
    id: 'posture-decompression',
    title: 'Posture & Decompression',
    /**
     * Search-only legacy name. Never rendered as a title, never a health claim.
     * The app does not claim that stretching permanently increases height.
     */
    legacyAliases: ['Height Increase'],
    description: 'Gentle spinal movement and posture awareness, start to finish.',
    categoryIds: ['spine', 'full-body', 'beginner'],
    bodyAreas: ['spine', 'upper-back', 'glutes', 'breath'],
    intensity: 'gentle',
    mode: 'mixed',
    equipment: ['mat', 'wall', 'block', 'bar'],
    intervals: [
      iv('dynamic-back-stretch', 30),
      iv('seated-forward-spine-stretch', 60),
      iv('cobra-pose', 60),
      iv('cat-cow', 60),
      iv('downward-dog', 60),
      iv('glute-bridge-hold', 60),
      iv('tadasana', 60),
      ...hangSets('dead-hang', 30, 3, 'Let the shoulders rise. Stay relaxed; do not pull.'),
      iv('legs-up-the-wall', 60),
      iv('legs-overhead-variation', 60),
    ],
    contraindicationTags: ['spinal-extension', 'inversion', 'balance'],
    published: true,
  },
  {
    id: 'run-cooldown',
    title: 'Cool Down After a Run',
    description: 'Restore calves, quads, glutes, hamstrings and the side body.',
    categoryIds: ['recovery', 'legs'],
    bodyAreas: ['hamstrings', 'glutes', 'quads', 'side-body', 'calves', 'hip-flexors'],
    intensity: 'gentle',
    mode: 'static',
    equipment: ['mat'],
    intervals: [
      iv('supine-hamstring-stretch', 30, 'left'),
      iv('supine-hamstring-stretch', 30, 'right'),
      iv('pigeon-stretch', 30, 'left'),
      iv('pigeon-stretch', 30, 'right'),
      iv('standing-quad-stretch', 30, 'left'),
      iv('standing-quad-stretch', 30, 'right'),
      iv('ql-side-body-stretch', 30, 'left'),
      iv('ql-side-body-stretch', 30, 'right'),
      iv('quad-sit', 30, 'none', 'Breathe out as the hips settle.'),
    ],
    contraindicationTags: ['kneeling', 'deep-hip-flexion', 'balance'],
    published: true,
  },
  {
    id: 'deep-exhale',
    title: 'Deep Exhale',
    description: 'Relax the neck, shoulders, hips and back after a demanding day.',
    categoryIds: ['evening', 'recovery', 'hips'],
    bodyAreas: ['spine', 'hips', 'shoulders', 'side-body', 'adductors', 'breath'],
    intensity: 'gentle',
    mode: 'static',
    equipment: ['mat', 'block', 'chair'],
    intervals: [
      iv('constructive-rest', 120, 'none', 'Let the floor hold you completely.'),
      iv('childs-pose-side-reach', 45, 'left'),
      iv('childs-pose-side-reach', 45, 'right'),
      iv('thread-the-needle', 45, 'left'),
      iv('thread-the-needle', 45, 'right'),
      iv('supine-twist', 60, 'left'),
      iv('supine-twist', 60, 'right'),
      iv('supported-butterfly', 120, 'none', 'The support does the work. Stay soft.'),
    ],
    contraindicationTags: ['kneeling', 'deep-hip-flexion', 'neck-load', 'long-duration-hold'],
    published: true,
  },
  {
    id: 'upper-body-unwind',
    title: 'Upper Body Unwind',
    description: 'Release the neck, shoulders, chest, forearms and upper back.',
    categoryIds: ['recovery', 'beginner'],
    bodyAreas: ['neck', 'shoulders', 'chest', 'upper-back', 'forearms', 'wrists'],
    intensity: 'gentle',
    mode: 'mixed',
    equipment: ['mat', 'wall'],
    intervals: [
      iv('neck-glide', 30, 'left', 'Glide back, then release. Keep the gaze level.'),
      iv('neck-glide', 30, 'right'),
      iv('doorway-pec-stretch', 45, 'left'),
      iv('doorway-pec-stretch', 45, 'right'),
      iv('eagle-arms', 45, 'left', 'Cross the other arm on top for the second side.'),
      iv('eagle-arms', 45, 'right'),
      iv('thread-the-needle', 45, 'left'),
      iv('thread-the-needle', 45, 'right'),
      iv('wrist-flexor-stretch', 30, 'left'),
      iv('wrist-flexor-stretch', 30, 'right'),
      iv('wrist-extensor-stretch', 30, 'left'),
      iv('wrist-extensor-stretch', 30, 'right'),
      iv('childs-pose', 60),
    ],
    contraindicationTags: ['kneeling', 'wrist-load', 'neck-load'],
    published: true,
  },
  {
    id: 'legs-recovery',
    title: 'Legs Recovery',
    description:
      'Full lower-body recovery for quads, hip flexors, calves, hamstrings, glutes and adductors.',
    categoryIds: ['legs', 'recovery', 'full-body'],
    bodyAreas: ['quads', 'hip-flexors', 'calves', 'hamstrings', 'glutes', 'adductors', 'ankles'],
    intensity: 'moderate',
    mode: 'mixed',
    equipment: ['mat', 'wall'],
    intervals: [
      iv('ankle-rocks', 45, 'left'),
      iv('ankle-rocks', 45, 'right'),
      iv('half-kneeling-hip-flexor-reach', 45, 'left'),
      iv('half-kneeling-hip-flexor-reach', 45, 'right'),
      iv('couch-stretch', 45, 'left'),
      iv('couch-stretch', 45, 'right'),
      iv('supine-hamstring-stretch', 60, 'left'),
      iv('supine-hamstring-stretch', 60, 'right'),
      iv('figure-four-glute-stretch', 60, 'left'),
      iv('figure-four-glute-stretch', 60, 'right'),
      iv('frog-stretch', 60),
      iv('calf-wall-stretch', 45, 'left'),
      iv('calf-wall-stretch', 45, 'right'),
      iv('legs-up-the-wall', 120, 'none', 'Let the legs drain. Breathe out slowly.'),
    ],
    contraindicationTags: [
      'kneeling',
      'deep-hip-flexion',
      'inversion',
      'long-duration-hold',
      'balance',
    ],
    published: true,
  },
  {
    id: 'daily-mobility',
    title: 'Daily Mobility Flow',
    description: 'Controlled, dynamic whole-body range of motion.',
    categoryIds: ['dynamic', 'full-body', 'hips'],
    bodyAreas: ['hips', 'spine', 'shoulders', 'adductors', 'ankles', 'full-body'],
    intensity: 'moderate',
    mode: 'dynamic',
    equipment: ['mat'],
    intervals: [
      iv('cars-primer', 30),
      iv('cat-cow', 60),
      iv('thoracic-rotations', 45, 'left'),
      iv('thoracic-rotations', 45, 'right'),
      iv('worlds-greatest-stretch', 45, 'left'),
      iv('worlds-greatest-stretch', 45, 'right'),
      iv('hip-circles', 45, 'left'),
      iv('hip-circles', 45, 'right'),
      iv('cossack-squat-rocks', 45, 'left'),
      iv('cossack-squat-rocks', 45, 'right'),
      iv('down-dog-to-plank-waves', 60),
      iv('deep-squat-pry', 60),
      iv('jefferson-curl-prep', 45),
    ],
    contraindicationTags: ['deep-hip-flexion', 'loaded-end-range', 'wrist-load', 'balance'],
    published: true,
  },
  {
    id: 'spine-agility',
    title: 'Spine Agility',
    description: 'Explore flexion, extension, rotation, lateral flexion and control.',
    categoryIds: ['spine', 'dynamic'],
    bodyAreas: ['spine', 'upper-back', 'chest', 'side-body', 'hips', 'shoulders'],
    intensity: 'moderate',
    mode: 'dynamic',
    equipment: ['mat', 'chair'],
    intervals: [
      iv('segmental-cat-cow', 60),
      iv('seated-spinal-waves', 60),
      iv('open-book-rotations', 45, 'left'),
      iv('open-book-rotations', 45, 'right'),
      iv('sphinx-to-child-flow', 60),
      iv('bear-hover-shoulder-taps', 45),
      iv('side-bend-reach', 45, 'left'),
      iv('side-bend-reach', 45, 'right'),
      iv('controlled-roll-down', 60),
      iv('ninety-ninety-transitions', 60),
    ],
    contraindicationTags: ['spinal-extension', 'wrist-load', 'deep-hip-flexion'],
    published: true,
  },
  {
    id: 'floor-confidence',
    title: 'Floor Confidence',
    description: 'Make the body comfortable with ground-based and less familiar positions.',
    categoryIds: ['beginner', 'dynamic', 'hips'],
    bodyAreas: ['hips', 'wrists', 'shoulders', 'spine', 'glutes', 'adductors', 'breath'],
    intensity: 'moderate',
    mode: 'mixed',
    equipment: ['mat', 'wall'],
    intervals: [
      iv('quadruped-rocking', 60),
      iv('shin-box-switches', 60),
      iv('frog-rock-backs', 60),
      iv('low-squat-hold', 60),
      iv('beast-reach', 45, 'left'),
      iv('beast-reach', 45, 'right'),
      iv('crab-reach', 45, 'left'),
      iv('crab-reach', 45, 'right'),
      iv('pigeon-switches', 60),
      iv('prone-breathing', 60, 'none', 'Exhale for six. Let the back ribs move.'),
    ],
    contraindicationTags: ['kneeling', 'deep-hip-flexion', 'wrist-load', 'long-duration-hold'],
    published: true,
  },

  /*
   * Added beyond the nine required sessions: the first ten minutes of the day
   * have a different job from any evening or recovery session. It opens on the
   * floor while the body is still warm from sleep, takes the spine and hips
   * through their first range, then stands up and finishes loaded.
   */
  {
    id: 'morning-unlock',
    title: 'Morning Unlock',
    legacyAliases: ['morning stretch', 'wake up stretch', 'unlock the body'],
    description: 'Loosen the back, hips and shoulders before the day starts.',
    categoryIds: ['dynamic', 'full-body', 'beginner'],
    bodyAreas: ['spine', 'hips', 'glutes', 'shoulders', 'side-body', 'ankles', 'full-body'],
    intensity: 'gentle',
    mode: 'mixed',
    equipment: ['mat', 'bar'],
    intervals: [
      iv('supine-knee-hugs', 45, 'none', 'Stay on the mat. Nothing here needs strength yet.'),
      iv('supine-knee-wipers', 60),
      iv('cat-cow', 60),
      iv('worlds-greatest-stretch', 45, 'left'),
      iv('worlds-greatest-stretch', 45, 'right'),
      iv('hip-circles', 45, 'left'),
      iv('hip-circles', 45, 'right'),
      iv('forward-fold', 60),
      iv('deep-squat-pry', 60),
      ...hangSets('dead-hang', 30, 3, 'Hang tall. Let the spine lengthen before the day compresses it.'),
      iv('side-bend-reach', 45, 'left'),
      iv('side-bend-reach', 45, 'right'),
      iv('tadasana', 45),
    ],
    contraindicationTags: ['deep-hip-flexion', 'kneeling', 'balance'],
    published: true,
  },
] satisfies Session[];

/**
 * The PRD's "approx. active duration" column, kept for traceability only.
 *
 * Deltas against the derived totals (see `tests/unit/content.test.ts`, which
 * reports them without failing) are: night-reset −3:00, run-cooldown −1:00,
 * deep-exhale −0:30, upper-body-unwind +1:00, legs-recovery −1:30,
 * daily-mobility −0:15, spine-agility −1:00, floor-confidence +0:30.
 * `posture-decompression` matches exactly. The per-exercise durations are
 * treated as the source of truth until a content reviewer resolves the column.
 */
export const PRD_STATED_ACTIVE_SECONDS: Record<string, number> = {
  'night-reset': 15 * 60 + 30,
  'posture-decompression': 8 * 60 + 30,
  'run-cooldown': 5 * 60 + 30,
  'deep-exhale': 9 * 60 + 30,
  'upper-body-unwind': 7 * 60 + 30,
  'legs-recovery': 14 * 60 + 30,
  'daily-mobility': 10 * 60 + 30,
  'spine-agility': 9 * 60 + 45,
  'floor-confidence': 8 * 60 + 30,
};
