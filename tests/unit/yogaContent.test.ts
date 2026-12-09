/**
 * Yoga content validation, run as a CI gate.
 *
 * The structural rules live in `validateYoga.ts`; this file runs them and adds
 * the assertions that are about the *corpus* rather than one program: that the
 * three programs exist with the right shape, that review days are where they
 * should be, and that "30 days" means thirty authored sessions rather than one
 * session rendered thirty times.
 */
import { exerciseById, illustrationById } from '@/content/catalog';
import { yogaAsanaGraph, yogaPrograms, yogaPreviewExercises } from '@/content/yoga';
import { daySignature, validateYogaContent } from '@/content/validateYoga';
import { PROGRAM_LENGTH_DAYS, RECOVERY_DAY_NUMBERS } from '@/domain/yoga';

describe('yoga content', () => {
  const result = validateYogaContent({
    programs: yogaPrograms,
    asanas: yogaAsanaGraph,
    exercises: exerciseById,
    illustrations: illustrationById,
  });

  it('passes every validation rule with no errors', () => {
    expect(result.errors).toEqual([]);
  });

  it('has no warnings that indicate dead content', () => {
    expect(result.warnings).toEqual([]);
  });

  it('ships the three programs with exactly thirty authored days each', () => {
    expect(yogaPrograms.map((program) => program.id)).toEqual([
      'yoga-foundations-30',
      'yoga-mobility-30',
      'yoga-balance-30',
    ]);
    for (const program of yogaPrograms) {
      expect(program.days).toHaveLength(PROGRAM_LENGTH_DAYS);
      expect(program.days.map((day) => day.dayNumber)).toEqual(
        Array.from({ length: PROGRAM_LENGTH_DAYS }, (_, index) => index + 1),
      );
    }
  });

  it('gates the balance program behind a declared baseline rather than a bare refusal', () => {
    const balance = yogaPrograms.find((program) => program.id === 'yoga-balance-30');
    expect(balance?.requiresCompletionOf?.programId).toBe('yoga-foundations-30');
    expect(balance?.requiresCompletionOf?.minCompletedDays).toBeGreaterThan(0);
    expect(balance?.requiresCompletionOf?.pathExplanation.length ?? 0).toBeGreaterThan(40);
  });

  it('puts a review day at 7, 14 and 21 in every program', () => {
    for (const program of yogaPrograms) {
      for (const number of RECOVERY_DAY_NUMBERS) {
        const day = program.days.find((candidate) => candidate.dayNumber === number);
        expect(day?.kind).toBe('recovery');
        expect(day?.advance).toBeUndefined();
        expect(day?.intensity).toBe('gentle');
      }
    }
  });

  it('never repeats a day signature, inside a program or across programs', () => {
    const seen = new Map<string, string>();
    const repeats: string[] = [];
    for (const program of yogaPrograms) {
      for (const day of program.days) {
        const signature = daySignature(day);
        const owner = seen.get(signature);
        // A signature is the sequence of asanas with their hold lengths, so a
        // collision means one day is another day's session re-labelled.
        if (owner) repeats.push(`${program.id} day ${day.dayNumber} repeats ${owner}`);
        seen.set(signature, `${program.id} day ${day.dayNumber}`);
      }
    }
    expect(repeats).toEqual([]);
    expect(seen.size).toBe(yogaPrograms.length * PROGRAM_LENGTH_DAYS);
  });

  it('introduces every asana on the day that unlocks it, never unannounced', () => {
    const early: string[] = [];
    for (const program of yogaPrograms) {
      for (const day of program.days) {
        const unlockedByThen = new Set([
          ...program.baselineAsanaIds,
          ...program.days
            .filter((other) => other.dayNumber <= day.dayNumber)
            .flatMap((other) => other.unlockCandidateIds),
        ]);
        for (const id of day.requiredAsanaIds) {
          if (!unlockedByThen.has(id)) {
            early.push(`${program.id} day ${day.dayNumber} uses ${id} before anything unlocks it`);
          }
        }
      }
    }
    expect(early).toEqual([]);
  });

  it('keeps every preview-only asana out of every published day', () => {
    const published = new Set(
      yogaPrograms.flatMap((program) => program.days.flatMap((day) => day.requiredAsanaIds)),
    );
    for (const exercise of yogaPreviewExercises) {
      expect(published.has(exercise.id)).toBe(false);
      expect(illustrationById.has(exercise.illustrationId)).toBe(false);
    }
  });

  it('keeps every higher-risk position preview-only and permanently locked', () => {
    const preview = yogaAsanaGraph.filter((node) => node.previewOnly);
    expect(preview.length).toBeGreaterThanOrEqual(5);
    for (const node of preview) {
      expect(node.reviewStatus).not.toBe('approved');
      expect(node.explanationKeys.locked.toLowerCase()).toMatch(/reference only|teacher|not offered/);
    }
    const inversions = preview.filter((node) => node.cautionTags.includes('inversion'));
    expect(inversions.length).toBeGreaterThan(0);
  });

  it('gives every asana an inspectable lock reason', () => {
    for (const node of yogaAsanaGraph) {
      expect(node.explanationKeys.locked.trim().length).toBeGreaterThan(10);
      expect(node.explanationKeys.unlocked.trim().length).toBeGreaterThan(10);
      expect(node.supportedModification.trim().length).toBeGreaterThan(10);
    }
  });
});
