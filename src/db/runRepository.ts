/**
 * Session run persistence.
 *
 * A run owns an immutable plan snapshot: whatever the catalog does later, an
 * interrupted session resumes exactly as it started.
 */
import type { Laterality, PlayerPhase } from '@/domain';
import type { IntervalStatus } from '@/domain/player';
import type { RunPlan } from '@/domain/plan';

import { getDatabase } from './database';
import { RESUMABLE_STATUSES } from './schema';

export type PersistedInterval = {
  intervalId: string;
  exerciseId: string;
  laterality: Laterality;
  plannedSeconds: number;
  actualSeconds: number;
  status: IntervalStatus;
  completedAtUtc: string | null;
};

export type PersistedRun = {
  id: string;
  sessionId: string;
  status: PlayerPhase;
  phase: PlayerPhase;
  currentIntervalIndex: number;
  pendingIntervalIndex: number | null;
  phaseEndsAtMonotonicMs: number | null;
  /** Wall-clock mirror of the deadline, used to resume after a process restart. */
  phaseEndsAtUtc: string | null;
  phaseDurationMs: number;
  phaseRemainingMsAtPause: number | null;
  resumePhase: PlayerPhase | null;
  startedAtUtc: string;
  completedAtUtc: string | null;
  endedAtUtc: string | null;
  planSnapshot: RunPlan;
  overrideLog: unknown[];
  mood: string | null;
  catalogVersion: string;
  intervals: PersistedInterval[];
};

type RunRow = {
  id: string;
  session_id: string;
  status: string;
  phase: string;
  current_interval_index: number;
  pending_interval_index: number | null;
  phase_ends_at_monotonic_ms: number | null;
  phase_ends_at_utc: string | null;
  phase_duration_ms: number;
  phase_remaining_ms_at_pause: number | null;
  resume_phase: string | null;
  started_at_utc: string;
  completed_at_utc: string | null;
  ended_at_utc: string | null;
  plan_snapshot_json: string;
  override_log_json: string;
  mood: string | null;
  catalog_version: string;
};

type IntervalRow = {
  interval_id: string;
  exercise_id: string;
  laterality: string;
  planned_seconds: number;
  actual_seconds: number;
  status: string;
  completed_at_utc: string | null;
};

export type RunCheckpoint = {
  id: string;
  sessionId: string;
  phase: PlayerPhase;
  currentIntervalIndex: number;
  pendingIntervalIndex: number | null;
  phaseEndsAtMonotonicMs: number | null;
  phaseEndsAtUtc: string | null;
  phaseDurationMs: number;
  phaseRemainingMsAtPause: number | null;
  resumePhase: PlayerPhase | null;
  startedAtUtc: string;
  completedAtUtc: string | null;
  endedAtUtc: string | null;
  planSnapshot: RunPlan;
  overrideLogJson: string;
  catalogVersion: string;
  intervals: PersistedInterval[];
};

/**
 * Writes the whole run in one transaction. Called on start, on every phase
 * change, on any explicit control action, on background, and every 30s.
 */
export async function saveRun(checkpoint: RunCheckpoint): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO session_runs (
         id, session_id, status, phase, current_interval_index, pending_interval_index,
         phase_ends_at_monotonic_ms, phase_ends_at_utc, phase_duration_ms,
         phase_remaining_ms_at_pause, resume_phase,
         started_at_utc, completed_at_utc, ended_at_utc, plan_snapshot_json, override_log_json,
         catalog_version
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET
         status = excluded.status,
         phase = excluded.phase,
         current_interval_index = excluded.current_interval_index,
         pending_interval_index = excluded.pending_interval_index,
         phase_ends_at_monotonic_ms = excluded.phase_ends_at_monotonic_ms,
         phase_ends_at_utc = excluded.phase_ends_at_utc,
         phase_duration_ms = excluded.phase_duration_ms,
         phase_remaining_ms_at_pause = excluded.phase_remaining_ms_at_pause,
         resume_phase = excluded.resume_phase,
         completed_at_utc = excluded.completed_at_utc,
         ended_at_utc = excluded.ended_at_utc,
         override_log_json = excluded.override_log_json`,
      checkpoint.id,
      checkpoint.sessionId,
      checkpoint.phase,
      checkpoint.phase,
      checkpoint.currentIntervalIndex,
      checkpoint.pendingIntervalIndex,
      checkpoint.phaseEndsAtMonotonicMs,
      checkpoint.phaseEndsAtUtc,
      checkpoint.phaseDurationMs,
      checkpoint.phaseRemainingMsAtPause,
      checkpoint.resumePhase,
      checkpoint.startedAtUtc,
      checkpoint.completedAtUtc,
      checkpoint.endedAtUtc,
      JSON.stringify(checkpoint.planSnapshot),
      checkpoint.overrideLogJson,
      checkpoint.catalogVersion,
    );

    await db.runAsync('DELETE FROM session_run_intervals WHERE run_id = ?', checkpoint.id);

    for (const interval of checkpoint.intervals) {
      await db.runAsync(
        `INSERT INTO session_run_intervals (
           id, run_id, interval_id, exercise_id, laterality,
           planned_seconds, actual_seconds, status, completed_at_utc
         ) VALUES (?,?,?,?,?,?,?,?,?)`,
        `${checkpoint.id}:${interval.intervalId}`,
        checkpoint.id,
        interval.intervalId,
        interval.exerciseId,
        interval.laterality,
        interval.plannedSeconds,
        interval.actualSeconds,
        interval.status,
        interval.completedAtUtc,
      );
    }
  });
}

export async function recordMood(runId: string, mood: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE session_runs SET mood = ? WHERE id = ?', mood, runId);
}

export async function loadRun(runId: string): Promise<PersistedRun | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<RunRow>('SELECT * FROM session_runs WHERE id = ?', runId);
  if (!row) return null;
  const intervals = await db.getAllAsync<IntervalRow>(
    'SELECT * FROM session_run_intervals WHERE run_id = ? ORDER BY rowid ASC',
    runId,
  );
  return mapRun(row, intervals);
}

/** The most recent run that can still be resumed, for the "Continue" card. */
export async function findResumableRun(): Promise<PersistedRun | null> {
  const db = await getDatabase();
  const placeholders = RESUMABLE_STATUSES.map(() => '?').join(', ');
  const row = await db.getFirstAsync<RunRow>(
    `SELECT * FROM session_runs WHERE status IN (${placeholders}) ORDER BY started_at_utc DESC LIMIT 1`,
    ...RESUMABLE_STATUSES,
  );
  if (!row) return null;
  const intervals = await db.getAllAsync<IntervalRow>(
    'SELECT * FROM session_run_intervals WHERE run_id = ? ORDER BY rowid ASC',
    row.id,
  );
  return mapRun(row, intervals);
}

export type CompletedRunSummary = {
  id: string;
  sessionId: string;
  startedAtUtc: string;
  completedAtUtc: string | null;
  plannedSeconds: number;
  actualSeconds: number;
  completedIntervals: number;
  totalIntervals: number;
  mood: string | null;
};

export async function listCompletedRuns(limit = 50): Promise<CompletedRunSummary[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    session_id: string;
    started_at_utc: string;
    completed_at_utc: string | null;
    mood: string | null;
    planned: number;
    actual: number;
    completed: number;
    total: number;
  }>(
    `SELECT r.id, r.session_id, r.started_at_utc, r.completed_at_utc, r.mood,
            COALESCE(SUM(i.planned_seconds), 0) AS planned,
            COALESCE(SUM(i.actual_seconds), 0) AS actual,
            COALESCE(SUM(CASE WHEN i.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
            COUNT(i.id) AS total
     FROM session_runs r
     LEFT JOIN session_run_intervals i ON i.run_id = r.id
     WHERE r.status = 'completed'
     GROUP BY r.id
     ORDER BY r.started_at_utc DESC
     LIMIT ?`,
    limit,
  );
  return rows.map((row) => ({
    id: row.id,
    sessionId: row.session_id,
    startedAtUtc: row.started_at_utc,
    completedAtUtc: row.completed_at_utc,
    plannedSeconds: row.planned,
    actualSeconds: row.actual,
    completedIntervals: row.completed,
    totalIntervals: row.total,
    mood: row.mood,
  }));
}

/** Seconds held per exercise, for the understated body-area mix. */
export async function secondsByExercise(): Promise<Record<string, number>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ exercise_id: string; seconds: number }>(
    `SELECT i.exercise_id, COALESCE(SUM(i.actual_seconds), 0) AS seconds
     FROM session_run_intervals i
     JOIN session_runs r ON r.id = i.run_id
     WHERE r.status = 'completed'
     GROUP BY i.exercise_id`,
  );
  const result: Record<string, number> = {};
  for (const row of rows) result[row.exercise_id] = row.seconds;
  return result;
}

export async function totalCompletedSeconds(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ seconds: number }>(
    `SELECT COALESCE(SUM(i.actual_seconds), 0) AS seconds
     FROM session_run_intervals i
     JOIN session_runs r ON r.id = i.run_id
     WHERE r.status = 'completed'`,
  );
  return row?.seconds ?? 0;
}

export async function deleteAllRuns(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM session_run_intervals');
    await db.runAsync('DELETE FROM session_runs');
  });
}

/** Full local export. v1 keeps everything on the device; this is the escape hatch. */
export async function exportAll(): Promise<string> {
  const db = await getDatabase();
  const runs = await db.getAllAsync<RunRow>('SELECT * FROM session_runs ORDER BY started_at_utc');
  const intervals = await db.getAllAsync<IntervalRow & { run_id: string }>(
    'SELECT * FROM session_run_intervals',
  );
  return JSON.stringify(
    {
      exportedAtUtc: new Date().toISOString(),
      version: 1,
      runs: runs.map((row) => mapRun(row, intervals.filter((i) => i.run_id === row.id))),
    },
    null,
    2,
  );
}

function mapRun(row: RunRow, intervals: IntervalRow[]): PersistedRun {
  return {
    id: row.id,
    sessionId: row.session_id,
    status: row.status as PlayerPhase,
    phase: row.phase as PlayerPhase,
    currentIntervalIndex: row.current_interval_index,
    pendingIntervalIndex: row.pending_interval_index,
    phaseEndsAtMonotonicMs: row.phase_ends_at_monotonic_ms,
    phaseEndsAtUtc: row.phase_ends_at_utc,
    phaseDurationMs: row.phase_duration_ms,
    phaseRemainingMsAtPause: row.phase_remaining_ms_at_pause,
    resumePhase: row.resume_phase as PlayerPhase | null,
    startedAtUtc: row.started_at_utc,
    completedAtUtc: row.completed_at_utc,
    endedAtUtc: row.ended_at_utc,
    planSnapshot: JSON.parse(row.plan_snapshot_json) as RunPlan,
    overrideLog: JSON.parse(row.override_log_json) as unknown[],
    mood: row.mood,
    catalogVersion: row.catalog_version,
    intervals: intervals.map((interval) => ({
      intervalId: interval.interval_id,
      exerciseId: interval.exercise_id,
      laterality: interval.laterality as Laterality,
      plannedSeconds: interval.planned_seconds,
      actualSeconds: interval.actual_seconds,
      status: interval.status as IntervalStatus,
      completedAtUtc: interval.completed_at_utc,
    })),
  };
}
