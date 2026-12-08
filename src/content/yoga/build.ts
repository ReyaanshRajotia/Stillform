/**
 * Yoga day authoring kit.
 *
 * A day is written as three short sequences — warm-up, main, cooldown — plus a
 * lower-load `ease` path that every program can fall back to. Two of the fields
 * are *derived* rather than hand-maintained, because a hand-written total is a
 * number that can silently drift from the session it describes:
 *
 *  - `requiredAsanaIds` is the union of every sequence, including the variants;
 *  - `kind` follows the scheduled review days rather than the author's memory.
 *
 * `advance` is expressed with one of two helpers, so the "increase only one
 * variable, and never by more than 10%" rule is visible in the content instead
 * of being an implicit convention:
 *
 *  - `longer` moves the *duration* variable: identical sequence, one step
 *    lengthened.
 *  - `swapped` moves the *complexity* variable: identical duration, exactly one
 *    step replaced by a different asana.
 *
 * The Yoga validator re-derives both and rejects an advance that does neither,
 * does both, or exceeds the cap.
 */
import type { Contraindication } from '@/domain/content';
import {
  isScheduledRecoveryDay,
  type YogaCapability,
  type YogaDay,
  type YogaProgramId,
  type YogaStep,
} from '@/domain/yoga';

/** One authored step: asana id, hold length, and whether it runs each side. */
export const s = (asana: string, seconds: number, perSide = false): YogaStep => ({
  asana,
  seconds,
  ...(perSide ? { perSide: true } : {}),
});

export type DayInput = {
  dayNumber: number;
  title: string;
  objective: string;
  intensity?: 'gentle' | 'moderate';
  warmup: YogaStep[];
  main: YogaStep[];
  cooldown?: YogaStep[];
  /** The repeat/recovery path: lower load, same movement vocabulary. */
  ease: YogaStep[];
  /** Same sequence with one variable moved, built by `longer` or `swapped`. */
  advance?: YogaStep[];
  /** Required when there is no advance variant, so the absence is explained. */
  noAdvanceReason?: string;
  /** Asanas this day may unlock when the feedback supports progressing. */
  unlock?: string[];
  capabilities?: YogaCapability[];
  caution?: Contraindication[];
};

/** Duration variable: identical sequence, one step lengthened. */
export function longer(main: YogaStep[], asana: string, seconds: number): YogaStep[] {
  return main.map((step) => (step.asana === asana ? { ...step, seconds: step.seconds + seconds } : step));
}

/** Complexity variable: identical duration, one step replaced. */
export function swapped(main: YogaStep[], from: string, to: string): YogaStep[] {
  return main.map((step) => (step.asana === from ? { ...step, asana: to } : step));
}

export function dayFactory(programId: YogaProgramId) {
  return function day(input: DayInput): YogaDay {
    const review = isScheduledRecoveryDay(input.dayNumber);
    const cooldown = input.cooldown ?? [];
    const everyStep = [
      ...input.warmup,
      ...input.main,
      ...cooldown,
      ...input.ease,
      ...(input.advance ?? []),
    ];
    return {
      id: `${programId}:d${String(input.dayNumber).padStart(2, '0')}`,
      dayNumber: input.dayNumber,
      title: input.title,
      objective: input.objective,
      kind: review ? 'recovery' : 'practice',
      intensity: input.intensity ?? 'gentle',
      warmup: input.warmup,
      main: input.main,
      cooldown,
      ease: input.ease,
      // A review day lowers load and revisits control; it never carries an
      // advance, whatever the author passes in.
      ...(review || !input.advance ? {} : { advance: input.advance }),
      ...(review || !input.advance
        ? {
            noAdvanceReason:
              input.noAdvanceReason ??
              (review
                ? 'Review days lower the load and revisit control and breath, so nothing is added today.'
                : 'This day has no advance variation; it is already at the level it teaches.'),
          }
        : {}),
      unlockCandidateIds: input.unlock ?? [],
      requiredAsanaIds: [...new Set(everyStep.map((step) => step.asana))],
      requiredCapabilities: input.capabilities ?? [],
      cautionTags: input.caution ?? [],
      reviewStatus: 'approved',
    } as YogaDay;
  };
}
