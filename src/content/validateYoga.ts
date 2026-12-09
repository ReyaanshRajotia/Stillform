/**
 * Yoga content validation.
 *
 * Runs in CI (`tests/unit/yogaContent.test.ts`) and as part of
 * `npm run validate:content`. Like the stretching validator, nothing here
 * touches the runtime: invalid Yoga content cannot ship.
 *
 * The rules that are unique to Yoga, and the reason each exists:
 *
 *  - **30 authored days, numbered 1–30.** Counting to 30 is not enough on its
 *    own — the distinctness rule below is what stops "30 days" being one day
 *    rendered thirty times.
 *  - **Day signatures are distinct within a program and across programs.** A
 *    signature is the sequence of asanas with their hold lengths, so a day that
 *    repeats another day's session verbatim is a build failure.
 *  - **Review days lower the load.** Days 7, 14 and 21 must be gentle, must
 *    carry no advance variant, must introduce nothing new, and must not be
 *    longer than the program's median practice day.
 *  - **`advance` moves exactly one variable.** Either the same sequence with one
 *    hold lengthened (the duration variable, capped at 10% of the day's total),
 *    or the same total duration with exactly one asana replaced (the complexity
 *    variable). Not both, and not neither.
 *  - **Nothing is used before it is unlockable.** Every asana in a day is
 *    either baseline or an unlock candidate of a day at or before it.
 *  - **Every published asana has an approved visual.** A day may not reference a
 *    preview-only asana or one with a missing illustration, because an
 *    unavailable visual blocks the session from starting.
 *  - **Unlock candidates are earned content, not calendar content.** Every
 *    non-baseline, non-preview node must be reachable, and its derived
 *    `visualAssetId` must match the exercise's own `illustrationId`.
 */
import type { Exercise, IllustrationSpec } from '@/domain/content';
import {
  PROGRAM_LENGTH_DAYS,
  RECOVERY_DAY_NUMBERS,
  yogaDayActiveSeconds,
  yogaStepsToIntervals,
  type YogaAsanaNode,
  type YogaDay,
  type YogaProgram,
} from '@/domain/yoga';

export type YogaValidationResult = {
  errors: string[];
  warnings: string[];
};

export type YogaContentInput = {
  programs: readonly YogaProgram[];
  asanas: readonly YogaAsanaNode[];
  exercises: ReadonlyMap<string, Exercise>;
  illustrations: ReadonlyMap<string, IllustrationSpec>;
};

const MIN_BASE_ACTIVE_SECONDS = 5 * 60;
const MAX_BASE_ACTIVE_SECONDS = 30 * 60;
/**
 * The shipping session schema requires at least five intervals, so a Yoga day
 * does too: it is converted into a Session and run by the same player.
 */
const MIN_INTERVALS = 5;
const MAX_INTERVALS = 44;
const MAX_ADVANCE_INCREASE_RATIO = 0.1;

/** The sequence and hold lengths that make one day different from another. */
export function daySignature(day: YogaDay): string {
  return [...day.warmup, ...day.main, ...day.cooldown]
    .map((step) => `${step.asana}:${step.seconds}${step.perSide ? '/side' : ''}`)
    .join('|');
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) out.add(value);
    seen.add(value);
  }
  return [...out];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

export function validateYogaContent(input: YogaContentInput): YogaValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { programs, asanas, exercises, illustrations } = input;
  const asanaById = new Map(asanas.map((node) => [node.id, node]));

  /* ------------------------- 1. the graph itself ------------------------ */
  for (const dupe of duplicates(asanas.map((node) => node.id))) {
    errors.push(`duplicate asana id in the graph: ${dupe}`);
  }
  for (const node of asanas) {
    for (const prereq of node.prerequisiteAsanaIds) {
      if (!asanaById.has(prereq)) {
        errors.push(`asana "${node.id}" lists unknown prerequisite "${prereq}"`);
      }
    }
    if (node.previewOnly && node.reviewStatus === 'approved') {
      errors.push(`asana "${node.id}" is preview-only but marked approved`);
    }
    // The visual asset id is derived from the exercise, so a drift between the
    // graph and the artwork is a build failure rather than a runtime surprise.
    const exercise = exercises.get(node.id);
    if (node.previewOnly) {
      if (exercise && illustrations.has(exercise.illustrationId)) {
        errors.push(
          `preview-only asana "${node.id}" has an approved illustration "${exercise.illustrationId}"; either publish it or remove the asset`,
        );
      }
      continue;
    }
    if (!exercise) {
      errors.push(`asana "${node.id}" has no exercise in the catalog`);
      continue;
    }
    if (node.visualAssetId !== exercise.illustrationId) {
      errors.push(
        `asana "${node.id}" asset id "${node.visualAssetId}" does not match the exercise's "${exercise.illustrationId}"`,
      );
    }
    if (!illustrations.has(exercise.illustrationId)) {
      errors.push(`asana "${node.id}" has no illustration "${exercise.illustrationId}"`);
    }
  }

  /* ------------------------ 2. program structure ------------------------ */
  const usedSignatures = new Map<string, string>();
  const unlockCandidatesByProgram = new Map<string, Set<string>>();
  const usedByProgram = new Map<string, Set<string>>();

  for (const program of programs) {
    const candidates = unlockCandidatesByProgram.get(program.id) ?? new Set<string>();
    unlockCandidatesByProgram.set(program.id, candidates);
    const used = usedByProgram.get(program.id) ?? new Set<string>();
    usedByProgram.set(program.id, used);

    if (program.days.length !== PROGRAM_LENGTH_DAYS) {
      errors.push(
        `program "${program.id}" has ${program.days.length} days; expected exactly ${PROGRAM_LENGTH_DAYS}`,
      );
    }
    const numbers = program.days.map((day) => day.dayNumber);
    if (numbers.join(',') !== [...numbers].sort((a, b) => a - b).join(',')) {
      errors.push(`program "${program.id}" days are not ordered by day number`);
    }
    if (new Set(numbers).size !== numbers.length) {
      errors.push(`program "${program.id}" has duplicate day numbers`);
    }
    for (let n = 1; n <= PROGRAM_LENGTH_DAYS; n += 1) {
      if (!numbers.includes(n)) {
        errors.push(`program "${program.id}" is missing day ${n}`);
      }
    }
    for (const dupe of duplicates(program.days.map((day) => day.id))) {
      errors.push(`program "${program.id}" has duplicate day id "${dupe}"`);
    }
    if (program.requiresCompletionOf) {
      const requirement = program.requiresCompletionOf;
      const target = programs.find((candidate) => candidate.id === requirement.programId);
      if (!target) {
        errors.push(
          `program "${program.id}" requires an unknown program "${requirement.programId}"`,
        );
      }
      if (requirement.minCompletedDays < 1 || requirement.minCompletedDays > PROGRAM_LENGTH_DAYS) {
        errors.push(
          `program "${program.id}" requires an impossible baseline of ${requirement.minCompletedDays} days`,
        );
      }
    }

    /* --------------------------- 3. each day --------------------------- */
    for (const day of program.days) {
      const where = `${program.id} day ${day.dayNumber}`;
      for (const id of day.unlockCandidateIds) {
        candidates.add(id);
        const node = asanaById.get(id);
        if (!node) {
          errors.push(`${where} lists unknown unlock candidate "${id}"`);
          continue;
        }
        if (!node.programs.includes(program.id)) {
          errors.push(`${where} unlocks "${id}", which is not part of "${program.id}"`);
        }
        if (node.previewOnly || node.reviewStatus !== 'approved') {
          errors.push(`${where} lists "${id}" as unlockable but it is not approved for release`);
        }
        const exercise = exercises.get(id);
        if (!exercise || !illustrations.has(exercise.illustrationId)) {
          errors.push(`${where} lists "${id}" as unlockable but it has no approved visual`);
        }
      }

      for (const id of day.requiredAsanaIds) {
        used.add(id);
        if (!asanaById.has(id)) {
          errors.push(`${where} uses asana "${id}" which is not in the unlock graph`);
        }
        const exercise = exercises.get(id);
        if (!exercise) {
          errors.push(`${where} uses asana "${id}" which has no exercise`);
          continue;
        }
        if (!illustrations.has(exercise.illustrationId)) {
          errors.push(
            `${where} uses asana "${id}" whose visual "${exercise.illustrationId}" is unavailable`,
          );
        }
      }

      const base = [...day.warmup, ...day.main, ...day.cooldown];
      const intervals = yogaStepsToIntervals(base);
      const active = yogaDayActiveSeconds(day, 'base');
      if (base.length === 0) {
        errors.push(`${where} has an empty base sequence`);
      }
      if (intervals.length < MIN_INTERVALS || intervals.length > MAX_INTERVALS) {
        errors.push(`${where} expands to ${intervals.length} intervals; expected ${MIN_INTERVALS}–${MAX_INTERVALS}`);
      }
      if (active < MIN_BASE_ACTIVE_SECONDS || active > MAX_BASE_ACTIVE_SECONDS) {
        errors.push(`${where} active duration ${active}s is outside ${MIN_BASE_ACTIVE_SECONDS}–${MAX_BASE_ACTIVE_SECONDS}s`);
      }

      const review = RECOVERY_DAY_NUMBERS.includes(day.dayNumber);
      if (day.kind === 'recovery' && !review) {
        errors.push(`${where} is authored as a review day but it is not one of the scheduled review days`);
      }
      if (review && day.kind !== 'recovery') {
        errors.push(`${where} must be authored as a review day`);
      }

      /* ------------------------ repeat variant ------------------------- */
      const ease = [...day.ease];
      if (yogaStepsToIntervals(ease).length < MIN_INTERVALS) {
        errors.push(`${where} ease path has too few steps to run`);
      }
      const easeSignature = ease.map((step) => `${step.asana}:${step.seconds}`).join('|');
      const baseSignature = base.map((step) => `${step.asana}:${step.seconds}`).join('|');
      if (easeSignature === baseSignature) {
        errors.push(`${where} ease path is identical to the base sequence; a repeat must lower the load`);
      }
      const easeDelta = yogaDayActiveSeconds(day, 'repeat') - active;
      if (!review && easeDelta >= 0) {
        errors.push(`${where} ease path (${easeDelta}s) is not shorter than the base sequence`);
      }
      for (const step of ease) {
        if (!asanaById.has(step.asana)) {
          errors.push(`${where} ease path uses asana "${step.asana}" which is not in the unlock graph`);
        }
      }

      /* ------------------------ advance variant ----------------------- */
      if (review) {
        if (day.advance) {
          errors.push(`${where} is a review day and must not carry an advance variant`);
        }
        if (!day.noAdvanceReason) {
          errors.push(`${where} is a review day and must explain why nothing is added`);
        }
        const newNode = base.some((step) => {
          const node = asanaById.get(step.asana);
          return node ? !node.baseline : false;
        });
        void newNode;
        for (const step of base) {
          const unlockedEarlier = program.days
            .filter((other) => other.dayNumber < day.dayNumber)
            .some((other) => other.unlockCandidateIds.includes(step.asana));
          const isBaseline = program.baselineAsanaIds.includes(step.asana);
          if (!isBaseline && !unlockedEarlier) {
            errors.push(
              `${where} introduces "${step.asana}", but a review day revisits instead of adding`,
            );
          }
        }
        const practiceActives = program.days
          .filter((other) => other.kind === 'practice')
          .map((other) => yogaDayActiveSeconds(other, 'base'));
        if (active > median(practiceActives)) {
          errors.push(
            `${where} is a review day but is longer (${active}s) than the median practice day (${median(practiceActives)}s)`,
          );
        }
      } else if (day.advance) {
        const advance = day.advance;
        const advanceActive = yogaDayActiveSeconds(day, 'advance');
        const sameAsanas =
          advance.length === day.main.length &&
          advance.every((step, index) => step.asana === day.main[index]!.asana);

        if (sameAsanas) {
          const changed = advance.filter(
            (step, index) => step.seconds !== day.main[index]!.seconds,
          );
          if (changed.length !== 1) {
            errors.push(
              `${where} advance moves the duration variable but changes ${changed.length} steps; exactly one is allowed`,
            );
          }
          if (advanceActive <= active) {
            errors.push(`${where} advance does not increase anything`);
          }
          if (advanceActive > active * (1 + MAX_ADVANCE_INCREASE_RATIO)) {
            errors.push(
              `${where} advance increases the day by ${(
                ((advanceActive - active) / active) * 100
              ).toFixed(1)}%, above the ${MAX_ADVANCE_INCREASE_RATIO * 100}% cap`,
            );
          }
          if (advance.some((step) => step.seconds <= 0)) {
            errors.push(`${where} advance has a non-positive hold`);
          }
        } else {
          if (advanceActive !== active) {
            errors.push(
              `${where} advance swaps an asana, so it must keep the same duration (${advanceActive}s vs ${active}s)`,
            );
          }
          const different = advance.filter(
            (step, index) => step.asana !== day.main[index]?.asana,
          );
          if (advance.length !== day.main.length || different.length !== 1) {
            errors.push(
              `${where} advance must change exactly one asana, or lengthen one step; it does neither`,
            );
          }
          for (const step of advance) {
            if (!asanaById.has(step.asana)) {
              errors.push(`${where} advance uses unknown asana "${step.asana}"`);
            }
          }
        }
      } else if (!day.noAdvanceReason) {
        errors.push(`${where} has no advance variant and no reason`);
      }

      /* ----------------------------- distinctness --------------------- */
      const signature = daySignature(day);
      const owner = `${program.id} day ${day.dayNumber}`;
      const previous = usedSignatures.get(signature);
      if (previous) {
        errors.push(`${owner} runs the same session as ${previous}`);
      } else {
        usedSignatures.set(signature, owner);
      }
    }

    /* ------------------ 4. unlocking order within a program -------------- */
    for (const day of program.days) {
      for (const id of day.requiredAsanaIds) {
        if (program.baselineAsanaIds.includes(id)) continue;
        const availableNow = program.days
          .filter((other) => other.dayNumber <= day.dayNumber)
          .some((other) => other.unlockCandidateIds.includes(id));
        if (!availableNow) {
          errors.push(
            `${program.id} day ${day.dayNumber} uses "${id}", which nothing unlocks by then`,
          );
        }
      }
    }
  }

  /* ------------------- 5. reachability across programs ------------------ */
  /**
   * A prerequisite chain that references a pose the program never teaches is a
   * dead node: it looks unlockable and never is. This walks each program's days
   * in order, accumulating what the baseline plus each day's unlock candidates
   * would grant, and fails any node still unreachable at the end.
   */
  for (const program of programs) {
    const unlocked = new Set(program.baselineAsanaIds);
    const flags = new Set(program.baselineCapabilities);
    const grant = (id: string) => {
      const node = asanaById.get(id);
      if (!node) return;
      for (const flag of node.grantsFlags) flags.add(flag);
    };
    for (const id of unlocked) grant(id);

    for (const day of program.days) {
      for (const id of day.unlockCandidateIds) {
        const node = asanaById.get(id);
        if (!node || unlocked.has(id)) continue;
        const ready =
          node.prerequisiteAsanaIds.every((prereq) => unlocked.has(prereq)) &&
          node.prerequisiteFlags.every((flag) => flags.has(flag));
        if (ready) {
          unlocked.add(id);
          grant(id);
        }
      }
    }

    for (const node of asanas) {
      if (node.previewOnly || node.baseline) continue;
      if (!node.programs.includes(program.id)) continue;
      if (!program.days.some((day) => day.unlockCandidateIds.includes(node.id))) continue;
      if (!unlocked.has(node.id)) {
        errors.push(
          `program "${program.id}" lists "${node.id}" as unlockable, but its prerequisites are never met in the program order`,
        );
      }
    }
  }

  /** Nodes that exist to be a prerequisite are exempt from the "practised" check. */
  const isPrerequisiteOfSomething = new Set(
    asanas.flatMap((node) => node.prerequisiteAsanaIds),
  );

  for (const program of programs) {
    for (const id of program.baselineAsanaIds) {
      const node = asanaById.get(id);
      if (!node) {
        errors.push(`program "${program.id}" baseline lists unknown asana "${id}"`);
        continue;
      }
      if (!node.programs.includes(program.id)) {
        errors.push(`program "${program.id}" baseline lists "${id}", which is not part of it`);
      }
      const exercise = exercises.get(id);
      if (!exercise || !illustrations.has(exercise.illustrationId)) {
        errors.push(`program "${program.id}" baseline asana "${id}" has no approved visual`);
      }
    }
    const candidates = unlockCandidatesByProgram.get(program.id) ?? new Set<string>();
    const used = usedByProgram.get(program.id) ?? new Set<string>();
    for (const id of candidates) {
      if (!used.has(id) && !isPrerequisiteOfSomething.has(id)) {
        warnings.push(
          `program "${program.id}" can unlock "${id}" but never practises it in a day`,
        );
      }
    }
  }

  return { errors, warnings };
}
