/**
 * Progress, kept deliberately understated.
 *
 * No streaks, no scores, no shaming missed days: weekly minutes, a little
 * history and a body-area mix are enough. Everything is derived from completed
 * interval rows, never from mutable UI state.
 */
import { exerciseById } from '@/content/catalog';
import type { BodyArea } from '@/domain/content';
import { listCompletedRuns, secondsByExercise, type CompletedRunSummary } from '@/db/runRepository';

export type ProgressSummary = {
  /** Seconds of actual movement, all time. */
  totalSeconds: number;
  /** Seconds of actual movement in the last seven days. */
  weekSeconds: number;
  /** ISO timestamp of the most recent completed run, if any. */
  lastPracticedUtc: string | null;
  sessionsCompleted: number;
  recent: CompletedRunSummary[];
  /** Seconds per body area, quiet geometry rather than a heat scale. */
  bodyAreaSeconds: Partial<Record<BodyArea, number>>;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function summarizeBodyAreas(
  seconds: Record<string, number>,
): Partial<Record<BodyArea, number>> {
  const totals: Partial<Record<BodyArea, number>> = {};
  for (const [exerciseId, value] of Object.entries(seconds)) {
    const exercise = exerciseById.get(exerciseId);
    if (!exercise) continue;
    // A multi-area movement contributes to each of its areas equally: the mix
    // is a soft signal, not an accounting ledger.
    const share = value / exercise.bodyAreas.length;
    for (const area of exercise.bodyAreas) {
      totals[area] = (totals[area] ?? 0) + share;
    }
  }
  return totals;
}

export async function loadProgress(now = Date.now()): Promise<ProgressSummary> {
  const [recent, seconds] = await Promise.all([listCompletedRuns(30), secondsByExercise()]);

  const totalSeconds = recent.reduce((sum, run) => sum + run.actualSeconds, 0);
  const weekSeconds = recent
    .filter((run) => now - new Date(run.startedAtUtc).getTime() <= SEVEN_DAYS_MS)
    .reduce((sum, run) => sum + run.actualSeconds, 0);

  return {
    totalSeconds,
    weekSeconds,
    lastPracticedUtc: recent[0]?.completedAtUtc ?? recent[0]?.startedAtUtc ?? null,
    sessionsCompleted: recent.length,
    recent,
    bodyAreaSeconds: summarizeBodyAreas(seconds),
  };
}

/** "Last practised 3 days ago" — a statement, never a reproach. */
export function lastPracticedLabel(lastPracticedUtc: string | null, now = Date.now()): string {
  if (!lastPracticedUtc) return 'Not practised yet';
  const days = Math.floor((now - new Date(lastPracticedUtc).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'Last practised today';
  if (days === 1) return 'Last practised yesterday';
  if (days < 7) return `Last practised ${days} days ago`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? 'Last practised a week ago' : `Last practised ${weeks} weeks ago`;
}
