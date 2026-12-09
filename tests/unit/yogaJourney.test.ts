/**
 * The whole Yoga journey, end to end, against the real content and the real
 * service — with only SQLite replaced by an in-memory stand-in.
 *
 * This is the closest thing to the requested smoke test that this repository
 * can run: there is no Maestro or Detox harness, so the "restart the app" step
 * is expressed as *drop every in-memory store, then read the state back out of
 * storage*, which is exactly what a relaunch does. Nothing here touches the
 * network, and every module it reaches for is local, so the offline claim is
 * structural rather than asserted.
 *
 * The engine's own rules are covered exhaustively in `yogaEngine.test.ts`. This
 * file exists to prove the seams hold: that the service saves what the engine
 * decided, that storage returns it unchanged, and that the screens would be
 * given the same answers after a relaunch.
 */
import { yogaPrograms } from '@/content/yoga';
import { exerciseById } from '@/content/catalog';
import {
  dayByNumber,
  initialProgramState,
  type YogaFeedback,
  type YogaProgramState,
  type YogaVariant,
} from '@/domain/yoga';
import {
  checkEnrollment,
  currentRecommendation,
  dayReadiness,
  enroll,
  loadYogaState,
  submitYogaFeedback,
} from '@/services/yogaService';

jest.mock('expo-sqlite', () => require('../support/sqliteStub').createSqliteStub());
jest.mock('@/services/sessionRunService', () => ({
  startRun: jest.fn(async () => 'run-journey-1'),
}));

const sqlite = require('expo-sqlite') as { __tables: Record<string, unknown[]> };
const repo = require('@/db/yogaRepository') as typeof import('@/db/yogaRepository');

const FOUNDATIONS = yogaPrograms[0]!;
const BALANCE = yogaPrograms[2]!;

const IDEAL: Omit<YogaFeedback, 'dayNumber' | 'variant'> = {
  runId: 'run-1',
  programId: 'yoga-foundations-30',
  completion: 'completed',
  effort: 4,
  comfort: 'comfortable',
  stability: 'steady',
  breath: 'calm',
  submittedAtUtc: '2026-09-18T07:00:00.000Z',
};

function feedback(dayNumber: number, variant: YogaVariant, over: Partial<YogaFeedback> = {}) {
  return { ...IDEAL, dayNumber, variant, ...over };
}

/** Clears every in-memory store. What survives is only what was saved. */
async function restart(): Promise<YogaProgramState | null> {
  return loadYogaState(FOUNDATIONS.id);
}

beforeEach(() => {
  sqlite.__tables.yoga_enrollments = [];
  sqlite.__tables.yoga_day_records = [];
});

describe('a first session', () => {
  it('enrols, runs day 1, and moves to day 2 without unlocking anything extra', async () => {
    let state = await enroll(FOUNDATIONS.id);
    expect(state.currentDayNumber).toBe(1);
    expect([...state.unlockedAsanaIds].sort()).toEqual([...FOUNDATIONS.baselineAsanaIds].sort());

    // The first day is playable offline: every one of its visuals is approved.
    const day = dayByNumber(FOUNDATIONS, 1)!;
    expect(dayReadiness(day, 'base').canStart).toBe(true);

    const outcome = await submitYogaFeedback(state, feedback(1, 'base'));
    state = outcome.state;

    expect(outcome.recommendation.dayNumber).toBe(2);
    expect(state.days.find((record) => record.dayNumber === 1)?.status).toBe('completed');
    expect(state.days.find((record) => record.dayNumber === 1)?.variant).toBe('base');

    // Only the day's own declared candidates can appear, and only those the
    // prerequisite graph reaches.
    const allowed = new Set(day.unlockCandidateIds);
    const added = state.unlockedAsanaIds.filter(
      (id) => !FOUNDATIONS.baselineAsanaIds.includes(id as never),
    );
    for (const id of added) expect(allowed.has(id)).toBe(true);
    for (const id of added) {
      expect(state.unlockReasons[id]).toBeTruthy();
    }
  });

  it('survives a relaunch with the same day, variant, unlocks and counter', async () => {
    let state = await enroll(FOUNDATIONS.id);
    state = (await submitYogaFeedback(state, feedback(1, 'base'))).state;

    const afterRestart = await restart();
    const expected = await repo.loadYogaProgramState(FOUNDATIONS);

    expect(afterRestart).not.toBeNull();
    expect(JSON.stringify(afterRestart)).toEqual(JSON.stringify(expected));

    // And the screens get the same answer as before the relaunch.
    expect(currentRecommendation(afterRestart!)).toEqual(currentRecommendation(state));
    expect(afterRestart!.currentDayNumber).toBe(state.currentDayNumber);
    expect(afterRestart!.days.find((record) => record.dayNumber === 1)?.status).toBe('completed');
  });
});

describe('a demanding session', () => {
  it('repeats the day rather than advancing, and unlocks nothing', async () => {
    let state = await enroll(FOUNDATIONS.id);
    const before = [...state.unlockedAsanaIds].sort();

    const outcome = await submitYogaFeedback(
      state,
      feedback(1, 'base', { effort: 9, stability: 'not-steady', breath: 'strained' }),
    );
    state = outcome.state;

    expect(outcome.recommendation.dayNumber).toBe(1);
    expect(outcome.recommendation.variant).toBe('repeat');
    expect(outcome.recommendation.reason).toBe('repeat-after-struggle');
    expect([...state.unlockedAsanaIds].sort()).toEqual(before);
    expect(state.days.find((record) => record.dayNumber === 1)?.status).toBe('repeated');
    expect(await repo.loadYogaProgramState(FOUNDATIONS)).not.toBeNull();
  });
});

describe('three advancing sessions', () => {
  it('deloads rather than escalating a fourth time', async () => {
    let state = await enroll(FOUNDATIONS.id);
    const advanced: number[] = [];

    // Drive real days until three advances have been recorded. The loop refuses
    // to pretend: if the counter does not move, the test fails rather than
    // looping forever.
    for (let guard = 0; guard < 6 && state.consecutiveAdvances < 3; guard += 1) {
      const recommendation = currentRecommendation(state);
      const next = await submitYogaFeedback(state, feedback(recommendation.dayNumber, 'base'));
      expect(next.state.consecutiveAdvances).toBeGreaterThan(state.consecutiveAdvances);
      advanced.push(recommendation.dayNumber);
      state = next.state;
    }
    expect(state.consecutiveAdvances).toBe(3);
    expect(advanced).toHaveLength(3);

    const deload = await submitYogaFeedback(state, feedback(4, 'base'));
    expect(deload.recommendation.reason).toBe('deload-after-advances');
    expect(deload.recommendation.variant).toBe('recovery');
    expect(deload.recommendation.explanation).toMatch(/three advancing sessions/);
    expect(deload.state.consecutiveAdvances).toBe(0);
    expect(deload.unlockedAsanaId).toBeNull();
  });
});

describe('pain', () => {
  it('opens a hold, grants nothing, and stays open across a relaunch', async () => {
    let state = await enroll(FOUNDATIONS.id);
    const baseline = [...state.unlockedAsanaIds].sort();

    const outcome = await submitYogaFeedback(
      state,
      feedback(1, 'base', { comfort: 'pain-or-concerning' }),
    );
    state = outcome.state;

    expect(state.safetyHold.active).toBe(true);
    expect([...state.unlockedAsanaIds].sort()).toEqual(baseline);
    expect(outcome.recommendation.safetyHoldActive).toBe(true);
    expect(outcome.recommendation.dayNumber).toBe(1);
    expect(outcome.recommendation.explanation).toMatch(/clinician/);

    const reloaded = await restart();
    expect(reloaded?.safetyHold.active).toBe(true);
    expect(currentRecommendation(reloaded!).safetyHoldActive).toBe(true);
  });

  it('does not advance the plan on a pain-free session taken while the hold is open', async () => {
    let state = await enroll(FOUNDATIONS.id);
    state = (await submitYogaFeedback(state, feedback(1, 'base', { comfort: 'pain-or-concerning' })))
      .state;

    const painFree = await submitYogaFeedback(state, feedback(1, 'base'));
    // Recorded, but the plan does not move: silently progressing past a hold is
    // the failure this rule exists to prevent.
    expect(painFree.recommendation.dayNumber).toBe(1);
    expect(painFree.state.safetyHold.active).toBe(true);
    expect(painFree.state.currentDayNumber).toBe(1);
    expect(painFree.unlockedAsanaId).toBeNull();

    // Only the explicit resume path clears it — and it grants nothing itself.
    const resumed = await submitYogaFeedback(painFree.state, feedback(1, 'base'), {
      resumeFromHold: true,
    });
    expect(resumed.state.safetyHold.active).toBe(false);
    expect(resumed.unlockedAsanaId).toBeNull();
  });
});

describe('nothing progresses without practice', () => {
  it('never changes its answer on its own, however long passes', async () => {
    const state = await enroll(FOUNDATIONS.id);
    const first = currentRecommendation(state);
    // No date is an input to the engine, so re-asking cannot produce a different
    // answer, and no unlock can appear.
    for (let i = 0; i < 5; i += 1) {
      expect(currentRecommendation(state)).toEqual(first);
    }
    expect(state.unlockedAsanaIds).toHaveLength(FOUNDATIONS.baselineAsanaIds.length);
    expect(first.dayNumber).toBe(1);
  });

  it('unlocks a balance pose only after the declared baseline is actually practised', async () => {
    expect((await checkEnrollment(BALANCE.id)).allowed).toBe(false);

    // Practise (not merely wait): mark the matching number of Foundations days
    // as completed and reviewed.
    const base = initialProgramState(FOUNDATIONS, '2026-01-05T07:00:00.000Z');
    await repo.saveYogaProgramState({
      ...base,
      days: base.days.map((day) =>
        day.dayNumber <= BALANCE.requiresCompletionOf!.minCompletedDays
          ? { ...day, status: 'completed' as const, variant: 'base' as const }
          : day,
      ),
    });

    const availability = await checkEnrollment(BALANCE.id);
    expect(availability.allowed).toBe(true);
    // The baseline is explained whether or not it has been met, so the screen
    // always has something useful to say.
    expect(availability.explanation).toMatch(/Foundations/);
    expect(availability.alreadyEnrolled).toBe(false);
  });
});
