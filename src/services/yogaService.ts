/**
 * Yoga program orchestration.
 *
 * The domain engine (`src/domain/yoga.ts`) is pure and knows nothing about
 * storage or the player. This service is the seam: it loads and saves program
 * state, converts a day into a run for the *existing* session player, and
 * answers the questions the screens ask — what is recommended, what is
 * unlockable, and whether a day's visuals are ready.
 *
 * Nothing here decides progression. Every recommendation and every unlock comes
 * out of the engine, so there is exactly one place where the rules live and one
 * place the tests point at.
 */
import { CATALOG_VERSION, exerciseById, illustrationById } from '@/content/catalog';
import { yogaAsanaById, yogaProgramById, yogaPrograms } from '@/content/yoga';
import type { Exercise } from '@/domain/content';
import {
  asanaLockState,
  buildYogaDayPlan,
  dayByNumber,
  earnedCapabilities,
  enrollmentCheck,
  isYogaSessionId,
  recommendForCurrentState,
  recordFeedback,
  resumeFromSafetyHold,
  yogaDayActiveSeconds,
  type AsanaLockState,
  type RecordFeedbackOptions,
  type YogaAsanaNode,
  type YogaCapability,
  type YogaDay,
  type YogaDayPlan,
  type YogaFeedback,
  type YogaOutcome,
  type YogaProgram,
  type YogaProgramId,
  type YogaProgramState,
  type YogaRecommendation,
  type YogaVariant,
} from '@/domain/yoga';
import { formatDurationHuman } from '@/domain/plan';
import {
  countCompletedYogaDays,
  enrollYogaProgram,
  loadYogaProgramState,
  saveYogaProgramState,
} from '@/db/yogaRepository';

import { startRun } from './sessionRunService';

export function getProgram(programId: YogaProgramId): YogaProgram {
  const program = yogaProgramById.get(programId);
  if (!program) throw new Error(`Unknown yoga program "${programId}"`);
  return program;
}

export async function loadYogaState(programId: YogaProgramId): Promise<YogaProgramState | null> {
  return loadYogaProgramState(getProgram(programId));
}

/** Which programs the user has actually enrolled in, in enrollment order. */
export async function loadEnrollments(): Promise<
  { program: YogaProgram; state: YogaProgramState; recommendation: YogaRecommendation }[]
> {
  const results: {
    program: YogaProgram;
    state: YogaProgramState;
    recommendation: YogaRecommendation;
  }[] = [];
  for (const program of yogaPrograms) {
    const state = await loadYogaProgramState(program);
    if (!state) continue;
    results.push({ program, state, recommendation: recommendForCurrentState({ state, program, asanaById: yogaAsanaById }) });
  }
  return results;
}

export type EnrollmentAvailability = {
  allowed: boolean;
  explanation: string;
  alreadyEnrolled: boolean;
};

/**
 * The prerequisite path. A program that needs a baseline says what to do, rather
 * than leaving the user to guess why the button is disabled.
 */
export async function checkEnrollment(programId: YogaProgramId): Promise<EnrollmentAvailability> {
  const program = getProgram(programId);
  const existing = await loadYogaProgramState(program);
  if (existing) {
    return { allowed: true, explanation: 'You are enrolled in this program.', alreadyEnrolled: true };
  }

  const completed: Partial<Record<YogaProgramId, number>> = {};
  for (const other of yogaPrograms) {
    if (other.id === programId) continue;
    completed[other.id] = await countCompletedYogaDays(other.id);
  }
  const check = enrollmentCheck(program, completed);
  return { allowed: check.allowed, explanation: check.explanation, alreadyEnrolled: false };
}

export async function enroll(
  programId: YogaProgramId,
  atUtc = new Date().toISOString(),
): Promise<YogaProgramState> {
  const program = getProgram(programId);
  const state = await enrollYogaProgram(program, atUtc);
  return state;
}

export function currentRecommendation(state: YogaProgramState): YogaRecommendation {
  const program = getProgram(state.programId);
  return recommendForCurrentState({ state, program, asanaById: yogaAsanaById });
}

/**
 * The one entry point for feedback. While a safety hold is open the *only* way
 * to progress is the explicit resume path, so a caller cannot accidentally
 * clear a hold by submitting an ordinary check-in.
 */
export async function submitYogaFeedback(
  state: YogaProgramState,
  feedback: YogaFeedback,
  options: RecordFeedbackOptions & { resumeFromHold?: boolean } = {},
): Promise<YogaOutcome> {
  const program = getProgram(state.programId);
  const input = { state, program, asanaById: yogaAsanaById };
  const outcome =
    options.resumeFromHold && state.safetyHold.active
      ? resumeFromSafetyHold(input, feedback)
      : recordFeedback(input, feedback, options);
  await saveYogaProgramState(outcome.state);
  return outcome;
}

/** True when the safety hold can be released by this check-in. */
export function canResumeFromHold(state: YogaProgramState): boolean {
  return state.safetyHold.active;
}

/* -------------------------------------------------------------------------- */
/* Day presentation                                                           */
/* -------------------------------------------------------------------------- */

export type DayVisualState = 'ready' | 'pending';

export type DayReadiness = {
  dayNumber: number;
  variant: YogaVariant;
  activeSeconds: number;
  formattedDuration: string;
  visualState: DayVisualState;
  /** Asanas whose visual is not approved yet: the session cannot start. */
  pendingAsanas: string[];
  canStart: boolean;
};

/**
 * A published day may not start if any of its visuals is missing or unapproved.
 * That is the runtime half of the content rule; the validator is the build-time
 * half.
 */
export function dayReadiness(
  day: YogaDay,
  variant: YogaVariant,
  exercises: ReadonlyMap<string, Exercise> = exerciseById,
): DayReadiness {
  const plan = buildYogaDayPlan(getProgram(asanaProgramId(day)), day, variant, exercises);
  const pending = new Set<string>();
  for (const interval of plan.plan.intervals) {
    const exercise = exercises.get(interval.exerciseId);
    const node = yogaAsanaById.get(interval.exerciseId);
    if (!exercise) {
      pending.add(interval.exerciseId);
      continue;
    }
    if (!illustrationById.has(exercise.illustrationId)) pending.add(interval.exerciseId);
    if (node && (node.previewOnly || node.reviewStatus !== 'approved')) pending.add(interval.exerciseId);
  }
  const activeSeconds = yogaDayActiveSeconds(day, variant);
  return {
    dayNumber: day.dayNumber,
    variant,
    activeSeconds,
    formattedDuration: formatDurationHuman(activeSeconds),
    visualState: pending.size === 0 ? 'ready' : 'pending',
    pendingAsanas: [...pending],
    canStart: pending.size === 0,
  };
}

/**
 * A day knows its program only through its id prefix, which is how the id is
 * built. Rather than thread the program through every call site, the prefix is
 * the lookup.
 */
function asanaProgramId(day: YogaDay): YogaProgramId {
  const programId = day.id.split(':')[0] as YogaProgramId;
  if (!yogaProgramById.has(programId)) {
    throw new Error(`Day "${day.id}" does not belong to a known program`);
  }
  return programId;
}

export function buildYogaRun(
  programId: YogaProgramId,
  dayNumber: number,
  variant: YogaVariant,
  exercises: ReadonlyMap<string, Exercise> = exerciseById,
): YogaDayPlan {
  const program = getProgram(programId);
  const day = dayByNumber(program, dayNumber);
  if (!day) throw new Error(`Program "${programId}" has no day ${dayNumber}`);
  return buildYogaDayPlan(program, day, variant, exercises);
}

/**
 * Starts a Yoga day on the shipping player. The run id, the plan snapshot and
 * the interruption recovery are all the session player's — Yoga contributes
 * content, not a second timer.
 */
export async function startYogaDay(
  programId: YogaProgramId,
  dayNumber: number,
  variant: YogaVariant,
): Promise<{ runId: string; plan: YogaDayPlan }> {
  const plan = buildYogaRun(programId, dayNumber, variant);
  const runId = await startRun(plan.plan);
  return { runId, plan };
}

export { isYogaSessionId };

/** Parses `yoga:<dayId>:<variant>` back into its parts, for the player screen. */
export function parseYogaSessionId(
  sessionId: string,
): { dayId: string; variant: YogaVariant } | null {
  if (!isYogaSessionId(sessionId)) return null;
  const parts = sessionId.split(':');
  const variant = parts[parts.length - 1];
  if (variant !== 'base' && variant !== 'repeat' && variant !== 'recovery' && variant !== 'advance') {
    return null;
  }
  return { dayId: parts.slice(1, -1).join(':'), variant };
}

/* -------------------------------------------------------------------------- */
/* Asana library                                                              */
/* -------------------------------------------------------------------------- */

export type AsanaLibraryEntry = {
  exercise: Exercise;
  node: YogaAsanaNode;
  lock: AsanaLockState;
  programs: YogaProgramId[];
  /** True when the asana belongs to any program the user is enrolled in. */
  inEnrolledProgram: boolean;
};

export function asanaLibrary(
  state: YogaProgramState | null,
  exercises: ReadonlyMap<string, Exercise> = exerciseById,
): AsanaLibraryEntry[] {
  const program = state ? getProgram(state.programId) : null;
  const entries: AsanaLibraryEntry[] = [];
  for (const node of yogaAsanaById.values()) {
    const exercise = exercises.get(node.id);
    if (!exercise) continue;
    if (!node.programs.some((id) => yogaProgramById.has(id))) continue;
    entries.push({
      exercise,
      node,
      lock: state && program
        ? asanaLockState(state, program, node, yogaAsanaById)
        : {
            id: node.id,
            unlocked: node.baseline,
            reason: node.baseline
              ? node.explanationKeys.unlocked
              : 'Enrol in a program to unlock this pose.',
            canUnlockNow: false,
          },
      programs: node.programs,
      inEnrolledProgram: state ? node.programs.includes(state.programId) : false,
    });
  }
  return entries.sort((a, b) => a.node.level - b.node.level || a.exercise.title.localeCompare(b.exercise.title));
}

export function capabilitySummary(state: YogaProgramState): YogaCapability[] {
  const program = getProgram(state.programId);
  return [...earnedCapabilities(state, program, yogaAsanaById)].sort();
}

export { CATALOG_VERSION };
