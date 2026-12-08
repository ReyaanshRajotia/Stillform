/**
 * Timer service.
 *
 * Owns exactly two things: a monotonic clock, and the rule that a phase is
 * scheduled by writing a deadline once. It knows nothing about React,
 * Reanimated, or the UI, which is what makes it testable with a fake clock and
 * impossible for render code to mutate.
 */
import { reducePlayer, remainingMs, type PlayerState } from '@/domain/player';
import type { RunPlan } from '@/domain/plan';

/** Monotonic milliseconds: immune to timezone changes and wall-clock jumps. */
export type MonotonicClock = {
  now(): number;
};

type PerfLike = { now(): number };

function resolveDefaultClock(): MonotonicClock {
  const perf = (globalThis as { performance?: PerfLike }).performance;
  if (perf && typeof perf.now === 'function') {
    return { now: () => perf.now() };
  }
  return { now: () => Date.now() };
}

export const systemClock: MonotonicClock = resolveDefaultClock();

/** A clock a test drives by hand. */
export function createManualClock(startMs = 0): MonotonicClock & { advance(ms: number): void } {
  let current = startMs;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

export type PhaseTick = {
  /** Milliseconds left in the phase the run is currently in. */
  remainingMs: number;
  /** Whole seconds left, rounded up: "00:01" is the last visible second. */
  displaySeconds: number;
  /** True once the current phase deadline has passed. */
  expired: boolean;
};

export function tick(state: PlayerState, clock: MonotonicClock): PhaseTick {
  const remaining = remainingMs(state, clock.now());
  return {
    remainingMs: remaining,
    displaySeconds: Math.ceil(remaining / 1000),
    expired: state.phaseEndsAtMonotonicMs !== null && remaining <= 0,
  };
}

export type TickerOptions = {
  clock?: MonotonicClock;
  /** Target rate for the visual countdown; 4–10 fps is plenty. */
  framesPerSecond?: number;
  /** Reads live state. The ticker stores no time of its own. */
  readState: () => PlayerState;
  onTick: (next: PhaseTick) => void;
  /** Fired once per phase boundary. */
  onPhaseExpired: () => void;
};

/**
 * Drives the visible countdown without ever being the source of truth.
 * Returns a stop function.
 */
export function startTicker(options: TickerOptions): () => void {
  const clock = options.clock ?? systemClock;
  const intervalMs = Math.max(100, Math.round(1000 / (options.framesPerSecond ?? 8)));
  let stopped = false;
  let handledDeadline: number | null = null;

  const handle = setInterval(() => {
    if (stopped) return;
    const state = options.readState();
    const next = tick(state, clock);
    options.onTick(next);

    if (next.expired && state.phaseEndsAtMonotonicMs !== null) {
      if (handledDeadline !== state.phaseEndsAtMonotonicMs) {
        handledDeadline = state.phaseEndsAtMonotonicMs;
        options.onPhaseExpired();
      }
    } else {
      handledDeadline = null;
    }
  }, intervalMs);

  return () => {
    stopped = true;
    clearInterval(handle);
  };
}

export type ReconcileResult = {
  state: PlayerState;
  /** Number of phases that completed while the app was not running. */
  advancedPhases: number;
  /** True when the run finished while the app was away. */
  completedWhileAway: boolean;
};

/**
 * Advances a run through every phase whose deadline has already passed.
 *
 * Called when the app foregrounds or is relaunched. Missed visual ticks are
 * never replayed: only the durable deadline matters. When several phases
 * expired, we log one recovery rather than pretending they played out in real
 * time.
 */
export function reconcile(
  state: PlayerState,
  plan: RunPlan,
  clock: MonotonicClock,
  nowUtc: string,
  maxSteps = 64,
): ReconcileResult {
  let current = state;
  let advanced = 0;

  for (let step = 0; step < maxSteps; step += 1) {
    if (current.phaseEndsAtMonotonicMs === null) break;
    if (clock.now() < current.phaseEndsAtMonotonicMs) break;
    if (current.phase === 'completed' || current.phase === 'abandoned') break;

    const before = current.phase;
    // Advancing from the *expired deadline* keeps the phase schedule
    // continuous, so a long absence rolls through every phase it covered
    // instead of restarting the clock in the present.
    const expiredAt = current.phaseEndsAtMonotonicMs;
    current = reducePlayer(current, { type: 'PHASE_EXPIRED' }, { plan, nowMs: expiredAt, nowUtc });
    if (current.phase === before && current.phaseEndsAtMonotonicMs === null) break;
    advanced += 1;
  }

  return {
    state: current,
    advancedPhases: advanced,
    completedWhileAway: advanced > 0 && current.phase === 'completed',
  };
}

/**
 * Notification payload for a phase that will end while the app is backgrounded.
 * The body is written in plain language and mirrors the on-screen label.
 */
export function backgroundPhaseBody(label: string, seconds: number): string {
  return `${label} — ${seconds} seconds`;
}
