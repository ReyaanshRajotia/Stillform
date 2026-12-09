/**
 * Progression engine tests.
 *
 * The engine decides what a person does next in a physical practice, so these
 * tests are written as the rules read: every branch of the rule table has a
 * case, and the four gaps the original specification left open (effort 1–2,
 * rule precedence, "advance variation *or* asana", and the deload reset) each
 * have one that would fail if the gap came back.
 */
import {
  asanaLockState,
  buildYogaDayPlan,
  completedDayCount,
  enrollmentCheck,
  hasStruggleSignal,
  initialProgramState,
  isYogaSessionId,
  isScheduledRecoveryDay,
  recommendForCurrentState,
  recordFeedback,
  resumeFromSafetyHold,
  unlockCandidates,
  yogaDayActiveSeconds,
  yogaDaySteps,
  yogaSessionId,
  yogaStepsToIntervals,
  type YogaAsanaNode,
  type YogaDay,
  type YogaFeedback,
  type YogaProgram,
  type YogaProgramState,
} from '@/domain/yoga';
import type { Exercise } from '@/domain/content';

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

const NOW = '2026-09-18T07:00:00.000Z';

function asana(id: string, overrides: Partial<YogaAsanaNode> = {}): YogaAsanaNode {
  return {
    id,
    level: 1,
    baseExpression: `${id} base expression`,
    prerequisiteAsanaIds: [],
    prerequisiteFlags: [],
    grantsFlags: [],
    unlockFeedback: {
      requiresSteadyBalance: true,
      requiresCalmBreath: true,
      maxEffort: 5,
    },
    cautionTags: [],
    supportedModification: `${id} on a support`,
    visualAssetId: `ill.${id}`,
    reviewStatus: 'approved',
    explanationKeys: {
      locked: `${id} unlocks after a steadier session.`,
      unlocked: `${id} variation unlocked.`,
    },
    programs: ['yoga-foundations-30'],
    baseline: false,
    previewOnly: false,
    ...overrides,
  };
}

const asanas: YogaAsanaNode[] = [
  asana('asana-a', { baseline: true, level: 1 }),
  asana('asana-b', { level: 2, prerequisiteAsanaIds: ['asana-a'] }),
  asana('asana-c', { level: 3, prerequisiteAsanaIds: ['asana-b'] }),
  asana('asana-balance', {
    level: 3,
    prerequisiteAsanaIds: ['asana-a'],
    prerequisiteFlags: ['supported-balance'],
  }),
  asana('asana-headstand', {
    level: 5,
    previewOnly: true,
    prerequisiteAsanaIds: ['asana-c'],
  }),
  asana('asana-reviewing', { level: 2, reviewStatus: 'in-review' }),
];

const asanaById = new Map(asanas.map((node) => [node.id, node]));

function day(dayNumber: number, overrides: Partial<YogaDay> = {}): YogaDay {
  const steps = [{ asana: 'asana-a', seconds: 60 }];
  return {
    id: `yoga-day-${String(dayNumber).padStart(2, '0')}`,
    dayNumber,
    title: `Day ${dayNumber}`,
    objective: `Objective for day ${dayNumber}`,
    kind: 'practice',
    intensity: 'gentle',
    warmup: steps,
    main: [{ asana: 'asana-b', seconds: 45, perSide: true }],
    cooldown: [{ asana: 'asana-a', seconds: 30 }],
    ease: [
      { asana: 'asana-a', seconds: 40 },
      { asana: 'asana-b', seconds: 30, perSide: true },
    ],
    unlockCandidateIds: [],
    requiredAsanaIds: ['asana-a', 'asana-b'],
    requiredCapabilities: [],
    cautionTags: [],
    reviewStatus: 'approved',
    ...overrides,
  };
}

const program: YogaProgram = {
  id: 'yoga-foundations-30',
  title: 'Foundations: Steady & Clear',
  subtitle: 'Breath, standing poses, gentle spinal movement',
  focus: 'Breath and simple flows',
  audience: 'Beginners and returning users',
  days: [
    day(1, { advance: [{ asana: 'asana-a', seconds: 70 }], unlockCandidateIds: ['asana-b'] }),
    day(2, { advance: [{ asana: 'asana-a', seconds: 70 }], unlockCandidateIds: ['asana-c'] }),
    day(3, { advance: [{ asana: 'asana-a', seconds: 70 }] }),
    day(4, { advance: [{ asana: 'asana-a', seconds: 70 }] }),
    day(5),
    day(6),
    day(7, {
      kind: 'recovery',
      intensity: 'gentle',
      title: 'Review & recovery',
      main: [{ asana: 'asana-a', seconds: 45 }],
      advance: undefined,
      noAdvanceReason: 'Day 7 is a review day.',
    }),
    day(8),
  ],
  baselineAsanaIds: ['asana-a'],
  baselineCapabilities: ['breath-basics'],
  equipment: ['mat'],
  reviewStatus: 'approved',
};

const exercises = new Map<string, Exercise>(
  ['asana-a', 'asana-b', 'asana-c'].map((id) => [
    id,
    {
      id,
      title: `Asana ${id.slice(-1).toUpperCase()}`,
      aliases: [],
      mode: 'static',
      position: 'standing',
      bodyAreas: ['hips'],
      equipment: ['mat'],
      defaultDurationSeconds: 60,
      setup: ['Stand tall'],
      sensationCue: 'A broad stretch',
      avoid: ['Do not force the range'],
      illustrationId: `ill.${id}`,
    } satisfies Exercise,
  ]),
);

function freshState(): YogaProgramState {
  return initialProgramState(program, NOW);
}

function feedback(overrides: Partial<YogaFeedback> = {}): YogaFeedback {
  return {
    runId: 'run-1',
    programId: 'yoga-foundations-30',
    dayNumber: 1,
    variant: 'base',
    completion: 'completed',
    effort: 4,
    comfort: 'comfortable',
    stability: 'steady',
    breath: 'calm',
    submittedAtUtc: NOW,
    ...overrides,
  };
}

function run(input: YogaProgramState, fb: YogaFeedback) {
  return recordFeedback({ state: input, program, asanaById }, fb);
}

/* -------------------------------------------------------------------------- */
/* Calendar, streaks and cold starts                                          */
/* -------------------------------------------------------------------------- */

describe('unlocks never come from the calendar', () => {
  it('recommends the current day at its base pace with nothing unlocked', () => {
    const state: YogaProgramState = { ...freshState(), currentDayNumber: 5 };
    const recommendation = recommendForCurrentState({ state, program, asanaById });

    expect(recommendation.reason).toBe('start');
    expect(recommendation.variant).toBe('base');
    expect(recommendation.unlockedAsanaId).toBeNull();
    expect(state.unlockedAsanaIds).toEqual(['asana-a']);
  });

  it('does not unlock anything merely because a day arrived', () => {
    // Day 12 has a candidate asana; arriving at it grants nothing.
    const state: YogaProgramState = { ...freshState(), currentDayNumber: 12 };
    const recommendation = recommendForCurrentState({
      state,
      program: {
        ...program,
        days: [...program.days, day(12, { unlockCandidateIds: ['asana-b'] })],
      },
      asanaById,
    });
    expect(recommendation.unlockedAsanaId).toBeNull();
    expect(state.unlockedAsanaIds).toEqual(['asana-a']);
  });
});

describe('safety hold', () => {
  it('grants no unlock and no increase, and holds the day', () => {
    const state = freshState();
    // Eligible in every other respect: completed, low effort, steady, calm.
    const outcome = run(state, feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }));

    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.unlockedAsanaIds).toEqual(['asana-a']);
    expect(outcome.state.safetyHold.active).toBe(true);
    expect(outcome.state.safetyHold.dayNumber).toBe(1);
    expect(outcome.state.currentDayNumber).toBe(1);
    expect(outcome.state.consecutiveAdvances).toBe(0);
    expect(outcome.recommendation.reason).toBe('safety-hold');
    expect(outcome.recommendation.variant).toBe('recovery');
  });

  it('is preserved, not silently cleared, on the next session', () => {
    const held = run(
      freshState(),
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    ).state;

    const recommendation = recommendForCurrentState({ state: held, program, asanaById });
    expect(recommendation.reason).toBe('safety-hold');
    expect(recommendation.safetyHoldActive).toBe(true);
    expect(recommendation.unlockedAsanaId).toBeNull();
    // Still on the same day, still nothing unlocked.
    expect(recommendation.dayNumber).toBe(1);
    expect(held.unlockedAsanaIds).toEqual(['asana-a']);
  });

  it('cannot be cleared by simply practising well', () => {
    const held = run(
      freshState(),
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    ).state;
    // The ordinary path is used, not the explicit resume path.
    const outcome = run(held, feedback({ dayNumber: 1 }));
    expect(outcome.state.safetyHold.active).toBe(true);
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.recommendation.safetyHoldActive).toBe(true);
    // Critically: the plan does not move on underneath the hold.
    expect(outcome.state.currentDayNumber).toBe(1);
    expect(outcome.state.days[0]?.status).toBe('repeated');
  });

  it('clears only through an explicit, later, pain-free check-in — and still grants nothing', () => {
    const held = run(
      freshState(),
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    ).state;

    const outcome = resumeFromSafetyHold(
      { state: held, program, asanaById },
      feedback({ dayNumber: 1, comfort: 'comfortable' }),
    );

    expect(outcome.state.safetyHold.active).toBe(false);
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.unlockedAsanaIds).toEqual(['asana-a']);
    expect(outcome.state.currentDayNumber).toBe(2);
    expect(outcome.recommendation.explanation).toContain('Safety hold released');
  });

  it('keeps the hold open if the resuming session also reports pain', () => {
    const held = run(
      freshState(),
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    ).state;
    const outcome = resumeFromSafetyHold(
      { state: held, program, asanaById },
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    );
    expect(outcome.state.safetyHold.active).toBe(true);
    expect(outcome.unlockedAsanaId).toBeNull();
  });

  it('blocks an otherwise eligible unlock while open', () => {
    const held = run(
      freshState(),
      feedback({ dayNumber: 1, comfort: 'pain-or-concerning' }),
    ).state;
    const candidates = unlockCandidates(held, program, asanaById);
    expect(candidates.map((node) => node.id)).not.toContain('asana-b');
  });
});

/* -------------------------------------------------------------------------- */
/* Repeat                                                                     */
/* -------------------------------------------------------------------------- */

describe('repeat rule', () => {
  it.each([
    ['partly completed', { completion: 'partly-completed' as const }],
    ['stopped', { completion: 'stopped' as const }],
    ['effort 8', { effort: 8 }],
    ['effort 10', { effort: 10 }],
    ['not steady', { stability: 'not-steady' as const }],
    ['strained breath', { breath: 'strained' as const }],
  ])('repeats the same day when %s', (_label, patch) => {
    const outcome = run(freshState(), feedback({ dayNumber: 3, ...patch }));

    expect(outcome.recommendation.reason).toBe('repeat-after-struggle');
    expect(outcome.recommendation.variant).toBe('repeat');
    expect(outcome.recommendation.dayNumber).toBe(3);
    expect(outcome.state.currentDayNumber).toBe(3);
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.consecutiveAdvances).toBe(0);
    expect(outcome.state.days[2]?.status).toBe('repeated');
  });

  it('reports which signals triggered the repeat', () => {
    const outcome = run(
      freshState(),
      feedback({ dayNumber: 3, stability: 'not-steady', breath: 'strained' }),
    );
    expect(outcome.recommendation.explanation).toContain('balance');
    expect(outcome.recommendation.explanation).toContain('breath');
  });

  it('takes precedence over an otherwise eligible advance (incomplete but easy)', () => {
    // Every advance condition except completion is satisfied.
    const fb = feedback({
      dayNumber: 1,
      completion: 'partly-completed',
      effort: 3,
      stability: 'steady',
      breath: 'calm',
    });
    expect(hasStruggleSignal(fb)).toBe(true);

    const outcome = run(freshState(), fb);
    expect(outcome.recommendation.reason).toBe('repeat-after-struggle');
    expect(outcome.unlockedAsanaId).toBeNull();
  });
});

/* -------------------------------------------------------------------------- */
/* Maintain, advance, deload                                                  */
/* -------------------------------------------------------------------------- */

describe('maintain rule', () => {
  it('continues at the base pace with no unlock at moderate effort', () => {
    const outcome = run(
      freshState(),
      feedback({ dayNumber: 4, effort: 6, stability: 'mostly-steady', breath: 'mostly-calm' }),
    );

    expect(outcome.recommendation.reason).toBe('maintain');
    expect(outcome.recommendation.variant).toBe('base');
    expect(outcome.recommendation.dayNumber).toBe(5);
    expect(outcome.state.currentDayNumber).toBe(5);
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.consecutiveAdvances).toBe(0);
  });

  it('catches effort 3-5 that is not fully steady', () => {
    // The original bands left this case undefined: too easy for "maintain"
    // 6–7, but not steady enough to advance.
    const outcome = run(
      freshState(),
      feedback({ dayNumber: 4, effort: 4, stability: 'mostly-steady', breath: 'calm' }),
    );
    expect(outcome.recommendation.reason).toBe('maintain');
    expect(outcome.unlockedAsanaId).toBeNull();
  });
});

describe('advance rule', () => {
  it('unlocks an eligible asana and explains it in plain language', () => {
    const outcome = run(freshState(), feedback({ dayNumber: 1, effort: 4 }));

    expect(outcome.recommendation.reason).toBe('advance-asana-unlock');
    expect(outcome.unlockedAsanaId).toBe('asana-b');
    expect(outcome.state.unlockedAsanaIds).toContain('asana-b');
    expect(outcome.state.unlockReasons['asana-b']).toContain('steady balance');
    expect(outcome.state.consecutiveAdvances).toBe(1);
  });

  it('prefers the durable asana unlock over an unlocked variation', () => {
    // Day 1 authors BOTH an advance variant and a reachable candidate.
    const outcome = run(freshState(), feedback({ dayNumber: 1 }));
    expect(outcome.recommendation.reason).toBe('advance-asana-unlock');
    expect(outcome.unlockedAsanaId).toBe('asana-b');
  });

  it('recommends the variation when no asana candidate is eligible', () => {
    const outcome = run(freshState(), feedback({ dayNumber: 3 }));

    expect(outcome.recommendation.reason).toBe('advance-variation');
    expect(outcome.recommendation.variant).toBe('advance');
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.consecutiveAdvances).toBe(1);
  });

  it('does not advance when the declared asana thresholds are not met', () => {
    // Thresholds are authored data: this node demands a lower effort.
    const strict = new Map(asanaById);
    strict.set('asana-b', asana('asana-b', { unlockFeedback: { requiresSteadyBalance: true, requiresCalmBreath: true, maxEffort: 3 } }));

    const outcome = recordFeedback(
      { state: freshState(), program, asanaById: strict },
      feedback({ dayNumber: 1, effort: 5 }),
    );
    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.recommendation.reason).toBe('advance-variation');
  });

  it('fills the undefined effort 1-2 gap: very easy still advances, but only on steady + calm', () => {
    const easy = run(freshState(), feedback({ dayNumber: 1, effort: 1 }));
    expect(easy.recommendation.reason).toBe('advance-asana-unlock');

    // The same effort without steadiness or calm breath must not advance.
    const unsteady = run(
      freshState(),
      feedback({ dayNumber: 1, effort: 2, stability: 'mostly-steady' }),
    );
    expect(unsteady.unlockedAsanaId).toBeNull();
    expect(unsteady.recommendation.reason).toBe('maintain');
  });

  it('explains a day that has nothing further to unlock', () => {
    const outcome = run(freshState(), feedback({ dayNumber: 5 }));
    expect(outcome.recommendation.reason).toBe('waiting-for-prerequisites');
    expect(outcome.recommendation.variant).toBe('base');
    expect(outcome.unlockedAsanaId).toBeNull();
  });
});

describe('deload rule', () => {
  it('recommends a recovery session after three consecutive advances', () => {
    let state = freshState();
    const reasons: string[] = [];

    for (const dayNumber of [1, 2, 3]) {
      const outcome = run(state, feedback({ dayNumber }));
      state = outcome.state;
      reasons.push(outcome.recommendation.reason);
    }

    expect(reasons).toEqual(['advance-asana-unlock', 'advance-asana-unlock', 'advance-variation']);
    expect(state.consecutiveAdvances).toBe(3);

    const fourth = run(state, feedback({ dayNumber: 4 }));
    expect(fourth.recommendation.reason).toBe('deload-after-advances');
    expect(fourth.recommendation.variant).toBe('recovery');
    expect(fourth.recommendation.explanation).toContain('three advancing sessions');
    // The counter restarts after the deload, or the user would be stuck.
    expect(fourth.state.consecutiveAdvances).toBe(0);
  });

  it('restarts the count after a session that does not advance', () => {
    const first = run(freshState(), feedback({ dayNumber: 1 }));
    expect(first.state.consecutiveAdvances).toBe(1);

    const moderate = run(first.state, feedback({ dayNumber: 2, effort: 7, stability: 'mostly-steady', breath: 'mostly-calm' }));
    expect(moderate.state.consecutiveAdvances).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/* Scheduled recovery days                                                    */
/* -------------------------------------------------------------------------- */

describe('scheduled recovery days', () => {
  it('marks days 7, 14 and 21', () => {
    expect([7, 14, 21].every(isScheduledRecoveryDay)).toBe(true);
    expect(isScheduledRecoveryDay(6)).toBe(false);
    expect(isScheduledRecoveryDay(8)).toBe(false);
  });

  it('recommends the recovery path regardless of prior advancement', () => {
    const state: YogaProgramState = {
      ...freshState(),
      currentDayNumber: 7,
      consecutiveAdvances: 3,
    };
    const recommendation = recommendForCurrentState({ state, program, asanaById });
    expect(recommendation.reason).toBe('scheduled-recovery');
    expect(recommendation.variant).toBe('recovery');
    expect(recommendation.unlockedAsanaId).toBeNull();
  });

  it('never unlocks, even on perfect feedback', () => {
    // Day 7 also authors a candidate asana; the review day must refuse it.
    const withCandidate = {
      ...program,
      days: program.days.map((entry) =>
        entry.dayNumber === 7 ? { ...entry, unlockCandidateIds: ['asana-b'] } : entry,
      ),
    };
    const outcome = recordFeedback(
      { state: freshState(), program: withCandidate, asanaById },
      feedback({ dayNumber: 7, effort: 3, stability: 'steady', breath: 'calm' }),
    );

    expect(outcome.unlockedAsanaId).toBeNull();
    expect(outcome.state.unlockedAsanaIds).toEqual(['asana-a']);
    expect(outcome.state.days[6]?.status).toBe('recovery');
    expect(outcome.state.consecutiveAdvances).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/* Prerequisite graph                                                         */
/* -------------------------------------------------------------------------- */

describe('asana prerequisite graph', () => {
  it('reports the missing prerequisite by name', () => {
    const state = freshState();
    const lock = asanaLockState(state, program, asanaById.get('asana-c')!, asanaById);
    expect(lock.unlocked).toBe(false);
    expect(lock.canUnlockNow).toBe(false);
    expect(lock.reason).toContain('asana-b');
  });

  it('reports a capability requirement separately from an asana requirement', () => {
    const state = freshState();
    const lock = asanaLockState(state, program, asanaById.get('asana-balance')!, asanaById);
    expect(lock.reason).toContain('supported balance');
    expect(lock.canUnlockNow).toBe(false);
  });

  it('becomes reachable once prerequisites are satisfied, and explains how it was unlocked', () => {
    const state: YogaProgramState = {
      ...freshState(),
      unlockedAsanaIds: ['asana-a', 'asana-b'],
      unlockReasons: {
        'asana-a': 'Available from the start of this program.',
        'asana-b': 'Unlocked because day 1 was completed with steady balance and calm breath.',
      },
    };
    const reached = asanaLockState(state, program, asanaById.get('asana-c')!, asanaById);
    expect(reached.canUnlockNow).toBe(true);
    expect(reached.unlocked).toBe(false);

    const unlocked = asanaLockState(state, program, asanaById.get('asana-b')!, asanaById);
    expect(unlocked.unlocked).toBe(true);
    expect(unlocked.reason).toContain('steady balance');
  });

  it('never exposes preview-only or in-review content as unlockable', () => {
    const headstand = asanaLockState(freshState(), program, asanaById.get('asana-headstand')!, asanaById);
    expect(headstand.canUnlockNow).toBe(false);
    expect(headstand.reason).toContain('qualified teacher');

    const reviewing = asanaLockState(freshState(), program, asanaById.get('asana-reviewing')!, asanaById);
    expect(reviewing.canUnlockNow).toBe(false);
    expect(reviewing.reason).toContain('reviewed');
  });

  it('never reports a lock reason as empty', () => {
    const state = freshState();
    for (const node of asanas) {
      expect(asanaLockState(state, program, node, asanaById).reason.length).toBeGreaterThan(0);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Determinism and enrollment                                                 */
/* -------------------------------------------------------------------------- */

describe('determinism', () => {
  it('produces identical output for identical input', () => {
    const a = run(freshState(), feedback({ dayNumber: 1 }));
    const b = run(freshState(), feedback({ dayNumber: 1 }));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('is order-independent for the same state (no hidden clock or counter)', () => {
    const base = initialProgramState(program, NOW);
    const first = run(base, feedback({ dayNumber: 2, effort: 7 }));
    const second = run(base, feedback({ dayNumber: 2, effort: 7 }));
    expect(second.state.currentDayNumber).toBe(first.state.currentDayNumber);
    expect(second.recommendation.explanation).toBe(first.recommendation.explanation);
  });
});

describe('enrollment gate', () => {
  const balanceProgram: YogaProgram = {
    ...program,
    id: 'yoga-balance-30',
    requiresCompletionOf: {
      programId: 'yoga-foundations-30',
      minCompletedDays: 10,
      pathExplanation: 'Balance builds on the Foundations baseline — 10 completed days there.',
    },
  };

  it('blocks a program whose baseline is not met, and says why', () => {
    const check = enrollmentCheck(balanceProgram, { 'yoga-foundations-30': 3 });
    expect(check.allowed).toBe(false);
    expect(check.explanation).toContain('10');
  });

  it('allows it once the baseline is met', () => {
    const check = enrollmentCheck(balanceProgram, { 'yoga-foundations-30': 10 });
    expect(check.allowed).toBe(true);
  });

  it('allows a program with no prerequisite', () => {
    expect(enrollmentCheck(program, {}).allowed).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* Plan building — the shipping player, not a second timer                    */
/* -------------------------------------------------------------------------- */

describe('day plan building', () => {
  it('expands a per-side asana into two sequential intervals', () => {
    const intervals = yogaStepsToIntervals([{ asana: 'asana-b', seconds: 45, perSide: true }]);
    expect(intervals.map((i) => i.laterality)).toEqual(['left', 'right']);
    expect(intervals.map((i) => i.id)).toEqual(['asana-b.left', 'asana-b.right']);
  });

  it('keeps interval ids unique when an asana repeats within one day', () => {
    const intervals = yogaStepsToIntervals([
      { asana: 'asana-a', seconds: 60 },
      { asana: 'asana-a', seconds: 30 },
    ]);
    expect(new Set(intervals.map((i) => i.id)).size).toBe(2);
  });

  it('runs the authored ease path for repeat and recovery', () => {
    const easy = yogaDaySteps(program.days[0]!, 'repeat');
    expect(easy).toEqual(program.days[0]!.ease);
    expect(yogaDaySteps(program.days[0]!, 'recovery')).toEqual(program.days[0]!.ease);
  });

  it('counts a per-side asana twice in the active total', () => {
    const authored = yogaDayActiveSeconds(program.days[1]!, 'base');
    // warmup 60 + main 45*2 + cooldown 30
    expect(authored).toBe(180);
  });

  it('builds a runnable plan through the existing session builder', () => {
    const plan = buildYogaDayPlan(program, program.days[1]!, 'base', exercises);

    expect(plan.programId).toBe('yoga-foundations-30');
    expect(plan.dayNumber).toBe(2);
    expect(plan.variant).toBe('base');
    expect(plan.plan.activeSeconds).toBe(180);
    // Four intervals: preparation on each (4×3) and a transition between each
    // adjacent pair (3×5).
    expect(plan.plan.wallClockSeconds).toBe(180 + 4 * 3 + 3 * 5);
    expect(plan.plan.intervals.map((i) => i.label)).toEqual([
      'Asana A',
      'Asana B, left side',
      'Asana B, right side',
      'Asana A',
    ]);
    expect(isYogaSessionId(plan.plan.sessionId)).toBe(true);
    expect(plan.plan.sessionId).toBe(yogaSessionId(program.days[1]!, 'base'));
  });

  it('refuses to build a plan that references an unknown asana', () => {
    expect(() => buildYogaDayPlan(program, program.days[0]!, 'base', new Map())).toThrow(
      /unknown asana/,
    );
  });

  it('counts completed practice days for the baseline requirement', () => {
    const state: YogaProgramState = {
      ...freshState(),
      days: freshState().days.map((entry) =>
        entry.dayNumber <= 2
          ? { ...entry, status: 'completed' as const }
          : entry.dayNumber === 3
            ? { ...entry, status: 'recovery' as const }
            : entry,
      ),
    };
    expect(completedDayCount(state)).toBe(3);
  });
});
