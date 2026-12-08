/**
 * The bundled Yoga catalog.
 *
 * Assembled here so the rest of the app has one import: the programs, the asana
 * graph, and the two exercise lookups (shipping catalog, and the same map with
 * the preview-only asanas added for the library screen).
 *
 * A Yoga day is not a `Session` in the stretching catalog. It is converted into
 * one at play time by `buildYogaDayPlan`, which means the shipping timer,
 * interval queue, safety sheet and history are reused rather than duplicated —
 * and it also means the stretching validator's 4–20 minute / 5–12 movement
 * bounds never get applied to a Yoga day, which has its own bounds in
 * `validateYoga.ts`.
 */
import type { Exercise } from '@/domain/content';
import type { YogaProgram, YogaProgramId } from '@/domain/yoga';

import { balanceDays } from './balance';
import { foundationsDays } from './foundations';
import { mobilityDays } from './mobility';
import { yogaAsanaGraph, yogaAsanaById } from './asanas';
import { yogaPreviewExercises } from '../yogaPreview';

export { yogaAsanaGraph, yogaAsanaById } from './asanas';
export { yogaPreviewExercises } from '../yogaPreview';

/** The five asanas every program can use on its first day. */
const SHARED_BASELINE = [
  'tadasana',
  'cat-cow',
  'yoga-easy-pose',
  'supine-knee-hugs',
  'constructive-rest',
] as const;

export const yogaPrograms: readonly YogaProgram[] = [
  {
    id: 'yoga-foundations-30',
    title: 'Foundations',
    subtitle: 'Steady & Clear',
    focus: 'Breath, basic standing poses, gentle spinal movement, supported balance and simple flows.',
    audience: 'Beginners and people returning to practice after a break.',
    days: foundationsDays,
    baselineAsanaIds: [...SHARED_BASELINE],
    baselineCapabilities: ['breath-basics'],
    equipment: ['mat'],
    reviewStatus: 'approved',
  },
  {
    id: 'yoga-mobility-30',
    title: 'Mobility',
    subtitle: 'Hips & Spine',
    focus: 'Controlled hip and spinal range, floor comfort, rotation and gentle supported holds.',
    audience: 'Anyone who wants more usable range without intensity.',
    days: mobilityDays,
    baselineAsanaIds: [...SHARED_BASELINE],
    baselineCapabilities: ['floor-comfort', 'breath-basics'],
    equipment: ['mat', 'block'],
    reviewStatus: 'approved',
  },
  {
    id: 'yoga-balance-30',
    title: 'Balance',
    subtitle: 'Strength & Ease',
    focus: 'Balance, controlled standing strength, plank preparation, bridge work and supported transitions.',
    audience: 'People with a foundations baseline who want to build strength slowly.',
    days: balanceDays,
    baselineAsanaIds: [...SHARED_BASELINE],
    baselineCapabilities: ['breath-basics', 'standing-basics'],
    /**
     * The prerequisite is a *baseline*, not a gate for its own sake: the balance
     * program loads the wrists, shoulders and trunk, and the app says what to do
     * to be ready rather than simply refusing.
     */
    requiresCompletionOf: {
      programId: 'yoga-foundations-30',
      minCompletedDays: 18,
      pathExplanation:
        'Balance builds on standing strength and trunk control. Finish at least 18 days of Foundations first, or work through the beginner-safe path: Days 1–14 of Foundations with a chair or wall within reach. Nothing here is out of reach — it just needs the groundwork.',
    },
    equipment: ['mat', 'block'],
    reviewStatus: 'approved',
  },
];

export const yogaProgramById: ReadonlyMap<YogaProgramId, YogaProgram> = new Map(
  yogaPrograms.map((program) => [program.id, program]),
);

export function getYogaProgram(programId: YogaProgramId): YogaProgram {
  const program = yogaProgramById.get(programId);
  if (!program) throw new Error(`Unknown yoga program "${programId}"`);
  return program;
}

/** Asana ids that appear in at least one authored day, across all programs. */
export const yogaUsedAsanaIds: readonly string[] = [
  ...new Set(yogaPrograms.flatMap((program) => program.days.flatMap((day) => day.requiredAsanaIds))),
].sort();

export const yogaUnlockableAsanaIds: readonly string[] = [
  ...new Set(yogaPrograms.flatMap((program) => program.days.flatMap((day) => day.unlockCandidateIds))),
].sort();

/**
 * Exercise lookup for Yoga: the shipping catalog plus the preview-only entries.
 * Preview entries are only ever read for display; the validator refuses to let
 * a published day reference one.
 */
export function yogaExerciseById(catalog: ReadonlyMap<string, Exercise>): ReadonlyMap<string, Exercise> {
  const merged = new Map(catalog);
  for (const exercise of yogaPreviewExercises) merged.set(exercise.id, exercise);
  return merged;
}
