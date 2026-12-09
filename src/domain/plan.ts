/**
 * Session plan building and duration math.
 *
 * A plan is the deterministic interval queue the player runs. Totals are
 * *derived from the intervals*, never hand-maintained: a side-specific movement
 * is authored as two sequential intervals, so the queue is the single source of
 * truth for the countdown, the "15 min 30 sec" card label, and history totals.
 *
 * A `RunPlan` is also the immutable snapshot persisted when a run starts, so a
 * later catalog update can never alter an in-progress session.
 */
import type {
  BodyArea,
  Contraindication,
  Exercise,
  Laterality,
  MovementMode,
  SafetyNote,
  Session,
} from './content';

/** Everything the player needs to run one interval with no catalog access. */
export type SnapshotExercise = Pick<
  Exercise,
  | 'id'
  | 'title'
  | 'mode'
  | 'position'
  | 'bodyAreas'
  | 'equipment'
  | 'setup'
  | 'sensationCue'
  | 'avoid'
  | 'illustrationId'
> & {
  breathCue?: string;
  modification?: string;
  cadence?: string;
  safetyNotes: SafetyNote[];
};

export type RunInterval = {
  /** Position in the queue; stable for the life of the run. */
  index: number;
  /** Session-interval id (unique within the session). */
  id: string;
  exerciseId: string;
  durationSeconds: number;
  laterality: Laterality;
  preparationSeconds: number;
  transitionSeconds: number;
  cue?: string;
  /** 1-based set number when a movement is repeated as timed sets. */
  setIndex?: number;
  setCount?: number;
  /** Precomputed accessible/visible label, e.g. "Pigeon fold, right side". */
  label: string;
  exercise: SnapshotExercise;
};

export type RunPlan = {
  sessionId: string;
  title: string;
  intervals: RunInterval[];
  /** Sum of interval hold durations. Excludes preparation and transitions. */
  activeSeconds: number;
  /** Sum of all preparation phases. */
  preparationSeconds: number;
  /** Sum of all transitions between intervals. */
  transitionSeconds: number;
  /** What the wall clock will actually show, start to finish. */
  wallClockSeconds: number;
};

export type BuiltSessionPlan = {
  plan: RunPlan;
  categories: string[];
  intensity: Session['intensity'];
  mode: MovementMode;
  bodyAreas: BodyArea[];
  equipment: string[];
  contraindications: Contraindication[];
  /** Aggregated, de-duplicated cautions shown in the pre-session safety sheet. */
  cautions: SafetyNote[];
};

/** Player preparation phase length before the very first interval. */
export const DEFAULT_PREPARATION_SECONDS = 3;
/** Transition buffer played between two intervals. */
export const DEFAULT_TRANSITION_SECONDS = 5;

export function snapshotExercise(exercise: Exercise): SnapshotExercise {
  return {
    id: exercise.id,
    title: exercise.title,
    mode: exercise.mode,
    position: exercise.position,
    bodyAreas: exercise.bodyAreas,
    equipment: exercise.equipment,
    setup: exercise.setup,
    sensationCue: exercise.sensationCue,
    breathCue: exercise.breathCue,
    modification: exercise.modification,
    cadence: exercise.cadence,
    avoid: exercise.avoid,
    safetyNotes: exercise.safetyNotes ?? [],
    illustrationId: exercise.illustrationId,
  };
}

const SIDE_LABEL: Record<Laterality, string> = {
  none: '',
  left: 'left side',
  right: 'right side',
  both: 'both sides',
  alternating: 'alternating sides',
};

/**
 * "Pigeon fold, right side". Exposed so the timer, the next-up card, the
 * notification body and the screen-reader announcement cannot drift apart.
 */
export function intervalLabel(
  title: string,
  laterality: Laterality,
  setIndex?: number,
  setCount?: number,
): string {
  const side = SIDE_LABEL[laterality];
  const base = side ? `${title}, ${side}` : title;
  return setIndex !== undefined && setCount !== undefined
    ? `${base}, set ${setIndex} of ${setCount}`
    : base;
}

export function hasSide(laterality: Laterality): boolean {
  return laterality === 'left' || laterality === 'right';
}

export function buildSessionPlan(
  session: Session,
  exercises: ReadonlyMap<string, Exercise>,
): BuiltSessionPlan {
  const intervals: RunInterval[] = [];
  const cautions: SafetyNote[] = [];
  const cautionKeys = new Set<string>();

  session.intervals.forEach((interval, index) => {
    const exercise = exercises.get(interval.exerciseId);
    if (!exercise) {
      throw new Error(
        `Session "${session.id}" references unknown exercise "${interval.exerciseId}"`,
      );
    }

    intervals.push({
      index,
      id: interval.id,
      exerciseId: exercise.id,
      durationSeconds: interval.durationSeconds,
      laterality: interval.laterality,
      preparationSeconds: interval.preparationSeconds,
      transitionSeconds: interval.transitionSeconds,
      cue: interval.cue,
      setIndex: interval.setIndex,
      setCount: interval.setCount,
      label: intervalLabel(
        exercise.title,
        interval.laterality,
        interval.setIndex,
        interval.setCount,
      ),
      exercise: snapshotExercise(exercise),
    });

    for (const note of exercise.safetyNotes ?? []) {
      const key = `${note.severity}:${note.text}`;
      if (!cautionKeys.has(key)) {
        cautionKeys.add(key);
        cautions.push(note);
      }
    }
  });

  const activeSeconds = intervals.reduce((sum, i) => sum + i.durationSeconds, 0);
  const preparationSeconds = intervals.reduce((sum, i) => sum + i.preparationSeconds, 0);
  // No transition after the final interval.
  const transitionSeconds = intervals
    .slice(0, Math.max(0, intervals.length - 1))
    .reduce((sum, i) => sum + i.transitionSeconds, 0);

  return {
    plan: {
      sessionId: session.id,
      title: session.title,
      intervals,
      activeSeconds,
      preparationSeconds,
      transitionSeconds,
      wallClockSeconds: activeSeconds + preparationSeconds + transitionSeconds,
    },
    categories: session.categoryIds,
    intensity: session.intensity,
    mode: session.mode,
    bodyAreas: session.bodyAreas,
    equipment: session.equipment,
    contraindications: session.contraindicationTags,
    cautions,
  };
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

/** MM:SS, minutes zero-padded, e.g. 185 → "03:05". */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Screen-reader friendly countdown, e.g. "3 minutes 5 seconds remaining". */
export function formatClockSpoken(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  const parts: string[] = [];
  if (minutes > 0) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  if (seconds > 0 || minutes === 0) parts.push(`${seconds} second${seconds === 1 ? '' : 's'}`);
  return parts.join(' ');
}

/** Card label, e.g. 750 → "12 min 30 sec". Under a minute omits the minutes. */
export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (minutes === 0) return `${seconds} sec`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} sec`;
}

/** Total seconds of an authored session, before preparation/transitions. */
export function sessionActiveSeconds(session: Session): number {
  return session.intervals.reduce((sum, i) => sum + i.durationSeconds, 0);
}

export function sessionWallClockSeconds(session: Session): number {
  return session.intervals.reduce(
    (sum, i) => sum + i.durationSeconds + i.preparationSeconds + i.transitionSeconds,
    0,
  );
}
