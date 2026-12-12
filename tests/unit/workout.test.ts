import { exerciseById } from '@/content/catalog';
import { workoutPlans } from '@/content/workouts';
import {
  DEFAULT_SKIPPING,
  buildSkippingPlan,
  buildWorkoutPlan,
  skippingSeconds,
} from '@/domain/workout';

const workout = (id: string) => {
  const found = workoutPlans.find((plan) => plan.id === id);
  if (!found) throw new Error(`missing workout ${id}`);
  return found;
};

describe('workout plans', () => {
  it('expands every plan into a unique, ordered interval queue', () => {
    for (const source of workoutPlans.filter((plan) => !plan.custom)) {
      const plan = buildWorkoutPlan(source, exerciseById);

      expect(plan.intervals.length).toBeGreaterThan(0);
      expect(plan.intervals.map((interval) => interval.index)).toEqual(
        plan.intervals.map((_, index) => index),
      );
      expect(new Set(plan.intervals.map((interval) => interval.id)).size).toBe(
        plan.intervals.length,
      );
      // Durations are derived, never stored.
      expect(plan.activeSeconds).toBe(
        plan.intervals.reduce((sum, interval) => sum + interval.durationSeconds, 0),
      );
      expect(plan.wallClockSeconds).toBe(plan.activeSeconds + plan.preparationSeconds);
      // Workouts are back-to-back: rest is an explicit interval, not a gap.
      expect(plan.transitionSeconds).toBe(0);
      // Only the first interval needs "get ready".
      expect(plan.intervals[0]!.preparationSeconds).toBeGreaterThan(0);
      expect(plan.intervals.slice(1).every((interval) => interval.preparationSeconds === 0)).toBe(
        true,
      );
      // A session never counts down through a trailing rest.
      expect(plan.intervals[plan.intervals.length - 1]!.exerciseId).not.toBe('workout-rest');
    }
  });

  it('queues work and rest for every circuit round, plus the between-round rest', () => {
    const plan = buildWorkoutPlan(workout('hiit-36'), exerciseById);
    const circuit = plan.intervals.filter((interval) => interval.id.startsWith('circuit.'));

    const work = circuit.filter((interval) => interval.exerciseId !== 'workout-rest');
    const roundRests = circuit.filter((interval) => interval.id.includes('.round'));

    expect(work).toHaveLength(18); // 6 movements × 3 rounds
    expect(circuit.length).toBe(18 + 18 + 2); // work + per-work rest + between rounds
    expect(roundRests).toHaveLength(2);
    expect(roundRests.every((interval) => interval.durationSeconds === 90)).toBe(true);
    expect(
      circuit
        .filter((interval) => interval.exerciseId === 'workout-rest' && !interval.id.includes('.round'))
        .every((interval) => interval.durationSeconds === 30),
    ).toBe(true);
  });

  it('builds a full session that runs about 36 minutes', () => {
    const plan = buildWorkoutPlan(workout('hiit-36'), exerciseById);
    expect(plan.wallClockSeconds).toBeGreaterThanOrEqual(33 * 60);
    expect(plan.wallClockSeconds).toBeLessThanOrEqual(38 * 60);
  });

  it('keeps the short session compact', () => {
    const plan = buildWorkoutPlan(workout('hiit-10'), exerciseById);
    expect(plan.wallClockSeconds).toBeGreaterThanOrEqual(9 * 60);
    expect(plan.wallClockSeconds).toBeLessThanOrEqual(14 * 60);
  });
});

describe('skipping builder', () => {
  it('uses the chosen work, rest and rounds, with no rest after the last set', () => {
    const settings = { workSeconds: 40, restSeconds: 20, rounds: 8 };
    const plan = buildSkippingPlan(settings, exerciseById);

    expect(plan.intervals).toHaveLength(15); // 8 work + 7 rests
    expect(plan.intervals.filter((interval) => interval.exerciseId === 'skipping')).toHaveLength(8);
    expect(plan.intervals.filter((interval) => interval.exerciseId === 'workout-rest')).toHaveLength(
      7,
    );
    expect(plan.activeSeconds).toBe(8 * 40 + 7 * 20);
    expect(plan.wallClockSeconds).toBe(skippingSeconds(settings));
    expect(plan.intervals[plan.intervals.length - 1]!.exerciseId).toBe('skipping');
  });

  it('allows continuous skipping with no rest at all', () => {
    const plan = buildSkippingPlan({ ...DEFAULT_SKIPPING, restSeconds: 0 }, exerciseById);
    expect(plan.intervals.every((interval) => interval.exerciseId === 'skipping')).toBe(true);
    expect(plan.intervals).toHaveLength(DEFAULT_SKIPPING.rounds);
  });

  it('labels rest intervals and numbers the next set in the cue', () => {
    const plan = buildSkippingPlan(
      { workSeconds: 30, restSeconds: 15, rounds: 2 },
      exerciseById,
    );
    const rest = plan.intervals.find((interval) => interval.exerciseId === 'workout-rest');
    expect(rest?.label).toBe('Rest');
    expect(rest?.cue).toContain('Set 2 of 2');
  });
});
