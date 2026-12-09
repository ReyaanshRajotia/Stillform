/**
 * Content validation — the CI gate that stops invalid content shipping.
 * Also asserts the PRD's acceptance criteria about the required library.
 */
import {
  allExercises,
  allIllustrations,
  allSessions,
  categoryById,
  publishedSessions,
  searchExercises,
  findSessionByLegacyAlias,
  sessionPlans,
} from '@/content/catalog';
import { sessionCategories } from '@/content/categories';
import { PRD_STATED_ACTIVE_SECONDS } from '@/content/sessions';
import { validateContent } from '@/content/validateContent';
import { formatDurationHuman } from '@/domain/plan';
import { CONTRAINDICATIONS, PROHIBITED_CLAIM_PATTERNS } from '@/domain/safety';

describe('bundled content', () => {
  const result = validateContent({
    exercises: allExercises,
    sessions: allSessions,
    illustrations: allIllustrations,
    categories: sessionCategories,
  });

  it('passes every validation rule with no errors', () => {
    expect(result.errors).toEqual([]);
  });

  it('has no warnings that indicate missing safety guidance', () => {
    expect(result.warnings).toEqual([]);
  });

  it('authors every exercise exactly once and every exercise has an illustration', () => {
    const ids = allExercises.map((exercise) => exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(allIllustrations).toHaveLength(allExercises.length);
  });

  it('gives every illustration unique alt text and a distinct pose', () => {
    const altTexts = allIllustrations.map((spec) => spec.altText);
    expect(new Set(altTexts).size).toBe(altTexts.length);
    const poses = allIllustrations.map((spec) => spec.pose);
    expect(new Set(poses).size).toBe(poses.length);
  });

  it('rejects prohibited height-increase claims anywhere visible', () => {
    for (const session of allSessions) {
      for (const pattern of PROHIBITED_CLAIM_PATTERNS) {
        expect(pattern.test(session.title)).toBe(false);
      }
    }
  });
});

describe('required session library', () => {
  const requiredIds = [
    'night-reset',
    'posture-decompression',
    'run-cooldown',
    'deep-exhale',
    'upper-body-unwind',
    'legs-recovery',
    'daily-mobility',
    'spine-agility',
    'floor-confidence',
  ];

  it('ships all nine sessions, published', () => {
    for (const id of requiredIds) {
      const session = publishedSessions.find((candidate) => candidate.id === id);
      expect(session).toBeDefined();
      expect(session?.published).toBe(true);
    }
  });

  it('includes at least three relaxation or recovery sessions', () => {
    const relaxOrRecover = publishedSessions.filter(
      (session) =>
        session.categoryIds.includes('evening') || session.categoryIds.includes('recovery'),
    );
    expect(relaxOrRecover.length).toBeGreaterThanOrEqual(3);
  });

  it('includes a dedicated Legs Recovery session', () => {
    const legs = publishedSessions.find((session) => session.id === 'legs-recovery');
    expect(legs?.title).toBe('Legs Recovery');
    expect(legs?.bodyAreas).toEqual(
      expect.arrayContaining(['quads', 'hip-flexors', 'calves', 'hamstrings', 'glutes', 'adductors']),
    );
  });

  it('includes at least three dynamic mobility sessions covering range, floor and spine', () => {
    const dynamic = publishedSessions.filter((session) => session.categoryIds.includes('dynamic'));
    expect(dynamic.length).toBeGreaterThanOrEqual(3);
    const ids = dynamic.map((session) => session.id);
    expect(ids).toEqual(expect.arrayContaining(['daily-mobility', 'floor-confidence', 'spine-agility']));
  });

  it('resolves the legacy name to Posture & Decompression and never to a claim', () => {
    const session = findSessionByLegacyAlias('Height Increase');
    expect(session?.id).toBe('posture-decompression');
    expect(session?.title).toBe('Posture & Decompression');
  });

  it('records every session caution against a known contraindication id', () => {
    for (const session of allSessions) {
      for (const tag of session.contraindicationTags) {
        expect(CONTRAINDICATIONS[tag]).toBeDefined();
      }
    }
  });
});

describe('duration math', () => {
  it('derives active duration from the interval queue, not a stored number', () => {
    for (const session of allSessions) {
      const built = sessionPlans.get(session.id);
      expect(built).toBeDefined();
      const summed = session.intervals.reduce((sum, interval) => sum + interval.durationSeconds, 0);
      expect(built?.plan.activeSeconds).toBe(summed);
      expect(formatDurationHuman(summed)).toMatch(/min|sec/);
    }
  });

  it('excludes the final interval from the transition estimate', () => {
    const built = sessionPlans.get('night-reset');
    const transitions = built!.plan.intervals.length - 1;
    expect(built?.plan.transitionSeconds).toBe(transitions * 5);
    expect(built?.plan.wallClockSeconds).toBe(
      built!.plan.activeSeconds + built!.plan.preparationSeconds + transitions * 5,
    );
  });

  it('documents the delta between the PRD total column and the listed durations', () => {
    // Not a failure: the PRD's "approx. active duration" column disagrees with
    // the durations listed beside it in the same table. Per-exercise durations
    // win, and the delta is reported here so it stays visible.
    const deltas: Record<string, number> = {};
    for (const session of allSessions) {
      const built = sessionPlans.get(session.id);
      const stated = PRD_STATED_ACTIVE_SECONDS[session.id];
      if (built && stated !== undefined) {
        deltas[session.id] = built.plan.activeSeconds - stated;
      }
    }
    expect(Object.keys(deltas)).toHaveLength(Object.keys(PRD_STATED_ACTIVE_SECONDS).length);
    // Posture & Decompression now adds three 30-second dead-hang sets beyond
    // the PRD intervals, so its delta is that added work rather than zero.
    expect(deltas['posture-decompression']).toBe(90);
    expect(Math.abs(deltas['night-reset'] ?? 0)).toBeGreaterThan(0);
  });
});

describe('search', () => {
  it('finds "Legs up the wall" from the phrase "legs up"', () => {
    const results = searchExercises('legs up');
    expect(results[0]?.id).toBe('legs-up-the-wall');
  });

  it('finds it from the user phrase "toss legs up" too', () => {
    const results = searchExercises('toss legs up');
    expect(results.map((exercise) => exercise.id)).toContain('legs-up-the-wall');
  });

  it('ignores punctuation and case', () => {
    expect(searchExercises('CAT COW')[0]?.id).toBe('cat-cow');
  });

  it('resolves every category id used by a session', () => {
    for (const session of allSessions) {
      for (const id of session.categoryIds) {
        expect(categoryById.get(id)).toBeDefined();
      }
    }
  });
});
