/**
 * The bundled catalog.
 *
 * Content is compiled in at build time and read fully offline. SQLite stores
 * only catalog metadata and user data; the bundled source stays the fallback
 * read path if a future catalog update fails to apply.
 */
import type {
  Exercise,
  IllustrationSpec,
  Session,
  SessionCategory,
} from '@/domain/content';
import { buildSessionPlan, type BuiltSessionPlan } from '@/domain/plan';

import { sessionCategories } from './categories';
import { coreExercises } from './exercises';
import { mobilityExercises } from './exercisesMobility';
import { morningExercises } from './exercisesMorning';
import { workoutExercises } from './exercisesWorkout';
import { yogaExercises } from './exercisesYoga';
import { illustrations } from './illustrations';
import { sessions } from './sessions';
import { workoutPlans } from './workouts';

/** Bump when bundled content changes so seeded metadata can be reconciled. */
export const CATALOG_VERSION = '1.0.0';
export const CATALOG_SCHEMA_VERSION = 1;

export const allExercises: readonly Exercise[] = [
  ...coreExercises,
  ...mobilityExercises,
  ...morningExercises,
  ...workoutExercises,
  ...yogaExercises,
];
export const allSessions: readonly Session[] = sessions;
export const allIllustrations: readonly IllustrationSpec[] = illustrations;
export const allCategories: readonly SessionCategory[] = sessionCategories;
export const allWorkouts = workoutPlans;
export const workoutById: ReadonlyMap<string, (typeof workoutPlans)[number]> = new Map(
  workoutPlans.map((workout) => [workout.id, workout]),
);

export const exerciseById: ReadonlyMap<string, Exercise> = new Map(
  allExercises.map((exercise) => [exercise.id, exercise]),
);

export const sessionById: ReadonlyMap<string, Session> = new Map(
  allSessions.map((session) => [session.id, session]),
);

export const illustrationById: ReadonlyMap<string, IllustrationSpec> = new Map(
  allIllustrations.map((spec) => [spec.id, spec]),
);

export const categoryById: ReadonlyMap<string, SessionCategory> = new Map(
  allCategories.map((category) => [category.id, category]),
);

export const publishedSessions: readonly Session[] = allSessions.filter((s) => s.published);

function buildAllPlans(): ReadonlyMap<string, BuiltSessionPlan> {
  const plans = new Map<string, BuiltSessionPlan>();
  for (const session of allSessions) {
    plans.set(session.id, buildSessionPlan(session, exerciseById));
  }
  return plans;
}

/** Built eagerly: a broken cross-reference is a build failure, not a runtime one. */
export const sessionPlans: ReadonlyMap<string, BuiltSessionPlan> = buildAllPlans();

export function getSessionPlan(sessionId: string): BuiltSessionPlan | null {
  return sessionPlans.get(sessionId) ?? null;
}

export function getExercise(exerciseId: string): Exercise | null {
  return exerciseById.get(exerciseId) ?? null;
}

export function getIllustration(illustrationId: string): IllustrationSpec | null {
  return illustrationById.get(illustrationId) ?? null;
}

export function getSession(sessionId: string): Session | null {
  return sessionById.get(sessionId) ?? null;
}

export function sessionsInCategory(categoryId: string): Session[] {
  return publishedSessions.filter((session) => session.categoryIds.includes(categoryId));
}

export function exercisesForSession(sessionId: string): Exercise[] {
  const plan = sessionPlans.get(sessionId);
  if (!plan) return [];
  const seen = new Set<string>();
  const result: Exercise[] = [];
  for (const interval of plan.plan.intervals) {
    if (seen.has(interval.exerciseId)) continue;
    seen.add(interval.exerciseId);
    const exercise = exerciseById.get(interval.exerciseId);
    if (exercise) result.push(exercise);
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* Search                                                                     */
/* -------------------------------------------------------------------------- */

/** Lowercased, punctuation-free, diacritic-free comparison form. */
export function normalizeSearchTerm(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function matchesEveryToken(haystack: string, tokens: string[]): boolean {
  return tokens.every((token) =>
    haystack.split(' ').some((word) => word.startsWith(token)),
  );
}

/**
 * Exercise search across title, aliases and body areas.
 * "legs up" finds "Legs Against wall"; "toss legs up" does too.
 */
export function searchExercises(query: string): Exercise[] {
  const normalized = normalizeSearchTerm(query);
  if (!normalized) return [...allExercises];
  const tokens = normalized.split(' ').filter(Boolean);

  const scored = allExercises.map((exercise) => {
    const title = normalizeSearchTerm(exercise.title);
    const aliases = exercise.aliases.map(normalizeSearchTerm);
    const areas = exercise.bodyAreas.map((area) => normalizeSearchTerm(area.replace(/-/g, ' ')));

    let score = 0;
    if (matchesEveryToken(title, tokens)) score += 3;
    if (aliases.some((alias) => matchesEveryToken(alias, tokens))) score += 3;
    if (areas.some((area) => matchesEveryToken(area, tokens))) score += 1;
    return { exercise, score };
  });

  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.exercise.title.localeCompare(b.exercise.title))
    .map((entry) => entry.exercise);
}

export function searchSessions(query: string): Session[] {
  const normalized = normalizeSearchTerm(query);
  if (!normalized) return [...publishedSessions];
  const tokens = normalized.split(' ').filter(Boolean);
  return publishedSessions.filter((session) => {
    const haystack = normalizeSearchTerm(
      [session.title, session.description, ...(session.legacyAliases ?? [])].join(' '),
    );
    return matchesEveryToken(haystack, tokens);
  });
}

/** Resolves a search-only legacy name (e.g. "Height Increase") to a session. */
export function findSessionByLegacyAlias(query: string): Session | null {
  const normalized = normalizeSearchTerm(query);
  return (
    publishedSessions.find((session) =>
      (session.legacyAliases ?? []).some((alias) => normalizeSearchTerm(alias) === normalized),
    ) ?? null
  );
}
