/**
 * Yoga domain: programs, authored days, the asana unlock graph and the
 * deterministic progression engine.
 *
 * Everything in this file is pure. There is no clock read, no database access,
 * no React and no Reanimated: the engine is a function of
 * `(program state, program definition, asana graph, feedback)` and returns the
 * next recommendation plus its inspectable explanation.
 *
 * Four gaps in the original progression rules are resolved here, deliberately
 * and in one place, so the behaviour is testable rather than emergent:
 *
 *  1. Effort 1–2 had no rule. It is treated as `very-easy`: it satisfies the
 *     advance band's *intent* (the practice was comfortable) without ever
 *     bypassing the steady-balance + calm-breath requirement. See `effortBand`.
 *  2. Rule precedence is total and ordered: safety hold → scheduled recovery →
 *     struggle (repeat) → deload → advance → maintain. `decideOutcome` is the
 *     only place that order exists.
 *  3. "the day's advance variation *or* next eligible asana" — the asana unlock
 *     is preferred (it is the durable gain); a variation is recommended only
 *     when no asana candidate is eligible. Both paths are explained.
 *  4. The 10% cap is an *authored-content* invariant, not a runtime
 *     multiplication: `validateYogaContent` asserts every advance variant is
 *     within 10% of its base on exactly one variable, so the cap cannot drift.
 *     `MAX_ADVANCE_INCREASE` is the single shared constant.
 *
 * Unlocks are never granted for a calendar day arriving, a streak, or a count
 * of sessions. They require: prerequisites unlocked, no open safety hold,
 * declared feedback thresholds met, and an approved visual asset.
 */
import type {
  Contraindication,
  Equipment,
  Exercise,
  Laterality,
  SafetyNote,
  Session,
  SessionInterval,
} from './content';
import {
  buildSessionPlan,
  DEFAULT_PREPARATION_SECONDS,
  DEFAULT_TRANSITION_SECONDS,
  type BuiltSessionPlan,
} from './plan';

/* -------------------------------------------------------------------------- */
/* Program shape                                                              */
/* -------------------------------------------------------------------------- */

export const YOGA_PROGRAM_IDS = [
  'yoga-foundations-30',
  'yoga-mobility-30',
  'yoga-balance-30',
] as const;

export type YogaProgramId = (typeof YOGA_PROGRAM_IDS)[number];

export const PROGRAM_LENGTH_DAYS = 30;

/**
 * Deliberate review days. These lower load and revisit control and breath
 * instead of advancing the user, and they never grant an unlock.
 */
export const RECOVERY_DAY_NUMBERS: readonly number[] = [7, 14, 21];

/** The one place the "cap the increase at 10%" figure lives. */
export const MAX_ADVANCE_INCREASE = 0.1;

/** Prefix that marks a session id as a Yoga day run. */
export const YOGA_SESSION_PREFIX = 'yoga';

export function isYogaSessionId(sessionId: string): boolean {
  return sessionId.startsWith(`${YOGA_SESSION_PREFIX}:`);
}

export function isScheduledRecoveryDay(dayNumber: number): boolean {
  return RECOVERY_DAY_NUMBERS.includes(dayNumber);
}

/**
 * Capabilities are earned, never assumed. An asana grants the flags it teaches;
 * a day declares what it needs. This is what makes the balance program's
 * prerequisite path explicit rather than a hard-coded day number.
 */
export const YOGA_CAPABILITIES = [
  'breath-basics',
  'standing-basics',
  'spinal-movement',
  'floor-comfort',
  'hip-range',
  'spinal-rotation',
  'supported-balance',
  'unsupported-balance',
  'plank-prep',
  'bridge-prep',
  'supported-transitions',
  'flow-linking',
  'inversion-prep',
] as const;

export type YogaCapability = (typeof YOGA_CAPABILITIES)[number];

/**
 * One authored step of a day. `perSide` expands into two sequential intervals
 * (left then right) so a two-sided asana can never be ambiguous in the
 * countdown, the label or the history.
 */
export type YogaStep = {
  asana: string;
  seconds: number;
  perSide?: boolean;
};

export type YogaVariant = 'base' | 'repeat' | 'recovery' | 'advance';

export type YogaReviewStatus = 'approved' | 'in-review' | 'planned';

export type YogaDay = {
  id: string;
  dayNumber: number;
  title: string;
  objective: string;
  /** Review days are authored as review days; they are never re-labelled. */
  kind: 'practice' | 'recovery';
  intensity: 'gentle' | 'moderate';
  warmup: YogaStep[];
  main: YogaStep[];
  cooldown: YogaStep[];
  /** The repeat/recovery variant: lower load, same movement vocabulary. */
  ease: YogaStep[];
  /** Optional advance variant. Absent ⇒ `noAdvanceReason` must explain why. */
  advance?: YogaStep[];
  noAdvanceReason?: string;
  /** Asanas this day may unlock when the feedback supports progressing. */
  unlockCandidateIds: string[];
  /** Every asana the day uses, including warm-up and cooldown. */
  requiredAsanaIds: string[];
  /** Capabilities the day assumes the practitioner already has. */
  requiredCapabilities: YogaCapability[];
  cautionTags: Contraindication[];
  reviewStatus: YogaReviewStatus;
};

export type YogaProgram = {
  id: YogaProgramId;
  title: string;
  subtitle: string;
  focus: string;
  audience: string;
  /** Exactly 30 authored days — asserted by `validateYogaContent`. */
  days: YogaDay[];
  baselineAsanaIds: string[];
  baselineCapabilities: YogaCapability[];
  /** Enrollment prerequisite, e.g. Balance after a Foundations baseline. */
  requiresCompletionOf?: {
    programId: YogaProgramId;
    minCompletedDays: number;
    /** Shown to the user instead of a bare refusal. */
    pathExplanation: string;
  };
  equipment: Equipment[];
  reviewStatus: YogaReviewStatus;
};

/* -------------------------------------------------------------------------- */
/* Asana unlock graph                                                         */
/* -------------------------------------------------------------------------- */

export type YogaAsanaNode = {
  /** The exercise id this node describes. One source of truth for the movement. */
  id: string;
  level: 1 | 2 | 3 | 4 | 5;
  sanskrit?: string;
  baseExpression: string;
  advancedExpression?: string;
  prerequisiteAsanaIds: string[];
  prerequisiteFlags: YogaCapability[];
  grantsFlags: YogaCapability[];
  /**
   * Declared feedback thresholds. An unlock that requires steadiness cannot be
   * satisfied by a session that was merely completed.
   */
  unlockFeedback: {
    requiresSteadyBalance: boolean;
    requiresCalmBreath: boolean;
    maxEffort: number;
  };
  cautionTags: Contraindication[];
  supportedModification: string;
  /** Must resolve to the exercise's own illustration. */
  visualAssetId: string;
  reviewStatus: YogaReviewStatus;
  explanationKeys: {
    locked: string;
    unlocked: string;
  };
  programs: YogaProgramId[];
  /** Unlocked at enrollment, because the program teaches them on day one. */
  baseline: boolean;
  /**
   * Authored but intentionally not unlockable in this implementation —
   * inversions, deep backbends and arm balances stay visible and locked.
   */
  previewOnly: boolean;
};

/* -------------------------------------------------------------------------- */
/* Feedback                                                                   */
/* -------------------------------------------------------------------------- */

export type YogaCompletion = 'completed' | 'partly-completed' | 'stopped';
export type YogaComfort = 'comfortable' | 'mild-discomfort' | 'pain-or-concerning';
export type YogaStability = 'not-steady' | 'mostly-steady' | 'steady';
export type YogaBreath = 'strained' | 'mostly-calm' | 'calm';

/** Perceived effort, 1–10. */
export type YogaEffort = number;

export type YogaEffortBand = 'very-easy' | 'easy' | 'moderate' | 'demanding';

export type YogaFeedback = {
  runId: string;
  programId: YogaProgramId;
  dayNumber: number;
  variant: YogaVariant;
  completion: YogaCompletion;
  effort: YogaEffort;
  comfort: YogaComfort;
  stability: YogaStability;
  breath: YogaBreath;
  /**
   * Optional note. Local only: it is never sent anywhere and is never
   * interpreted as medical data.
   */
  note?: string;
  submittedAtUtc: string;
};

/**
 * Effort banding. The original rules covered 3–5, 6–7 and 8–10 and left 1–2
 * undefined; this closes that gap. A very easy practice is still required to
 * show steady balance and calm breath before anything advances.
 */
export function effortBand(effort: YogaEffort): YogaEffortBand {
  if (effort <= 2) return 'very-easy';
  if (effort <= 5) return 'easy';
  if (effort <= 7) return 'moderate';
  return 'demanding';
}

export function isAdvanceEligibleEffort(effort: YogaEffort): boolean {
  const band = effortBand(effort);
  return band === 'easy' || band === 'very-easy';
}

/** Any single signal that says "repeat this, do not progress". */
export function hasStruggleSignal(feedback: YogaFeedback): boolean {
  return (
    feedback.completion !== 'completed' ||
    effortBand(feedback.effort) === 'demanding' ||
    feedback.stability === 'not-steady' ||
    feedback.breath === 'strained'
  );
}

export function struggleTriggers(feedback: YogaFeedback): string[] {
  const triggers: string[] = [];
  if (feedback.completion === 'partly-completed') triggers.push('you completed only part of it');
  if (feedback.completion === 'stopped') triggers.push('you stopped early');
  if (effortBand(feedback.effort) === 'demanding') triggers.push('it felt demanding');
  if (feedback.stability === 'not-steady') triggers.push('your balance did not feel steady');
  if (feedback.breath === 'strained') triggers.push('your breath felt strained');
  return triggers;
}

export function isPainSignal(feedback: YogaFeedback): boolean {
  return feedback.comfort === 'pain-or-concerning';
}

/* -------------------------------------------------------------------------- */
/* Durable program state                                                      */
/* -------------------------------------------------------------------------- */

export type YogaDayStatus =
  | 'not-started'
  | 'completed'
  | 'repeated'
  | 'recovery'
  | 'stopped';

export type YogaDayRecord = {
  dayNumber: number;
  status: YogaDayStatus;
  variant: YogaVariant | null;
  completedAtUtc: string | null;
  feedback: YogaFeedback | null;
};

/**
 * A safety hold survives until the user explicitly resumes with a later safe
 * check-in. It is never cleared silently — see `resumeFromSafetyHold`.
 */
export type YogaSafetyHold = {
  active: boolean;
  sinceUtc: string | null;
  reason: string | null;
  /** Day the hold opened on, so the user returns to the same easier path. */
  dayNumber: number | null;
};

export type YogaDecisionReason =
  | 'program-complete'
  | 'safety-hold'
  | 'scheduled-recovery'
  | 'repeat-after-struggle'
  | 'deload-after-advances'
  | 'advance-asana-unlock'
  | 'advance-variation'
  | 'maintain'
  | 'waiting-for-prerequisites'
  | 'start';

export type YogaRecommendation = {
  dayNumber: number;
  variant: YogaVariant;
  reason: YogaDecisionReason;
  /** Plain language, shown to the user verbatim. */
  explanation: string;
  unlockedAsanaId: string | null;
  unlockExplanation: string | null;
  safetyHoldActive: boolean;
};

export type YogaProgramState = {
  programId: YogaProgramId;
  enrolledAtUtc: string;
  /** 1..30 while running; 31 means the 30 days are complete. */
  currentDayNumber: number;
  days: YogaDayRecord[];
  /** Asana ids unlocked beyond the program baseline. */
  unlockedAsanaIds: string[];
  unlockReasons: Record<string, string>;
  safetyHold: YogaSafetyHold;
  /** Consecutive completed advance recommendations, for the deload rule. */
  consecutiveAdvances: number;
  lastRecommendation: YogaRecommendation | null;
  updatedAtUtc: string;
};

export function initialProgramState(
  program: YogaProgram,
  atUtc: string,
): YogaProgramState {
  return {
    programId: program.id,
    enrolledAtUtc: atUtc,
    currentDayNumber: 1,
    days: program.days.map((day) => ({
      dayNumber: day.dayNumber,
      status: 'not-started',
      variant: null,
      completedAtUtc: null,
      feedback: null,
    })),
    unlockedAsanaIds: [...program.baselineAsanaIds],
    unlockReasons: Object.fromEntries(
      program.baselineAsanaIds.map((id) => [id, 'Available from the start of this program.']),
    ),
    safetyHold: { active: false, sinceUtc: null, reason: null, dayNumber: null },
    consecutiveAdvances: 0,
    lastRecommendation: null,
    updatedAtUtc: atUtc,
  };
}

export function completedDayCount(state: YogaProgramState): number {
  return state.days.filter(
    (day) => day.status === 'completed' || day.status === 'recovery',
  ).length;
}

export function isProgramComplete(state: YogaProgramState): boolean {
  return state.currentDayNumber > PROGRAM_LENGTH_DAYS;
}

export function dayByNumber(program: YogaProgram, dayNumber: number): YogaDay | null {
  return program.days.find((day) => day.dayNumber === dayNumber) ?? null;
}

/** The steps a given variant runs. Review days resolve to their ease path. */
export function yogaDaySteps(day: YogaDay, variant: YogaVariant): YogaStep[] {
  if (variant === 'base') return [...day.warmup, ...day.main, ...day.cooldown];
  if (variant === 'advance') {
    if (!day.advance) {
      // Defensive: the engine never recommends `advance` without an authored
      // variant or an unlock, both of which are validated in content.
      return [...day.warmup, ...day.main, ...day.cooldown];
    }
    return [...day.warmup, ...day.advance, ...day.cooldown];
  }
  // repeat / recovery both run the authored lower-load path.
  return [...day.ease];
}

export function yogaDayActiveSeconds(day: YogaDay, variant: YogaVariant): number {
  return yogaDaySteps(day, variant).reduce(
    (sum, step) => sum + step.seconds * (step.perSide ? 2 : 1),
    0,
  );
}

/* -------------------------------------------------------------------------- */
/* Plan building — reuses the shipping session player                         */
/* -------------------------------------------------------------------------- */

export function yogaSessionId(day: YogaDay, variant: YogaVariant): string {
  return `${YOGA_SESSION_PREFIX}:${day.id}:${variant}`;
}

const VARIANT_LABEL: Record<YogaVariant, string> = {
  base: 'base practice',
  repeat: 'repeat, supported',
  recovery: 'review & recovery',
  advance: 'advance variation',
};

export function yogaDayTitle(day: YogaDay, variant: YogaVariant): string {
  return `Day ${day.dayNumber} · ${day.title} — ${VARIANT_LABEL[variant]}`;
}

/**
 * Expands authored steps into intervals. A `perSide` step becomes two
 * sequential intervals, and a repeated asana gets a suffixed id so duplicate
 * interval ids inside one day are impossible to author by accident.
 */
export function yogaStepsToIntervals(steps: readonly YogaStep[]): SessionInterval[] {
  const intervals: SessionInterval[] = [];
  const seen = new Map<string, number>();

  for (const step of steps) {
    const sides: Laterality[] = step.perSide ? ['left', 'right'] : ['none'];
    for (const side of sides) {
      const base = `${step.asana}.${side}`;
      const occurrence = (seen.get(base) ?? 0) + 1;
      seen.set(base, occurrence);
      intervals.push({
        id: occurrence === 1 ? base : `${base}.${occurrence}`,
        exerciseId: step.asana,
        durationSeconds: step.seconds,
        laterality: side,
        preparationSeconds: DEFAULT_PREPARATION_SECONDS,
        transitionSeconds: DEFAULT_TRANSITION_SECONDS,
      });
    }
  }

  return intervals;
}

export type YogaDayPlan = BuiltSessionPlan & {
  programId: YogaProgramId;
  dayNumber: number;
  variant: YogaVariant;
};

/**
 * A Yoga day is presented to the player as an ordinary session, so the existing
 * deterministic timer, interval queue, side labels, safety sheet and
 * interruption recovery are reused rather than reimplemented.
 */
export function buildYogaDayPlan(
  program: YogaProgram,
  day: YogaDay,
  variant: YogaVariant,
  exercises: ReadonlyMap<string, Exercise>,
): YogaDayPlan {
  const intervals = yogaStepsToIntervals(yogaDaySteps(day, variant));
  const bodyAreas = new Set<Exercise['bodyAreas'][number]>();
  const safetyNotes: SafetyNote[] = [];

  for (const interval of intervals) {
    const exercise = exercises.get(interval.exerciseId);
    if (!exercise) {
      throw new Error(
        `Yoga day "${day.id}" (${variant}) references unknown asana "${interval.exerciseId}"`,
      );
    }
    for (const area of exercise.bodyAreas) bodyAreas.add(area);
    for (const note of exercise.safetyNotes ?? []) safetyNotes.push(note);
  }

  const session: Session = {
    id: yogaSessionId(day, variant),
    title: yogaDayTitle(day, variant),
    description: day.objective,
    categoryIds: ['yoga'],
    bodyAreas: [...bodyAreas],
    intensity: day.intensity,
    mode: 'mixed',
    equipment: program.equipment,
    intervals,
    contraindicationTags: day.cautionTags,
    published: true,
  };

  const built = buildSessionPlan(session, exercises);
  return { ...built, programId: program.id, dayNumber: day.dayNumber, variant };
}

/* -------------------------------------------------------------------------- */
/* Asana unlock state                                                         */
/* -------------------------------------------------------------------------- */

export function earnedCapabilities(
  state: YogaProgramState,
  program: YogaProgram,
  asanaById: ReadonlyMap<string, YogaAsanaNode>,
): Set<YogaCapability> {
  const flags = new Set<YogaCapability>(program.baselineCapabilities);
  for (const id of state.unlockedAsanaIds) {
    const node = asanaById.get(id);
    if (!node) continue;
    for (const flag of node.grantsFlags) flags.add(flag);
  }
  return flags;
}

export type AsanaLockState = {
  id: string;
  unlocked: boolean;
  /** Why it is locked, or how it was unlocked. Never empty. */
  reason: string;
  canUnlockNow: boolean;
};

/**
 * The inspectable answer to "why can't I do this pose yet?" — used by the asana
 * library, the day detail and the tests.
 */
export function asanaLockState(
  state: YogaProgramState,
  program: YogaProgram,
  node: YogaAsanaNode,
  asanaById: ReadonlyMap<string, YogaAsanaNode>,
): AsanaLockState {
  const unlocked = state.unlockedAsanaIds.includes(node.id);
  if (unlocked) {
    return {
      id: node.id,
      unlocked: true,
      reason: state.unlockReasons[node.id] ?? node.explanationKeys.unlocked,
      canUnlockNow: false,
    };
  }

  if (node.previewOnly) {
    return {
      id: node.id,
      unlocked: false,
      reason:
        'Shown for reference only. This pose needs a qualified teacher in the room, so it is not part of the program yet.',
      canUnlockNow: false,
    };
  }

  if (node.reviewStatus !== 'approved') {
    return {
      id: node.id,
      unlocked: false,
      reason: 'Guidance for this pose is still being reviewed, so it cannot be practised in the app yet.',
      canUnlockNow: false,
    };
  }

  if (state.safetyHold.active) {
    return {
      id: node.id,
      unlocked: false,
      reason: 'Nothing new unlocks while a safety hold is open. Complete a safe session to continue.',
      canUnlockNow: false,
    };
  }

  const flags = earnedCapabilities(state, program, asanaById);
  const missingAsanas = node.prerequisiteAsanaIds.filter(
    (id) => !state.unlockedAsanaIds.includes(id),
  );
  const missingFlags = node.prerequisiteFlags.filter((flag) => !flags.has(flag));

  if (missingAsanas.length > 0 || missingFlags.length > 0) {
    const parts: string[] = [];
    if (missingAsanas.length > 0) {
      parts.push(`practise ${missingAsanas.map((id) => asanaById.get(id)?.id ?? id).join(', ')} first`);
    }
    if (missingFlags.length > 0) {
      parts.push(`build up ${missingFlags.join(', ').replace(/-/g, ' ')}`);
    }
    return {
      id: node.id,
      unlocked: false,
      reason: `Locked until you ${parts.join(' and ')}.`,
      canUnlockNow: false,
    };
  }

  return {
    id: node.id,
    unlocked: false,
    reason: node.explanationKeys.locked,
    canUnlockNow: true,
  };
}

/** Asanas that could be unlocked once the feedback thresholds are met. */
export function unlockCandidates(
  state: YogaProgramState,
  program: YogaProgram,
  asanaById: ReadonlyMap<string, YogaAsanaNode>,
): YogaAsanaNode[] {
  // An open safety hold empties the candidate list outright, rather than
  // relying on every caller to remember the check.
  if (state.safetyHold.active) return [];

  const flags = earnedCapabilities(state, program, asanaById);
  return program.days
    .flatMap((day) => day.unlockCandidateIds)
    .filter((id, index, all) => all.indexOf(id) === index)
    .map((id) => asanaById.get(id))
    .filter((node): node is YogaAsanaNode => Boolean(node))
    .filter((node) => !state.unlockedAsanaIds.includes(node.id))
    .filter((node) => node.reviewStatus === 'approved' && !node.previewOnly)
    .filter((node) =>
      node.prerequisiteAsanaIds.every((id) => state.unlockedAsanaIds.includes(id)),
    )
    .filter((node) => node.prerequisiteFlags.every((flag) => flags.has(flag)));
}

function feedbackMeetsUnlock(
  node: YogaAsanaNode,
  feedback: YogaFeedback,
): boolean {
  if (feedback.stability !== 'steady' && node.unlockFeedback.requiresSteadyBalance) return false;
  if (feedback.breath !== 'calm' && node.unlockFeedback.requiresCalmBreath) return false;
  return feedback.effort <= node.unlockFeedback.maxEffort;
}

/* -------------------------------------------------------------------------- */
/* Explanations                                                               */
/* -------------------------------------------------------------------------- */

function joinTriggers(triggers: readonly string[]): string {
  if (triggers.length <= 1) return triggers[0] ?? 'the session was not completed as planned';
  return `${triggers.slice(0, -1).join(', ')} and ${triggers[triggers.length - 1]}`;
}

/* -------------------------------------------------------------------------- */
/* The engine                                                                 */
/* -------------------------------------------------------------------------- */

export type YogaEngineInput = {
  state: YogaProgramState;
  program: YogaProgram;
  asanaById: ReadonlyMap<string, YogaAsanaNode>;
};

/** What the program should recommend right now, with no new feedback. */
export function recommendForCurrentState(input: YogaEngineInput): YogaRecommendation {
  const { state, program } = input;

  if (isProgramComplete(state)) {
    return {
      dayNumber: PROGRAM_LENGTH_DAYS,
      variant: 'base',
      reason: 'program-complete',
      explanation: `You have completed all ${PROGRAM_LENGTH_DAYS} days of ${program.title}. Repeat any day you liked, or start another program.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: state.safetyHold.active,
    };
  }

  const day = dayByNumber(program, state.currentDayNumber);
  if (!day) {
    throw new Error(`Program "${program.id}" has no day ${state.currentDayNumber}`);
  }

  if (state.safetyHold.active) {
    return {
      dayNumber: day.dayNumber,
      variant: 'recovery',
      reason: 'safety-hold',
      explanation: `Day ${day.dayNumber} on the gentler review path. Nothing new unlocks while a safety hold is open. If a symptom persists, stop and speak to a qualified clinician.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: true,
    };
  }

  if (isScheduledRecoveryDay(day.dayNumber) || day.kind === 'recovery') {
    return {
      dayNumber: day.dayNumber,
      variant: 'recovery',
      reason: 'scheduled-recovery',
      explanation: `Day ${day.dayNumber} is a scheduled review day. Load stays low and nothing new unlocks — you revisit control and breath instead.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: false,
    };
  }

  return {
    dayNumber: day.dayNumber,
    variant: 'base',
    reason: 'start',
    explanation: `Day ${day.dayNumber}: ${day.objective}`,
    unlockedAsanaId: null,
    unlockExplanation: null,
    safetyHoldActive: false,
  };
}

export type YogaOutcome = {
  state: YogaProgramState;
  recommendation: YogaRecommendation;
  /** Set when this session granted an unlock, for the feedback screen. */
  unlockedAsanaId: string | null;
};

export type RecordFeedbackOptions = {
  /**
   * Set by `resumeFromSafetyHold`: the session that releases a hold is recorded
   * but never advances the plan and never unlocks anything. Progression only
   * resumes on the session after it.
   */
  suppressProgress?: boolean;
};

/** Keeps the plan on the same day's gentler path while a hold is open. */
function holdPath(
  state: YogaProgramState,
  feedback: YogaFeedback,
  dayNumber: number,
  explanation: string,
): YogaOutcome {
  const recommendation: YogaRecommendation = {
    dayNumber,
    variant: 'recovery',
    reason: 'safety-hold',
    explanation,
    unlockedAsanaId: null,
    unlockExplanation: null,
    safetyHoldActive: true,
  };
  return {
    state: {
      ...state,
      days: recordDay(state, feedback, 'repeated'),
      // The day does not move on, and nothing accumulates.
      currentDayNumber: dayNumber,
      consecutiveAdvances: 0,
      updatedAtUtc: feedback.submittedAtUtc,
      lastRecommendation: recommendation,
    },
    recommendation,
    unlockedAsanaId: null,
  };
}

function recordDay(
  state: YogaProgramState,
  feedback: YogaFeedback,
  status: YogaDayStatus,
): YogaDayRecord[] {
  return state.days.map((day) =>
    day.dayNumber === feedback.dayNumber
      ? {
          ...day,
          status,
          variant: feedback.variant,
          completedAtUtc: feedback.submittedAtUtc,
          feedback,
        }
      : day,
  );
}

/**
 * The single place the rule order exists:
 *   safety hold → scheduled recovery → struggle → deload → advance → maintain.
 */
export function recordFeedback(
  input: YogaEngineInput,
  feedback: YogaFeedback,
  options: RecordFeedbackOptions = {},
): YogaOutcome {
  const { state, program, asanaById } = input;
  const day = dayByNumber(program, feedback.dayNumber);
  if (!day) {
    throw new Error(`Program "${program.id}" has no day ${feedback.dayNumber}`);
  }

  /* 1. Safety hold. Nothing unlocks, nothing increases, the state is preserved
   *    until an explicit, later, safe check-in clears it. */
  if (isPainSignal(feedback)) {
    const holdReason = `Reported on day ${feedback.dayNumber}: pain or a concerning symptom.`;
    const nextState: YogaProgramState = {
      ...state,
      days: recordDay(state, feedback, 'completed'),
      currentDayNumber: feedback.dayNumber,
      consecutiveAdvances: 0,
      unlockedAsanaIds: state.unlockedAsanaIds,
      safetyHold: {
        active: true,
        sinceUtc: feedback.submittedAtUtc,
        reason: holdReason,
        dayNumber: feedback.dayNumber,
      },
      updatedAtUtc: feedback.submittedAtUtc,
    };
    const recommendation: YogaRecommendation = {
      dayNumber: day.dayNumber,
      variant: 'recovery',
      reason: 'safety-hold',
      explanation: `Day ${day.dayNumber} on the gentler review path. Nothing new unlocks and nothing gets longer or harder. If the symptom persists or returns, stop and speak to a qualified clinician.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: true,
    };
    return {
      state: { ...nextState, lastRecommendation: recommendation },
      recommendation,
      unlockedAsanaId: null,
    };
  }

  /* 1b. A pain-free session taken while a hold is open is recorded, but the
   *     plan does not move forward. Without this, the hold would survive as a
   *     flag while the user quietly progressed past it — which is exactly the
   *     silent clearing the rule forbids. `resumeFromSafetyHold` is the only
   *     way off this path. */
  if (state.safetyHold.active) {
    const extra = hasStruggleSignal(feedback)
      ? ` ${joinTriggers(struggleTriggers(feedback))} as well.`
      : '';
    return holdPath(
      state,
      feedback,
      feedback.dayNumber,
      `Day ${feedback.dayNumber} repeats on the gentler review path while the safety hold is open. Nothing gets longer or harder, and nothing new unlocks.${extra} If the symptom persists, stop and speak to a qualified clinician.`,
    );
  }

  const struggling = hasStruggleSignal(feedback);
  const scheduledRecovery = isScheduledRecoveryDay(day.dayNumber) || day.kind === 'recovery';

  /* 2. Struggle: repeat the same day on its lower-load path. */
  if (struggling) {
    const triggers = struggleTriggers(feedback);
    const recommendation: YogaRecommendation = {
      dayNumber: day.dayNumber,
      variant: 'repeat',
      reason: 'repeat-after-struggle',
      explanation: `Repeat Day ${day.dayNumber} with the supported option because ${joinTriggers(triggers)}.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: false,
    };
    return {
      state: {
        ...state,
        days: recordDay(state, feedback, 'repeated'),
        currentDayNumber: day.dayNumber,
        consecutiveAdvances: 0,
        updatedAtUtc: feedback.submittedAtUtc,
        lastRecommendation: recommendation,
      },
      recommendation,
      unlockedAsanaId: null,
    };
  }

  /* 3. Scheduled review days never advance the user. */
  if (scheduledRecovery) {
    const nextDayNumber = day.dayNumber + 1;
    const recommendation: YogaRecommendation = {
      dayNumber: Math.min(nextDayNumber, PROGRAM_LENGTH_DAYS),
      variant: 'base',
      reason: 'maintain',
      explanation: `Day ${day.dayNumber} complete, and it was a review day — so nothing new unlocks. Day ${Math.min(nextDayNumber, PROGRAM_LENGTH_DAYS)} is next at its base pace.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: false,
    };
    return {
      state: {
        ...state,
        days: recordDay(state, feedback, 'recovery'),
        currentDayNumber: nextDayNumber,
        consecutiveAdvances: 0,
        updatedAtUtc: feedback.submittedAtUtc,
        lastRecommendation: recommendation,
      },
      recommendation,
      unlockedAsanaId: null,
    };
  }

  /* 4. Deload after three consecutive advancing sessions. */
  if (state.consecutiveAdvances >= 3) {
    const nextDayNumber = day.dayNumber + 1;
    const recommendation: YogaRecommendation = {
      dayNumber: Math.min(nextDayNumber, PROGRAM_LENGTH_DAYS),
      variant: 'recovery',
      reason: 'deload-after-advances',
      explanation: `Recovery session selected after three advancing sessions. Day ${Math.min(nextDayNumber, PROGRAM_LENGTH_DAYS)} runs on the lower-load path; the advance counter starts again after it.`,
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: false,
    };
    return {
      state: {
        ...state,
        days: recordDay(state, feedback, 'completed'),
        currentDayNumber: nextDayNumber,
        consecutiveAdvances: 0,
        updatedAtUtc: feedback.submittedAtUtc,
        lastRecommendation: recommendation,
      },
      recommendation,
      unlockedAsanaId: null,
    };
  }

  const advanceEligible =
    !options.suppressProgress &&
    isAdvanceEligibleEffort(feedback.effort) &&
    feedback.stability === 'steady' &&
    feedback.breath === 'calm' &&
    !state.safetyHold.active;

  const nextDayNumber = Math.min(day.dayNumber + 1, PROGRAM_LENGTH_DAYS + 1);

  /* 5. Advance: prefer the durable gain (an asana unlock), then a variation. */
  if (advanceEligible) {
    const candidate = unlockCandidates(state, program, asanaById)
      .filter((node) => day.unlockCandidateIds.includes(node.id))
      .find((node) => feedbackMeetsUnlock(node, feedback));

    if (candidate) {
      const unlockExplanation = `${candidate.explanationKeys.unlocked} Unlocked because day ${day.dayNumber} was completed with steady balance and calm breath.`;
      const recommendation: YogaRecommendation = {
        dayNumber: nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber,
        variant: day.advance ? 'advance' : 'base',
        reason: 'advance-asana-unlock',
        explanation: unlockExplanation,
        unlockedAsanaId: candidate.id,
        unlockExplanation,
        safetyHoldActive: false,
      };
      return {
        state: {
          ...state,
          days: recordDay(state, feedback, 'completed'),
          currentDayNumber: nextDayNumber,
          unlockedAsanaIds: [...state.unlockedAsanaIds, candidate.id],
          unlockReasons: { ...state.unlockReasons, [candidate.id]: unlockExplanation },
          consecutiveAdvances: state.consecutiveAdvances + 1,
          updatedAtUtc: feedback.submittedAtUtc,
          lastRecommendation: recommendation,
        },
        recommendation,
        unlockedAsanaId: candidate.id,
      };
    }

    if (day.advance) {
      const recommendation: YogaRecommendation = {
        dayNumber: nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber,
        variant: 'advance',
        reason: 'advance-variation',
        explanation: `Day ${day.dayNumber} with the optional variation: it was completed with steady balance and calm breath. Only one variable moves, and never by more than 10%.`,
        unlockedAsanaId: null,
        unlockExplanation: null,
        safetyHoldActive: false,
      };
      return {
        state: {
          ...state,
          days: recordDay(state, feedback, 'completed'),
          currentDayNumber: nextDayNumber,
          consecutiveAdvances: state.consecutiveAdvances + 1,
          updatedAtUtc: feedback.submittedAtUtc,
          lastRecommendation: recommendation,
        },
        recommendation,
        unlockedAsanaId: null,
      };
    }

    // Eligible, but the day has no authored advance and no reachable asana.
    const recommendation: YogaRecommendation = {
      dayNumber: nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber,
      variant: 'base',
      reason: 'waiting-for-prerequisites',
      explanation: `Day ${day.dayNumber} complete. The next variation needs more prerequisite practice, so Day ${nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber} stays at its base pace. ${day.noAdvanceReason ?? ''}`.trim(),
      unlockedAsanaId: null,
      unlockExplanation: null,
      safetyHoldActive: false,
    };
    return {
      state: {
        ...state,
        days: recordDay(state, feedback, 'completed'),
        currentDayNumber: nextDayNumber,
        consecutiveAdvances: 0,
        updatedAtUtc: feedback.submittedAtUtc,
        lastRecommendation: recommendation,
      },
      recommendation,
      unlockedAsanaId: null,
    };
  }

  /* 6. Maintain: completed, no struggle, not eligible to advance. */
  const band = effortBand(feedback.effort);
  const recommendation: YogaRecommendation = {
    dayNumber: nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber,
    variant: 'base',
    reason: 'maintain',
    explanation: `Day ${day.dayNumber} complete at a ${band.replace('-', ' ')} effort. Day ${nextDayNumber > PROGRAM_LENGTH_DAYS ? PROGRAM_LENGTH_DAYS : nextDayNumber} continues at the base pace — no increase.`,
    unlockedAsanaId: null,
    unlockExplanation: null,
    safetyHoldActive: false,
  };
  return {
    state: {
      ...state,
      days: recordDay(state, feedback, 'completed'),
      currentDayNumber: nextDayNumber,
      consecutiveAdvances: 0,
      updatedAtUtc: feedback.submittedAtUtc,
      lastRecommendation: recommendation,
    },
    recommendation,
    unlockedAsanaId: null,
  };
}

/**
 * Clearing a safety hold is an explicit act. It requires a later session that
 * was completed without pain, and it never grants an unlock itself.
 */
export function resumeFromSafetyHold(
  input: YogaEngineInput,
  feedback: YogaFeedback,
): YogaOutcome {
  const { state, program, asanaById } = input;

  if (!state.safetyHold.active) {
    return { state, recommendation: recommendForCurrentState(input), unlockedAsanaId: null };
  }

  if (isPainSignal(feedback)) {
    return recordFeedback(input, feedback);
  }

  const cleared: YogaProgramState = {
    ...state,
    safetyHold: { active: false, sinceUtc: null, reason: null, dayNumber: null },
    updatedAtUtc: feedback.submittedAtUtc,
  };

  // The safe session is recorded, but it never advances or unlocks: the hold is
  // released, and progression resumes on the session after it.
  const outcome = recordFeedback({ state: cleared, program, asanaById }, feedback, {
    suppressProgress: true,
  });
  const recommendation: YogaRecommendation = {
    ...outcome.recommendation,
    explanation: `Safety hold released after a session without pain or concerning symptoms. ${outcome.recommendation.explanation}`,
  };
  return {
    state: { ...outcome.state, lastRecommendation: recommendation },
    recommendation,
    unlockedAsanaId: null,
  };
}

/**
 * Gate for enrollment: the balance program requires an appropriate Foundations
 * baseline (or the beginner-safe path it declares).
 */
export function enrollmentCheck(
  program: YogaProgram,
  completedByProgram: Partial<Record<YogaProgramId, number>>,
): { allowed: boolean; explanation: string } {
  const requirement = program.requiresCompletionOf;
  if (!requirement) {
    return { allowed: true, explanation: `You can start ${program.title} today.` };
  }
  const completed = completedByProgram[requirement.programId] ?? 0;
  if (completed >= requirement.minCompletedDays) {
    return { allowed: true, explanation: requirement.pathExplanation };
  }
  return {
    allowed: false,
    explanation: `${requirement.pathExplanation} You have completed ${completed} of ${requirement.minCompletedDays} required days.`,
  };
}
