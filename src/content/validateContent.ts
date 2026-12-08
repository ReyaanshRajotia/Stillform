/**
 * Content validation. Runs in CI via `tests/unit/content.test.ts` and as
 * `npm run validate:content`.
 *
 * Nothing here touches the runtime: publishing invalid content is prevented at
 * the repo boundary, not defended against with runtime branches.
 */
import {
  exerciseSchema,
  illustrationSchema,
  reviewStatusOf,
  sessionCategorySchema,
  sessionSchema,
  type Exercise,
  type IllustrationSpec,
  type Session,
  type SessionCategory,
} from '@/domain/content';
import { isMirrorPair, visualSignature } from '@/domain/visualSignature';
import { buildSessionPlan } from '@/domain/plan';
import { findProhibitedClaims, PROHIBITED_CLAIM_PATTERNS } from '@/domain/safety';

export type ValidationResult = {
  errors: string[];
  warnings: string[];
};

/**
 * Legacy search aliases that intentionally contain a phrase the claim lint
 * otherwise rejects. Adding an entry here is a deliberate, reviewable act.
 * These strings are search-only and are never rendered as a product title.
 */
export const LEGACY_ALIAS_ALLOWLIST: readonly string[] = ['Height Increase'];

export type ContentInput = {
  exercises: readonly Exercise[];
  sessions: readonly Session[];
  illustrations: readonly IllustrationSpec[];
  categories: readonly SessionCategory[];
};

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) dupes.add(value);
    seen.add(value);
  }
  return [...dupes];
}

const MIN_MOVEMENTS = 5;
const MAX_MOVEMENTS = 12;
/**
 * The PRD asks for 5–20 minute sessions, but its own required library contains
 * Cool Down After a Run at 4:30 once a side-specific movement is authored as
 * two intervals. The floor is therefore 4 minutes, and the conflict is called
 * out in `src/content/README.md`.
 */
const MIN_ACTIVE_SECONDS = 4 * 60;
const MAX_ACTIVE_SECONDS = 20 * 60;

export function validateContent(input: ContentInput): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { exercises, sessions, illustrations, categories } = input;

  /* ------------------------- 1. Schema conformance ---------------------- */
  exercises.forEach((exercise, index) => {
    const result = exerciseSchema.safeParse(exercise);
    if (!result.success) {
      errors.push(`exercise[${index}] (${exercise.id}) failed schema: ${result.error.message}`);
    }
  });
  sessions.forEach((session, index) => {
    const result = sessionSchema.safeParse(session);
    if (!result.success) {
      errors.push(`session[${index}] (${session.id}) failed schema: ${result.error.message}`);
    }
  });
  illustrations.forEach((spec, index) => {
    const result = illustrationSchema.safeParse(spec);
    if (!result.success) {
      errors.push(`illustration[${index}] (${spec.id}) failed schema: ${result.error.message}`);
    }
  });
  categories.forEach((category, index) => {
    const result = sessionCategorySchema.safeParse(category);
    if (!result.success) {
      errors.push(`category[${index}] failed schema: ${result.error.message}`);
    }
  });

  /* ---------------------------- 2. Uniqueness --------------------------- */
  for (const dupe of duplicates(exercises.map((e) => e.id))) {
    errors.push(`duplicate exercise id: ${dupe}`);
  }
  for (const dupe of duplicates(sessions.map((s) => s.id))) {
    errors.push(`duplicate session id: ${dupe}`);
  }
  for (const dupe of duplicates(illustrations.map((i) => i.id))) {
    errors.push(`duplicate illustration id: ${dupe}`);
  }
  for (const dupe of duplicates(categories.map((c) => c.id))) {
    errors.push(`duplicate category id: ${dupe}`);
  }

  // Aliases must resolve to exactly one exercise, or search becomes a guess.
  const aliasOwners = new Map<string, string[]>();
  for (const exercise of exercises) {
    for (const alias of exercise.aliases) {
      const key = alias.trim().toLowerCase();
      aliasOwners.set(key, [...(aliasOwners.get(key) ?? []), exercise.id]);
    }
  }
  for (const [alias, owners] of aliasOwners) {
    if (owners.length > 1) {
      errors.push(`alias "${alias}" is used by ${owners.join(', ')}`);
    }
    if (owners.some((owner) => owner.trim().toLowerCase() === alias)) {
      errors.push(`alias "${alias}" duplicates an exercise id`);
    }
  }

  /* -------------------------- 3. Cross references ----------------------- */
  const exerciseIds = new Set(exercises.map((e) => e.id));
  const illustrationIds = new Set(illustrations.map((i) => i.id));
  const categoryIds = new Set(categories.map((c) => c.id));
  const referencedIllustrations = new Set<string>();

  for (const exercise of exercises) {
    if (!illustrationIds.has(exercise.illustrationId)) {
      errors.push(
        `exercise "${exercise.id}" references missing illustration "${exercise.illustrationId}"`,
      );
    }
    referencedIllustrations.add(exercise.illustrationId);
  }

  for (const spec of illustrations) {
    if (!referencedIllustrations.has(spec.id)) {
      errors.push(`illustration "${spec.id}" is orphaned (no exercise references it)`);
    }
  }

  for (const session of sessions) {
    for (const interval of session.intervals) {
      if (!exerciseIds.has(interval.exerciseId)) {
        errors.push(
          `session "${session.id}" interval "${interval.id}" references missing exercise "${interval.exerciseId}"`,
        );
      }
    }
    const intervalIds = session.intervals.map((i) => i.id);
    for (const dupe of duplicates(intervalIds)) {
      errors.push(`session "${session.id}" has duplicate interval id "${dupe}"`);
    }
    for (const categoryId of session.categoryIds) {
      if (!categoryIds.has(categoryId)) {
        errors.push(`session "${session.id}" references unknown category "${categoryId}"`);
      }
    }
    // A side-specific interval must be paired with its opposite side.
    for (const interval of session.intervals) {
      if (interval.laterality !== 'left' && interval.laterality !== 'right') continue;
      const opposite = interval.laterality === 'left' ? 'right' : 'left';
      const paired = session.intervals.some(
        (other) =>
          other.exerciseId === interval.exerciseId && other.laterality === opposite,
      );
      if (!paired) {
        errors.push(
          `session "${session.id}": "${interval.exerciseId}" has a ${interval.laterality} interval with no ${opposite} counterpart`,
        );
      }
    }
  }

  /* --------------------- 4. Guidance completeness ----------------------- */
  for (const exercise of exercises) {
    if (exercise.setup.length === 0 || exercise.setup.length > 3) {
      errors.push(`exercise "${exercise.id}" must have 1–3 setup steps`);
    }
    if (!exercise.sensationCue.trim()) {
      errors.push(`exercise "${exercise.id}" is missing a sensation cue`);
    }
    if (exercise.avoid.length === 0 && !exercise.modification) {
      errors.push(`exercise "${exercise.id}" needs an avoid note or a modification`);
    }
    if (exercise.mode === 'dynamic' && !exercise.cadence) {
      errors.push(`dynamic exercise "${exercise.id}" needs cadence guidance`);
    }
    if (exercise.bodyAreas.length === 0) {
      errors.push(`exercise "${exercise.id}" needs at least one body area`);
    }
  }

  for (const spec of illustrations) {
    if (spec.keyframes.length === 0) {
      errors.push(`illustration "${spec.id}" has no keyframes`);
      continue;
    }
    const times = spec.keyframes.map((k) => k.at);
    if (times[0] !== 0) {
      errors.push(`illustration "${spec.id}" must start at at=0`);
    }
    if (times.some((t, i) => i > 0 && t < (times[i - 1] ?? 0))) {
      errors.push(`illustration "${spec.id}" keyframes must be ordered by at`);
    }
    if (!spec.altText.trim()) {
      errors.push(`illustration "${spec.id}" is missing alt text`);
    }
    if (spec.loop !== 'hold-breath' && spec.loop !== 'still' && spec.keyframes.length < 2) {
      errors.push(`illustration "${spec.id}" animates but has fewer than 2 keyframes`);
    }
  }

  const poses = illustrations.map((spec) => spec.pose.trim().toLowerCase());
  for (const dupe of duplicates(poses)) {
    errors.push(`two illustrations share the same pose description: "${dupe}"`);
  }

  /* ------------------- 4b. Visual integrity ----------------------------- */
  //
  // The visual rules are data-driven and enforced here, at the repo boundary:
  // an unapproved or duplicate visual, a dynamic movement demonstrated with a
  // frozen pose, a wall pose drawn without a wall — none of it ships.

  const illustrationsById = new Map(illustrations.map((spec) => [spec.id, spec]));

  /** Declared contacts: the furniture a position visibly leans on. */
  const requiresWall = (exercise: Exercise) => exercise.equipment.includes('wall');
  const requiresChair = (exercise: Exercise) => exercise.equipment.includes('chair');

  /** Signature index for the uniqueness check below. */
  const signatureOwners = new Map<string, string[]>();
  const registerSignature = (signature: string, ownerId: string) => {
    signatureOwners.set(signature, [...(signatureOwners.get(signature) ?? []), ownerId]);
  };

  for (const spec of illustrations) {
    // Scene preset must match the declared furniture.
    const ctx = spec.context ?? [];
    if (ctx.includes('wall') && ctx.includes('chair')) {
      errors.push(`illustration "${spec.id}" declares both wall and chair context; pick one reference`);
    }

    // A hold must be stable: a single legible keyframe, not an animation.
    const isHold = spec.loop === 'hold-breath' || spec.loop === 'still';
    if (isHold && spec.keyframes.length !== 1) {
      errors.push(`illustration "${spec.id}" is a hold but carries ${spec.keyframes.length} keyframes; holds are one stable pose`);
    }
    // Animated loops need genuinely distinct keyframes, not a re-draw.
    if (!isHold) {
      if (spec.keyframes.length < 2) {
        errors.push(`illustration "${spec.id}" animates but has fewer than 2 keyframes`);
      }
      const first = JSON.stringify(spec.keyframes[0]?.j ?? {});
      const rootA = JSON.stringify(spec.keyframes[0]?.root ?? []);
      const distinct = spec.keyframes.some(
        (k, index) => index > 0 && (JSON.stringify(k.j) !== first || JSON.stringify(k.root) !== rootA),
      );
      if (!distinct) {
        errors.push(`illustration "${spec.id}" animates but every keyframe is identical`);
      }
    }

    registerSignature(visualSignature(spec), spec.id);
  }

  /** Mirror-pair signature collisions, resolved below. */
  const collisionOwners = new Map<string, string[]>();
  for (const [signature, owners] of signatureOwners) {
    if (owners.length <= 1) continue;
    const survivors: string[] = [];
    for (let i = 0; i < owners.length; i += 1) {
      const a = illustrationsById.get(owners[i]!);
      if (!a) continue;
      const mirrored = owners.some((ownerId, j) => {
        if (i === j) return false;
        const b = illustrationsById.get(ownerId);
        return b ? isMirrorPair(a, b) : false;
      });
      if (!mirrored) survivors.push(owners[i]!);
      else survivors.push(`${owners[i]} (mirrored)`);
    }
    if (survivors.length !== new Set(owners).size) {
      // Some, but not all, of the group are mirrored pairs: the non-mirrored
      // members still collide.
      const nonMirrored = survivors.filter((id) => !id.endsWith('(mirrored)'));
      if (nonMirrored.length > 1) {
        collisionOwners.set(signature, nonMirrored);
      }
    } else if (survivors.every((id) => !id.endsWith('(mirrored)'))) {
      collisionOwners.set(signature, owners);
    }
  }
  for (const [signature, owners] of collisionOwners) {
    errors.push(
      `visual signature ${signature} is shared by unrelated exercises: ${owners.join(', ')}`,
    );
  }

  for (const exercise of exercises) {
    const spec = illustrationsById.get(exercise.illustrationId);
    if (!spec) continue; // already reported as a missing reference

    if (reviewStatusOf(spec) !== 'approved') {
      errors.push(
        `exercise "${exercise.id}" references illustration "${spec.id}" whose reviewStatus is "${reviewStatusOf(spec)}"; published visuals must be approved`,
      );
    }

    // Furniture must match the declared equipment: a wall pose drawn without a
    // wall teaches the wrong setup.
    if (requiresWall(exercise) && !(spec.context ?? []).includes('wall')) {
      errors.push(`exercise "${exercise.id}" needs wall equipment but its illustration has no wall context`);
    }
    if (requiresChair(exercise) && !(spec.context ?? []).includes('chair')) {
      errors.push(`exercise "${exercise.id}" needs chair equipment but its illustration has no chair context`);
    }

    // A lying figure seen from the front cannot show a fold; the plan view is
    // the legitimate exception (a twist seen from above).
    if (
      (exercise.position === 'supine' || exercise.position === 'prone') &&
      spec.view === 'front' &&
      (spec.plane ?? 'ground') === 'ground'
    ) {
      errors.push(
        `exercise "${exercise.id}" is ${exercise.position} but its illustration draws the body from the front on the ground plane; use a side view or the plan plane`,
      );
    }
  }

  /* ------------------------- 5. Claims and naming ----------------------- */
  for (const exercise of exercises) {
    const hits = findProhibitedClaims([
      exercise.title,
      ...exercise.aliases,
      ...exercise.setup,
      ...exercise.avoid,
      exercise.sensationCue,
      ...(exercise.modification ? [exercise.modification] : []),
      ...(exercise.safetyNotes ?? []).map((note) => note.text),
    ]);
    for (const hit of hits) {
      errors.push(`exercise "${exercise.id}" contains a prohibited claim: "${hit}"`);
    }
  }

  for (const session of sessions) {
    const hits = findProhibitedClaims([
      session.title,
      session.description,
      ...session.intervals.flatMap((interval) => (interval.cue ? [interval.cue] : [])),
    ]);
    for (const hit of hits) {
      errors.push(`session "${session.id}" contains a prohibited claim: "${hit}"`);
    }

    // A legacy alias may only carry wording the claim lint rejects when it has
    // been deliberately allowlisted. Other legacy names are free to exist.
    for (const alias of session.legacyAliases ?? []) {
      const tripsLint = PROHIBITED_CLAIM_PATTERNS.some((pattern) => pattern.test(alias));
      if (tripsLint && !LEGACY_ALIAS_ALLOWLIST.includes(alias)) {
        errors.push(
          `session "${session.id}" legacy alias "${alias}" is not on the allowlist; add it deliberately`,
        );
      }
    }
    // The deprecated name must never be a primary title.
    if (PROHIBITED_CLAIM_PATTERNS.some((pattern) => pattern.test(session.title))) {
      errors.push(
        `session "${session.id}" uses prohibited wording in its public title: "${session.title}"`,
      );
    }
  }

  /* --------------------- 6. Session shape and totals -------------------- */
  for (const session of sessions) {
    const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
    const missing = session.intervals.some((i) => !exerciseMap.has(i.exerciseId));
    if (missing) continue; // already reported above

    const built = buildSessionPlan(session, exerciseMap);
    const movements = new Set(session.intervals.map((i) => i.exerciseId)).size;

    if (movements < MIN_MOVEMENTS || movements > MAX_MOVEMENTS) {
      errors.push(
        `session "${session.id}" has ${movements} movements; expected ${MIN_MOVEMENTS}–${MAX_MOVEMENTS}`,
      );
    }
    if (built.plan.activeSeconds < MIN_ACTIVE_SECONDS || built.plan.activeSeconds > MAX_ACTIVE_SECONDS) {
      errors.push(
        `session "${session.id}" active duration ${built.plan.activeSeconds}s is outside ${MIN_ACTIVE_SECONDS}–${MAX_ACTIVE_SECONDS}s`,
      );
    }

    // Totals are derived: this asserts the derivation, not a hand-written number.
    const summed = session.intervals.reduce((sum, i) => sum + i.durationSeconds, 0);
    if (summed !== built.plan.activeSeconds) {
      errors.push(`session "${session.id}" active total does not equal the sum of its intervals`);
    }
    const expectedWallClock =
      summed +
      session.intervals.reduce((sum, i) => sum + i.preparationSeconds, 0) +
      session.intervals
        .slice(0, Math.max(0, session.intervals.length - 1))
        .reduce((sum, i) => sum + i.transitionSeconds, 0);
    if (expectedWallClock !== built.plan.wallClockSeconds) {
      errors.push(
        `session "${session.id}" wall-clock estimate ${built.plan.wallClockSeconds}s does not match ${expectedWallClock}s`,
      );
    }

    if (session.published && built.cautions.length === 0 && built.contraindications.length === 0) {
      warnings.push(
        `session "${session.id}" is published with no cautions or contraindication tags`,
      );
    }
  }

  return { errors, warnings };
}
