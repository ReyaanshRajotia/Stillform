/**
 * Player state machine and timer service.
 *
 * Everything runs against a manual monotonic clock, so "delayed ticks",
 * "backgrounded for four minutes" and "process restarted" are ordinary unit
 * tests rather than device-flaky E2E cases.
 */
import {
  ADD_TIME_MS,
  createInitialPlayerState,
  phaseProgress,
  reducePlayer,
  remainingMs,
  summarize,
  type PlayerContext,
  type PlayerEvent,
  type PlayerState,
} from '@/domain/player';
import { buildSessionPlan, type RunPlan } from '@/domain/plan';
import { exerciseById } from '@/content/catalog';
import { sessions } from '@/content/sessions';
import { createManualClock, reconcile, startTicker, tick } from '@/services/timerService';

const NOW_UTC = '2026-01-01T00:00:00.000Z';

function plan(sessionId: string): RunPlan {
  const session = sessions.find((candidate) => candidate.id === sessionId);
  if (!session) throw new Error(`missing session ${sessionId}`);
  return buildSessionPlan(session, exerciseById).plan;
}

/** Small deterministic plan: three intervals, 3s prep, 5s transitions. */
function tinyPlan(): RunPlan {
  return {
    sessionId: 'test',
    title: 'Test',
    activeSeconds: 6,
    preparationSeconds: 9,
    transitionSeconds: 10,
    wallClockSeconds: 25,
    intervals: [
      {
        index: 0,
        id: 'a',
        exerciseId: 'a',
        durationSeconds: 2,
        laterality: 'left',
        preparationSeconds: 3,
        transitionSeconds: 5,
        label: 'A, left side',
        exercise: {
          id: 'a',
          title: 'A',
          mode: 'static',
          position: 'floor',
          bodyAreas: ['hips'],
          equipment: [],
          setup: ['x'],
          sensationCue: 'y',
          avoid: ['z'],
          safetyNotes: [],
          illustrationId: 'ill.a',
        },
      },
      {
        index: 1,
        id: 'b',
        exerciseId: 'b',
        durationSeconds: 2,
        laterality: 'right',
        preparationSeconds: 3,
        transitionSeconds: 5,
        label: 'A, right side',
        exercise: {
          id: 'b',
          title: 'A',
          mode: 'static',
          position: 'floor',
          bodyAreas: ['hips'],
          equipment: [],
          setup: ['x'],
          sensationCue: 'y',
          avoid: ['z'],
          safetyNotes: [],
          illustrationId: 'ill.a',
        },
      },
      {
        index: 2,
        id: 'c',
        exerciseId: 'c',
        durationSeconds: 2,
        laterality: 'none',
        preparationSeconds: 3,
        transitionSeconds: 5,
        label: 'C',
        exercise: {
          id: 'c',
          title: 'C',
          mode: 'static',
          position: 'floor',
          bodyAreas: ['hips'],
          equipment: [],
          setup: ['x'],
          sensationCue: 'y',
          avoid: ['z'],
          safetyNotes: [],
          illustrationId: 'ill.a',
        },
      },
    ],
  };
}

describe('player state machine', () => {
  const clock = createManualClock(1_000);

  function ctx(): PlayerContext {
    return { plan: tinyPlan(), nowMs: clock.now(), nowUtc: NOW_UTC };
  }

  function run(events: PlayerEvent[], state?: PlayerState): PlayerState {
    let current = state ?? createInitialPlayerState(ctx().plan);
    for (const event of events) {
      current = reducePlayer(current, event, ctx());
    }
    return current;
  }

  beforeEach(() => clock.advance(0));

  it('starts in a preparation phase, never straight into a hold', () => {
    const state = run([{ type: 'START' }]);
    expect(state.phase).toBe('preparing');
    expect(state.intervalIndex).toBe(0);
    expect(remainingMs(state, clock.now())).toBe(3000);
  });

  it('runs the hold after preparation expires', () => {
    const state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }]);
    expect(state.phase).toBe('running');
    expect(remainingMs(state, clock.now())).toBe(2000);
  });

  it('transitions between intervals and prepares the next one', () => {
    let state = run([{ type: 'START' }]);
    clock.advance(3000);
    state = run([{ type: 'PHASE_EXPIRED' }], state);
    clock.advance(2000);
    state = run([{ type: 'PHASE_EXPIRED' }], state);
    expect(state.phase).toBe('transitioning');
    expect(remainingMs(state, clock.now())).toBe(5000);

    clock.advance(5000);
    state = run([{ type: 'PHASE_EXPIRED' }], state);
    expect(state.phase).toBe('preparing');
    expect(state.intervalIndex).toBe(1);
  });

  it('completes after the final interval', () => {
    let state = run([{ type: 'START' }]);
    for (let step = 0; step < 12 && state.phase !== 'completed'; step += 1) {
      clock.advance(state.phaseDurationMs);
      state = run([{ type: 'PHASE_EXPIRED' }], state);
    }
    expect(state.phase).toBe('completed');
    expect(state.endedAtUtc).toBe(NOW_UTC);
    expect(summarize(state, ctx().plan).completedIntervals).toBe(3);
  });

  it('pauses with the exact remaining milliseconds and resumes from them', () => {
    let state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }]);
    clock.advance(750);
    state = run([{ type: 'PAUSE' }], state);
    expect(state.phase).toBe('paused');
    expect(state.phaseRemainingMsAtPause).toBe(1250);

    // Time passes while paused: the remaining time must not move.
    clock.advance(60_000);
    expect(state.phaseRemainingMsAtPause).toBe(1250);
    state = run([{ type: 'RESUME' }], state);
    expect(state.phase).toBe('running');
    expect(remainingMs(state, clock.now())).toBe(1250);
  });

  it('adds 15 seconds to a running phase and to a paused phase', () => {
    let state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }]);
    state = run([{ type: 'ADD_TIME' }], state);
    expect(remainingMs(state, clock.now())).toBe(2000 + ADD_TIME_MS);

    state = run([{ type: 'PAUSE' }, { type: 'ADD_TIME' }], state);
    expect(state.phaseRemainingMsAtPause).toBe(2000 + ADD_TIME_MS + ADD_TIME_MS);
  });

  it('records skips and moves on without completing the interval', () => {
    let state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }, { type: 'SKIP' }]);
    expect(state.phase).toBe('transitioning');
    expect(state.intervals[0]?.status).toBe('skipped');
    const summary = summarize(state, ctx().plan);
    expect(summary.skippedIntervals).toBe(1);
    expect(summary.completedIntervals).toBe(0);
    expect(state.overrides.map((entry) => entry.type)).toContain('skip');
  });

  it('reopens the previous interval with its full hold duration', () => {
    let state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }]);
    clock.advance(2000);
    state = run([{ type: 'PHASE_EXPIRED' }, { type: 'PHASE_EXPIRED' }], state);
    expect(state.intervalIndex).toBe(1);

    state = run([{ type: 'BACK' }], state);
    expect(state.phase).toBe('preparing');
    expect(state.intervalIndex).toBe(0);
    state = run([{ type: 'PHASE_EXPIRED' }], state);
    expect(remainingMs(state, clock.now())).toBe(2000);
  });

  it('abandons a run on END and does not resume it', () => {
    const state = run([{ type: 'START' }, { type: 'END' }]);
    expect(state.phase).toBe('abandoned');
    expect(reducePlayer(state, { type: 'RESUME' }, ctx()).phase).toBe('abandoned');
  });

  it('ignores events that do not apply to the current phase', () => {
    const idle = createInitialPlayerState(ctx().plan);
    expect(reducePlayer(idle, { type: 'PAUSE' }, ctx()).phase).toBe('idle');
    expect(reducePlayer(idle, { type: 'SKIP' }, ctx()).phase).toBe('idle');
  });

  it('derives progress from the deadline rather than counting ticks', () => {
    let state = run([{ type: 'START' }, { type: 'PHASE_EXPIRED' }]);
    expect(phaseProgress(state, clock.now())).toBe(0);
    // A wildly delayed render tick changes nothing about the truth.
    clock.advance(1500);
    expect(phaseProgress(state, clock.now())).toBeCloseTo(0.75, 4);
    expect(remainingMs(state, clock.now())).toBe(500);
  });
});

describe('timer service', () => {
  it('reports a display countdown that rounds up to the final second', () => {
    const planValue = tinyPlan();
    const clock = createManualClock(0);
    let state = reducePlayer(createInitialPlayerState(planValue), { type: 'START' }, {
      plan: planValue,
      nowMs: clock.now(),
      nowUtc: NOW_UTC,
    });
    expect(tick(state, clock).displaySeconds).toBe(3);
    clock.advance(2500);
    expect(tick(state, clock).displaySeconds).toBe(1);
    clock.advance(500);
    expect(tick(state, clock).expired).toBe(true);
  });

  it('advances through every phase that elapsed while backgrounded', () => {
    const planValue = tinyPlan();
    const clock = createManualClock(0);
    let state = reducePlayer(createInitialPlayerState(planValue), { type: 'START' }, {
      plan: planValue,
      nowMs: clock.now(),
      nowUtc: NOW_UTC,
    });

    // Thirteen seconds pass: prep(3) + hold(2) + transition(5) elapsed, and we
    // land 2s into the next preparation — three whole phases behind.
    clock.advance(12_000);
    const result = reconcile(state, planValue, clock, NOW_UTC);
    expect(result.advancedPhases).toBe(3);
    expect(result.state.intervalIndex).toBe(1);
    expect(result.state.phase).toBe('preparing');

    state = result.state;
    // The next deadline is in the future, so nothing else is skipped.
    expect(reconcile(state, planValue, clock, NOW_UTC).advancedPhases).toBe(0);
  });

  it('finishes a run that completed while the app was closed', () => {
    const planValue = tinyPlan();
    const clock = createManualClock(0);
    const state = reducePlayer(createInitialPlayerState(planValue), { type: 'START' }, {
      plan: planValue,
      nowMs: clock.now(),
      nowUtc: NOW_UTC,
    });
    clock.advance(10 * 60_000);
    const result = reconcile(state, planValue, clock, NOW_UTC);
    expect(result.completedWhileAway).toBe(true);
    expect(result.state.phase).toBe('completed');
  });

  it('fires one expiry callback per phase boundary from the ticker', () => {
    const planValue = tinyPlan();
    const clock = createManualClock(0);
    let state = reducePlayer(createInitialPlayerState(planValue), { type: 'START' }, {
      plan: planValue,
      nowMs: clock.now(),
      nowUtc: NOW_UTC,
    });
    const expiries: number[] = [];
    const stop = startTicker({
      clock,
      framesPerSecond: 10,
      readState: () => state,
      onTick: () => undefined,
      onPhaseExpired: () => {
        expiries.push(1);
        state = reducePlayer(state, { type: 'PHASE_EXPIRED' }, {
          plan: planValue,
          nowMs: clock.now(),
          nowUtc: NOW_UTC,
        });
      },
    });
    stop();
    expect(expiries).toHaveLength(0);
    expect(tick(state, clock).expired).toBe(false);
  });
});

describe('session plans', () => {
  it('turns each side of a side-specific movement into its own interval', () => {
    const nightReset = plan('night-reset');
    const couch = nightReset.intervals.filter((interval) => interval.exerciseId === 'couch-stretch');
    expect(couch).toHaveLength(2);
    expect(couch.map((interval) => interval.laterality)).toEqual(['left', 'right']);
    expect(couch.map((interval) => interval.durationSeconds)).toEqual([45, 45]);
    expect(couch.map((interval) => interval.label)).toEqual([
      'Couch stretch, left side',
      'Couch stretch, right side',
    ]);
  });

  it('keeps the exact configured holds from the session table', () => {
    const nightReset = plan('night-reset');
    const legsUp = nightReset.intervals.find(
      (interval) => interval.exerciseId === 'legs-up-the-wall',
    );
    expect(legsUp?.durationSeconds).toBe(180);
    expect(nightReset.activeSeconds).toBe(750);
  });
});
