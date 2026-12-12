/**
 * Workout plans.
 *
 * A workout is authored as blocks of steps with rounds and rests, then expanded
 * into the same `RunPlan` the player and history already understand. Durations
 * are derived from the steps — the plan never carries a hand-written total.
 *
 * Rest is a real interval rather than a hidden gap: the countdown, the label and
 * the spoken cue all make the rest explicit, which is what makes a work/rest
 * circuit readable while it is running.
 */
import type {
  Equipment,
  Exercise,
  Intensity,
  Laterality,
} from './content';
import {
  intervalLabel,
  snapshotExercise,
  type RunInterval,
  type RunPlan,
  type SnapshotExercise,
} from './plan';

export type WorkoutStep = {
  exerciseId: string;
  seconds: number;
  laterality?: Laterality;
  cue?: string;
};

export type WorkoutBlock = {
  id: string;
  /** "Warm-up", "Main circuit", "Finisher", "Cooldown". */
  title: string;
  /** One line describing the block's format, shown on the overview. */
  format: string;
  steps: WorkoutStep[];
  /** How many times the step list repeats. Defaults to 1. */
  rounds?: number;
  /** Rest after every step. Defaults to none. */
  restSeconds?: number;
  /** Extra rest between rounds (not after the final round). */
  roundRestSeconds?: number;
};

export type WorkoutPlan = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  intensity: Intensity;
  equipment: Equipment[];
  blocks: WorkoutBlock[];
  /** True for plans the user configures before starting. */
  custom?: boolean;
};

/** A resting interval is a real place in the queue, with its own pose. */
const REST_EXERCISE: SnapshotExercise = {
  id: 'workout-rest',
  title: 'Rest',
  mode: 'static',
  position: 'standing',
  bodyAreas: ['breath'],
  equipment: ['none'],
  setup: ['Stand tall or keep walking gently on the spot.', 'Breathe in through the nose and out slowly.'],
  sensationCue: 'The breathing settles and the effort fades before the next set.',
  breathCue: 'Slow nasal breathing.',
  avoid: ['Standing completely still and stiffening up'],
  modification: 'Walk slowly on the spot if standing still is uncomfortable.',
  safetyNotes: [],
  illustrationId: 'ill.tadasana',
};

/** Player preparation before the very first interval. */
export const WORKOUT_PREPARATION_SECONDS = 5;

/** Skips builder limits, shared by the setup screen and the plan builder. */
export const SKIPPING_LIMITS = {
  workSeconds: { min: 10, max: 180, step: 5, default: 40 },
  restSeconds: { min: 0, max: 120, step: 5, default: 20 },
  rounds: { min: 1, max: 30, step: 1, default: 8 },
} as const;

export type SkippingSettings = {
  workSeconds: number;
  restSeconds: number;
  rounds: number;
};

export const DEFAULT_SKIPPING: SkippingSettings = {
  workSeconds: SKIPPING_LIMITS.workSeconds.default,
  restSeconds: SKIPPING_LIMITS.restSeconds.default,
  rounds: SKIPPING_LIMITS.rounds.default,
};

type Phase =
  | { kind: 'work'; id: string; exercise: SnapshotExercise; seconds: number; laterality: Laterality; cue?: string }
  | { kind: 'rest'; id: string; seconds: number; cue?: string };

function workPhase(step: WorkoutStep, id: string, exercise: Exercise): Phase {
  return {
    kind: 'work',
    id,
    exercise: snapshotExercise(exercise),
    seconds: step.seconds,
    laterality: step.laterality ?? 'none',
    cue: step.cue,
  };
}

function restPhase(seconds: number, id: string, cue?: string): Phase {
  return { kind: 'rest', id, seconds, cue };
}

function phasesToPlan(
  workout: Pick<WorkoutPlan, 'id' | 'title'>,
  phases: Phase[],
): RunPlan {
  // A rest is never the last thing in a session: it is recovery for what comes
  // next, and a trailing countdown of nothing is noise.
  while (phases.length > 0 && phases[phases.length - 1]!.kind === 'rest') {
    phases.pop();
  }

  const intervals: RunInterval[] = phases.map((phase, index) => {
    const preparationSeconds = index === 0 ? WORKOUT_PREPARATION_SECONDS : 0;
    if (phase.kind === 'work') {
      return {
        index,
        id: phase.id,
        exerciseId: phase.exercise.id,
        durationSeconds: phase.seconds,
        laterality: phase.laterality,
        preparationSeconds,
        transitionSeconds: 0,
        ...(phase.cue === undefined ? {} : { cue: phase.cue }),
        label: intervalLabel(phase.exercise.title, phase.laterality),
        exercise: phase.exercise,
      };
    }
    return {
      index,
      id: phase.id,
      exerciseId: REST_EXERCISE.id,
      durationSeconds: phase.seconds,
      laterality: 'none',
      preparationSeconds,
      transitionSeconds: 0,
      ...(phase.cue === undefined ? {} : { cue: phase.cue }),
      label: 'Rest',
      exercise: REST_EXERCISE,
    };
  });

  const activeSeconds = intervals.reduce((sum, interval) => sum + interval.durationSeconds, 0);
  const preparationSeconds = intervals.reduce((sum, interval) => sum + interval.preparationSeconds, 0);

  return {
    sessionId: workout.id,
    title: workout.title,
    intervals,
    activeSeconds,
    preparationSeconds,
    transitionSeconds: 0,
    wallClockSeconds: activeSeconds + preparationSeconds,
  };
}

/** Expands an authored workout into the interval queue the player runs. */
export function buildWorkoutPlan(
  workout: WorkoutPlan,
  exercises: ReadonlyMap<string, Exercise>,
): RunPlan {
  const phases: Phase[] = [];

  for (const block of workout.blocks) {
    const rounds = Math.max(1, block.rounds ?? 1);
    for (let round = 1; round <= rounds; round += 1) {
      block.steps.forEach((step, stepIndex) => {
        const exercise = exercises.get(step.exerciseId);
        if (!exercise) {
          throw new Error(
            `Workout "${workout.id}" block "${block.id}" references unknown exercise "${step.exerciseId}"`,
          );
        }
        const workId = `${block.id}.r${round}.s${stepIndex}`;
        phases.push(workPhase(step, workId, exercise));
        if ((block.restSeconds ?? 0) > 0) {
          phases.push(
            restPhase(
              block.restSeconds!,
              `${workId}.rest`,
              round < rounds || stepIndex < block.steps.length - 1
                ? 'Breathe, then the next set begins.'
                : undefined,
            ),
          );
        }
      });
      if ((block.roundRestSeconds ?? 0) > 0 && round < rounds) {
        phases.push(
          restPhase(
            block.roundRestSeconds!,
            `${block.id}.round${round}.rest`,
            `Round ${round + 1} of ${rounds} next.`,
          ),
        );
      }
    }
  }

  return phasesToPlan(workout, phases);
}

/** Builds the user's skipping session from the times they chose on the setup screen. */
export function buildSkippingPlan(
  settings: SkippingSettings,
  exercises: ReadonlyMap<string, Exercise>,
  workout: Pick<WorkoutPlan, 'id' | 'title'> = { id: 'skipping-custom', title: 'Skipping' },
): RunPlan {
  const exercise = exercises.get('skipping');
  if (!exercise) throw new Error('Skipping exercise is missing from the catalog');

  const rounds = Math.max(1, Math.round(settings.rounds));
  const phases: Phase[] = [];
  for (let round = 1; round <= rounds; round += 1) {
    phases.push(
      workPhase(
        { exerciseId: 'skipping', seconds: Math.max(1, Math.round(settings.workSeconds)) },
        `skip.r${round}`,
        exercise,
      ),
    );
    if (settings.restSeconds > 0) {
      phases.push(
        restPhase(
          Math.round(settings.restSeconds),
          `skip.r${round}.rest`,
          round < rounds ? `Set ${round + 1} of ${rounds} next.` : undefined,
        ),
      );
    }
  }

  return phasesToPlan(workout, phases);
}

/** Total wall-clock seconds the authored plan will take, without starting it. */
export function workoutSeconds(
  workout: WorkoutPlan,
  exercises: ReadonlyMap<string, Exercise>,
): number {
  return buildWorkoutPlan(workout, exercises).wallClockSeconds;
}

export function skippingSeconds(settings: SkippingSettings): number {
  const work = settings.rounds * settings.workSeconds;
  // No rest after the final set.
  const rest = Math.max(0, settings.rounds - 1) * settings.restSeconds;
  return work + rest + WORKOUT_PREPARATION_SECONDS;
}
