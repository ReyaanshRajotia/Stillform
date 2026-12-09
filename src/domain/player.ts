/**
 * Player state machine.
 *
 * Pure and clock-injected: every transition is a function of
 * `(state, event, { plan, nowMs, nowUtc })`. No React, no timers, no Reanimated.
 * That separation is what makes timing testable against a fake monotonic clock
 * and guarantees motion code can never mutate the source of truth.
 *
 * Canonical rule: a deadline is set once per phase and never decremented.
 * Remaining time is always derived from the deadline.
 */
import type { RunPlan } from './plan';

export type PlayerPhase =
  | 'idle'
  | 'preparing'
  | 'running'
  | 'transitioning'
  | 'paused'
  | 'completed'
  | 'abandoned';

/** Phases that own a running clock. */
export type TimedPhase = 'preparing' | 'running' | 'transitioning';

export type IntervalStatus = 'pending' | 'running' | 'completed' | 'skipped';

export type IntervalProgress = {
  intervalId: string;
  status: IntervalStatus;
  /** Milliseconds actually held/attempted, for history. */
  elapsedMs: number;
};

export type OverrideType = 'skip' | 'back' | 'add-time' | 'pause' | 'resume' | 'end';

export type OverrideEntry = {
  type: OverrideType;
  atUtc: string;
  intervalId: string | null;
  intervalIndex: number;
  phase: PlayerPhase;
  /** Milliseconds affected: added time, or remaining time when pausing. */
  ms?: number;
};

export type PlayerState = {
  phase: PlayerPhase;
  /** Interval the player is on (or the interval a transition is leading away from). */
  intervalIndex: number;
  /** Set while transitioning: the interval the pending preparation belongs to. */
  pendingIntervalIndex: number | null;
  /** Monotonic ms deadline for the current timed phase; null when not timed. */
  phaseEndsAtMonotonicMs: number | null;
  /** Full length of the current timed phase, including any added time. */
  phaseDurationMs: number;
  /** Exact remaining ms captured at pause. */
  phaseRemainingMsAtPause: number | null;
  /** Timed phase to restore on resume. */
  resumePhase: TimedPhase | null;
  startedAtUtc: string | null;
  endedAtUtc: string | null;
  intervals: IntervalProgress[];
  overrides: OverrideEntry[];
};

export type PlayerEvent =
  | { type: 'START' }
  | { type: 'PHASE_EXPIRED' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'SKIP' }
  | { type: 'BACK' }
  | { type: 'ADD_TIME' }
  | { type: 'END' };

export type PlayerContext = {
  plan: RunPlan;
  /** Monotonic milliseconds — immune to wall-clock changes. */
  nowMs: number;
  nowUtc: string;
};

/** Added by the "+15s" control. */
export const ADD_TIME_MS = 15_000;

export const INITIAL_PLAYER_STATE: PlayerState = {
  phase: 'idle',
  intervalIndex: 0,
  pendingIntervalIndex: null,
  phaseEndsAtMonotonicMs: null,
  phaseDurationMs: 0,
  phaseRemainingMsAtPause: null,
  resumePhase: null,
  startedAtUtc: null,
  endedAtUtc: null,
  intervals: [],
  overrides: [],
};

export function createInitialPlayerState(plan: RunPlan): PlayerState {
  return {
    ...INITIAL_PLAYER_STATE,
    intervals: plan.intervals.map((interval) => ({
      intervalId: interval.id,
      status: 'pending',
      elapsedMs: 0,
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function phaseDurationFor(plan: RunPlan, phase: TimedPhase, index: number): number {
  const interval = plan.intervals[index];
  if (!interval) return 0;
  switch (phase) {
    case 'preparing':
      return interval.preparationSeconds * 1000;
    case 'running':
      return interval.durationSeconds * 1000;
    case 'transitioning':
      return interval.transitionSeconds * 1000;
  }
}

/** Milliseconds left in the current timed phase. Never negative. */
export function remainingMs(state: PlayerState, nowMs: number): number {
  if (state.phaseEndsAtMonotonicMs === null) return 0;
  return Math.max(0, state.phaseEndsAtMonotonicMs - nowMs);
}

function isTimed(phase: PlayerPhase): phase is TimedPhase {
  return phase === 'preparing' || phase === 'running' || phase === 'transitioning';
}

function beginPhase(
  state: PlayerState,
  phase: TimedPhase,
  index: number,
  durationMs: number,
  ctx: PlayerContext,
  pendingIntervalIndex: number | null = null,
): PlayerState {
  return {
    ...state,
    phase,
    intervalIndex: index,
    pendingIntervalIndex,
    phaseDurationMs: durationMs,
    phaseEndsAtMonotonicMs: ctx.nowMs + durationMs,
    phaseRemainingMsAtPause: null,
    resumePhase: null,
  };
}

/** Records time spent in the interval being left. */
function accumulate(
  state: PlayerState,
  intervalIndex: number,
  elapsedMs: number,
  status: IntervalStatus | null,
): IntervalProgress[] {
  return state.intervals.map((entry, index) => {
    if (index !== intervalIndex) return entry;
    return {
      ...entry,
      elapsedMs: entry.elapsedMs + Math.max(0, elapsedMs),
      status: status ?? (entry.status === 'pending' ? 'running' : entry.status),
    };
  });
}

function markInterval(
  intervals: IntervalProgress[],
  intervalIndex: number,
  status: IntervalStatus,
): IntervalProgress[] {
  return intervals.map((entry, index) =>
    index === intervalIndex ? { ...entry, status } : entry,
  );
}

function withOverride(
  state: PlayerState,
  event: PlayerEvent,
  ctx: PlayerContext,
  ms?: number,
): OverrideEntry[] {
  const type = event.type.toLowerCase() as OverrideType;
  const entry: OverrideEntry = {
    type,
    atUtc: ctx.nowUtc,
    intervalId: ctx.plan.intervals[state.intervalIndex]?.id ?? null,
    intervalIndex: state.intervalIndex,
    phase: state.phase,
    ...(ms === undefined ? {} : { ms }),
  };
  return [...state.overrides, entry];
}

function finish(state: PlayerState, phase: 'completed' | 'abandoned', ctx: PlayerContext): PlayerState {
  return {
    ...state,
    phase,
    phaseEndsAtMonotonicMs: null,
    phaseRemainingMsAtPause: null,
    resumePhase: null,
    pendingIntervalIndex: null,
    endedAtUtc: ctx.nowUtc,
  };
}

/* -------------------------------------------------------------------------- */
/* Reducer                                                                    */
/* -------------------------------------------------------------------------- */

export function reducePlayer(
  state: PlayerState,
  event: PlayerEvent,
  ctx: PlayerContext,
): PlayerState {
  const { plan } = ctx;
  const lastIndex = plan.intervals.length - 1;

  /* ------------------------------- START -------------------------------- */
  if (event.type === 'START') {
    if (state.phase !== 'idle') return state;
    const started: PlayerState = {
      ...state,
      startedAtUtc: ctx.nowUtc,
      intervals: markInterval(state.intervals, 0, 'running'),
    };
    return beginPhase(
      started,
      'preparing',
      0,
      phaseDurationFor(plan, 'preparing', 0),
      ctx,
    );
  }

  /* ------------------------------- END ---------------------------------- */
  if (event.type === 'END') {
    if (state.phase === 'completed' || state.phase === 'abandoned' || state.phase === 'idle') {
      return state;
    }
    const elapsed = elapsedForCurrentPhase(state, ctx);
    const next: PlayerState = {
      ...state,
      intervals: accumulate(state, state.intervalIndex, elapsed, null),
      overrides: withOverride(state, event, ctx),
    };
    return finish(next, 'abandoned', ctx);
  }

  /* ------------------------------ PAUSE --------------------------------- */
  if (event.type === 'PAUSE') {
    if (!isTimed(state.phase)) return state;
    const remaining = remainingMs(state, ctx.nowMs);
    return {
      ...state,
      phase: 'paused',
      resumePhase: state.phase,
      phaseEndsAtMonotonicMs: null,
      phaseRemainingMsAtPause: remaining,
      overrides: withOverride(state, event, ctx, remaining),
    };
  }

  /* ------------------------------ RESUME -------------------------------- */
  if (event.type === 'RESUME') {
    if (state.phase !== 'paused' || !state.resumePhase) return state;
    const remaining = state.phaseRemainingMsAtPause ?? 0;
    return {
      ...state,
      phase: state.resumePhase,
      resumePhase: null,
      phaseRemainingMsAtPause: null,
      phaseEndsAtMonotonicMs: ctx.nowMs + remaining,
      overrides: withOverride(state, event, ctx, remaining),
    };
  }

  /* ----------------------------- ADD TIME ------------------------------- */
  if (event.type === 'ADD_TIME') {
    if (isTimed(state.phase)) {
      return {
        ...state,
        phaseDurationMs: state.phaseDurationMs + ADD_TIME_MS,
        phaseEndsAtMonotonicMs: (state.phaseEndsAtMonotonicMs ?? ctx.nowMs) + ADD_TIME_MS,
        overrides: withOverride(state, event, ctx, ADD_TIME_MS),
      };
    }
    if (state.phase === 'paused') {
      return {
        ...state,
        phaseDurationMs: state.phaseDurationMs + ADD_TIME_MS,
        phaseRemainingMsAtPause: (state.phaseRemainingMsAtPause ?? 0) + ADD_TIME_MS,
        overrides: withOverride(state, event, ctx, ADD_TIME_MS),
      };
    }
    return state;
  }

  /* ------------------------------- SKIP --------------------------------- */
  if (event.type === 'SKIP') {
    if (!isTimed(state.phase) && state.phase !== 'paused') return state;
    const elapsed = elapsedForCurrentPhase(state, ctx);
    const next: PlayerState = {
      ...state,
      intervals: markInterval(
        accumulate(state, state.intervalIndex, elapsed, null),
        state.intervalIndex,
        'skipped',
      ),
      overrides: withOverride(state, event, ctx, elapsed),
    };
    if (state.intervalIndex >= lastIndex) return finish(next, 'completed', ctx);
    return beginPhase(
      next,
      'transitioning',
      state.intervalIndex,
      phaseDurationFor(plan, 'transitioning', state.intervalIndex),
      ctx,
      state.intervalIndex + 1,
    );
  }

  /* ------------------------------- BACK --------------------------------- */
  if (event.type === 'BACK') {
    if (state.phase === 'idle' || state.phase === 'completed' || state.phase === 'abandoned') {
      return state;
    }
    const target = Math.max(0, state.intervalIndex - 1);
    const next: PlayerState = {
      ...state,
      intervals: markInterval(state.intervals, target, 'running'),
      overrides: withOverride(state, event, ctx),
    };
    // Reopens the previous interval with its full configured hold duration.
    return beginPhase(next, 'preparing', target, phaseDurationFor(plan, 'preparing', target), ctx);
  }

  /* --------------------------- PHASE_EXPIRED ---------------------------- */
  if (event.type === 'PHASE_EXPIRED') {
    if (!isTimed(state.phase)) return state;

    if (state.phase === 'preparing') {
      return beginPhase(
        state,
        'running',
        state.intervalIndex,
        phaseDurationFor(plan, 'running', state.intervalIndex),
        ctx,
      );
    }

    if (state.phase === 'running') {
      const completed: PlayerState = {
        ...state,
        intervals: markInterval(
          accumulate(state, state.intervalIndex, state.phaseDurationMs, null),
          state.intervalIndex,
          'completed',
        ),
      };
      if (state.intervalIndex >= lastIndex) return finish(completed, 'completed', ctx);
      return beginPhase(
        completed,
        'transitioning',
        state.intervalIndex,
        phaseDurationFor(plan, 'transitioning', state.intervalIndex),
        ctx,
        state.intervalIndex + 1,
      );
    }

    // transitioning → prepare the pending interval from its own start
    const target = state.pendingIntervalIndex ?? Math.min(lastIndex, state.intervalIndex + 1);
    const prepared: PlayerState = {
      ...state,
      intervals: markInterval(state.intervals, target, 'running'),
    };
    return beginPhase(
      prepared,
      'preparing',
      target,
      phaseDurationFor(plan, 'preparing', target),
      ctx,
    );
  }

  return state;
}

function elapsedForCurrentPhase(state: PlayerState, ctx: PlayerContext): number {
  if (isTimed(state.phase)) {
    const remaining = remainingMs(state, ctx.nowMs);
    return Math.max(0, state.phaseDurationMs - remaining);
  }
  if (state.phase === 'paused') {
    const remaining = state.phaseRemainingMsAtPause ?? 0;
    return Math.max(0, state.phaseDurationMs - remaining);
  }
  return 0;
}

/* -------------------------------------------------------------------------- */
/* Selectors                                                                  */
/* -------------------------------------------------------------------------- */

export function currentInterval(state: PlayerState, plan: RunPlan) {
  if (state.phase === 'transitioning' && state.pendingIntervalIndex !== null) {
    return plan.intervals[state.pendingIntervalIndex] ?? null;
  }
  return plan.intervals[state.intervalIndex] ?? null;
}

/** Interval the countdown is currently running for (never the pending one). */
export function activeInterval(state: PlayerState, plan: RunPlan) {
  return plan.intervals[state.intervalIndex] ?? null;
}

export function nextInterval(state: PlayerState, plan: RunPlan) {
  const base =
    state.phase === 'transitioning' && state.pendingIntervalIndex !== null
      ? state.pendingIntervalIndex
      : state.intervalIndex + 1;
  return plan.intervals[base] ?? null;
}

export function isActive(state: PlayerState): boolean {
  return isTimed(state.phase) || state.phase === 'paused';
}

/** 0..1 progress through the current timed phase. */
export function phaseProgress(state: PlayerState, nowMs: number): number {
  if (state.phaseDurationMs <= 0) return 0;
  const done = state.phaseDurationMs - remainingMs(state, nowMs);
  return Math.min(1, Math.max(0, done / state.phaseDurationMs));
}

/** 0..1 progress through the whole session, by active hold time. */
export function sessionProgress(state: PlayerState, plan: RunPlan, nowMs: number): number {
  if (plan.activeSeconds <= 0) return 0;
  const elapsedMs = state.intervals.reduce((sum, entry) => sum + entry.elapsedMs, 0);
  const current = isTimed(state.phase) || state.phase === 'paused'
    ? elapsedForCurrentPhase(state, { plan, nowMs, nowUtc: '' })
    : 0;
  return Math.min(1, Math.max(0, (elapsedMs + current) / (plan.activeSeconds * 1000)));
}

export type RunSummary = {
  plannedSeconds: number;
  actualSeconds: number;
  completedIntervals: number;
  skippedIntervals: number;
  totalIntervals: number;
  overrides: OverrideEntry[];
};

export function summarize(state: PlayerState, plan: RunPlan): RunSummary {
  const completed = state.intervals.filter((i) => i.status === 'completed').length;
  const skipped = state.intervals.filter((i) => i.status === 'skipped').length;
  const actualMs = state.intervals.reduce((sum, i) => sum + i.elapsedMs, 0);
  return {
    plannedSeconds: plan.activeSeconds,
    actualSeconds: Math.round(actualMs / 1000),
    completedIntervals: completed,
    skippedIntervals: skipped,
    totalIntervals: state.intervals.length,
    overrides: state.overrides,
  };
}
