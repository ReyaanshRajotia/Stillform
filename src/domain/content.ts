/**
 * Content domain: the shape of every exercise, session and illustration.
 *
 * These Zod schemas are the contract. Bundled content is authored as typed
 * TypeScript in `src/content/**` and validated against these schemas in CI
 * (`tests/unit/content.test.ts`), so invalid content cannot ship.
 */
import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const lateralitySchema = z.enum(['none', 'left', 'right', 'both', 'alternating']);
export const movementModeSchema = z.enum(['static', 'dynamic', 'mixed']);
export const positionSchema = z.enum([
  'standing',
  'seated',
  'supine',
  'prone',
  'kneeling',
  'quadruped',
  'floor',
  'inverted',
]);
export const equipmentSchema = z.enum(['none', 'wall', 'chair', 'mat', 'block', 'strap', 'bar']);
export const intensitySchema = z.enum(['gentle', 'moderate']);
export const bodyAreaSchema = z.enum([
  'neck',
  'shoulders',
  'chest',
  'upper-back',
  'spine',
  'forearms',
  'wrists',
  'hips',
  'glutes',
  'hamstrings',
  'quads',
  'hip-flexors',
  'adductors',
  'calves',
  'ankles',
  'side-body',
  'breath',
  'full-body',
]);
export const contraindicationSchema = z.enum([
  'deep-hip-flexion',
  'kneeling',
  'spinal-extension',
  'inversion',
  'loaded-end-range',
  'long-duration-hold',
  'neck-load',
  'wrist-load',
  'balance',
]);

export type Laterality = z.infer<typeof lateralitySchema>;
export type MovementMode = z.infer<typeof movementModeSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Equipment = z.infer<typeof equipmentSchema>;
export type Intensity = z.infer<typeof intensitySchema>;
export type BodyArea = z.infer<typeof bodyAreaSchema>;
export type Contraindication = z.infer<typeof contraindicationSchema>;

/* -------------------------------------------------------------------------- */
/* Exercise                                                                   */
/* -------------------------------------------------------------------------- */

export const safetyNoteSchema = z.object({
  severity: z.enum(['informational', 'caution']),
  text: z.string().min(1),
  appliesTo: z.array(z.string()).optional(),
});

export const exerciseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** Search aliases, e.g. "legs up" resolves "Legs up the wall". */
  aliases: z.array(z.string().min(1)),
  mode: movementModeSchema,
  position: positionSchema,
  bodyAreas: z.array(bodyAreaSchema).min(1),
  equipment: z.array(equipmentSchema),
  /** Authoring default; a session interval may override it. */
  defaultDurationSeconds: z.number().int().positive(),
  setup: z.array(z.string().min(1)).min(1).max(3),
  sensationCue: z.string().min(1),
  breathCue: z.string().min(1).optional(),
  avoid: z.array(z.string().min(1)).min(1),
  modification: z.string().min(1).optional(),
  /** Optional: most positions carry no caution of their own. */
  safetyNotes: z.array(safetyNoteSchema).optional(),
  /** Dynamic movements carry cadence/repetition guidance alongside the timer. */
  cadence: z.string().min(1).optional(),
  illustrationId: z.string().min(1),
});

export type SafetyNote = z.infer<typeof safetyNoteSchema>;
export type Exercise = z.infer<typeof exerciseSchema>;

/* -------------------------------------------------------------------------- */
/* Session plan (+ authored session source)                                   */
/* -------------------------------------------------------------------------- */

export const sessionIntervalSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  durationSeconds: z.number().int().positive(),
  laterality: lateralitySchema,
  preparationSeconds: z.number().int().nonnegative(),
  transitionSeconds: z.number().int().nonnegative(),
  /** Optional per-interval override, e.g. "Hold the last 10 seconds deeper". */
  cue: z.string().min(1).optional(),
  /**
   * Set work (e.g. three hangs of 30 seconds) stays one authored movement but
   * becomes one run interval per set, so the countdown is never ambiguous.
   * `setIndex` is 1-based.
   */
  setIndex: z.number().int().positive().optional(),
  setCount: z.number().int().min(2).optional(),
});

export const sessionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** Historical/search-only names. Never rendered as a primary title. */
  legacyAliases: z.array(z.string().min(1)).optional(),
  description: z.string().min(1),
  categoryIds: z.array(z.string().min(1)).min(1),
  bodyAreas: z.array(bodyAreaSchema).min(1),
  intensity: intensitySchema,
  mode: movementModeSchema,
  equipment: z.array(equipmentSchema),
  intervals: z.array(sessionIntervalSchema).min(5).max(24),
  contraindicationTags: z.array(contraindicationSchema),
  published: z.boolean(),
});

export type SessionInterval = z.infer<typeof sessionIntervalSchema>;
export type Session = z.infer<typeof sessionSchema>;

export const sessionCategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  blurb: z.string().min(1),
});

export type SessionCategory = z.infer<typeof sessionCategorySchema>;

/* -------------------------------------------------------------------------- */
/* Illustration                                                               */
/* -------------------------------------------------------------------------- */

/**
 * A keyframe is intentionally compact: `root` is the pelvis anchor
 * `[x, y, rotationDegrees]` in the rig's normalized viewBox, and `j` holds only
 * the joints that *differ* from the resolved base pose. Deltas keep authored
 * specs readable and make it obvious which joint a movement actually teaches.
 */
export const jointNameSchema = z.enum([
  'head',
  'neck',
  'spineUpper',
  'spineLower',
  'pelvisTilt',
  'shoulderL',
  'shoulderR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'hipL',
  'hipR',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
]);

export type JointName = z.infer<typeof jointNameSchema>;

export const keyframeSchema = z.object({
  /** Normalized position in the loop, 0..1. */
  at: z.number().min(0).max(1),
  root: z.tuple([z.number(), z.number(), z.number()]),
  /** Only the joints that differ from neutral, which is how specs stay readable. */
  j: z.partialRecord(jointNameSchema, z.number()),
  /** Instructional overlays: movement arcs, contact marks, breath rings. */
  overlay: z
    .object({
      arc: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
      contact: z.tuple([z.number(), z.number()]).optional(),
      breath: z.boolean().optional(),
      emphasis: z.array(jointNameSchema).optional(),
    })
    .optional(),
});

export const illustrationSchema = z.object({
  id: z.string().min(1),
  /** Distinct canonical pose — must be recognisable without the title. */
  pose: z.string().min(1),
  baseFigure: z.literal('adult-neutral-v1'),
  /** Which anatomical plane the camera reads. Drives limb offset in the rig. */
  view: z.enum(['front', 'side']),
  /**
   * `ground` scenes are anchored to the floor line; `plan` scenes are viewed
   * from above and centred, because a floor line would be meaningless.
   */
  plane: z.enum(['ground', 'plan']).optional(),
  /** Furniture drawn behind the figure so the position is legible. */
  context: z
    .array(z.enum(['floor', 'mat', 'wall', 'chair', 'block', 'strap', 'bar']))
    .optional(),
  /** One- or two-keyframe static holds; 2–4 keyframes for dynamic movement. */
  keyframes: z.array(keyframeSchema).min(1).max(4),
  loop: z.enum(['hold-breath', 'ping-pong', 'one-way', 'still']),
  /** What the motion teaches; the visible difference from other poses. */
  motionNote: z.string().min(1),
  altText: z.string().min(1),
  /**
   * Asset review state. Legacy specs predate the field and are treated as
   * approved via `reviewStatusOf`; a spec authored after this field existed
   * must declare it, and a `draft` visual can never ship in published content
   * nor start a session.
   */
  reviewStatus: z.enum(['draft', 'approved']).optional(),
});

/** Legacy specs omit the field; they are approved by the fact of shipping. */
export function reviewStatusOf(spec: IllustrationSpec): 'draft' | 'approved' {
  return spec.reviewStatus ?? 'approved';
}

export type Keyframe = z.infer<typeof keyframeSchema>;
export type IllustrationSpec = z.infer<typeof illustrationSchema>;
