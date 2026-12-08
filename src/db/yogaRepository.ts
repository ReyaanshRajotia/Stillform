/**
 * Yoga progress persistence.
 *
 * Two tables, because the two things have different lifetimes: one enrollment
 * row per program (where the user is and whether a safety hold is open), and
 * one row per day (what happened on it). Re-running a day updates a day record
 * and never rewrites the enrollment's history.
 *
 * The *program definition* is bundled content, so the row stores only what the
 * user did — day numbers, variants, feedback and unlocks — and the day objects
 * are re-attached from the bundle on load. A content update therefore cannot
 * corrupt progress, and progress cannot silently invent a day that does not
 * exist in the program.
 *
 * Everything is written inside a transaction, so an interrupted write leaves
 * the previous, consistent state rather than half of a new one.
 */
import {
  initialProgramState,
  type YogaDayRecord,
  type YogaDayStatus,
  type YogaFeedback,
  type YogaProgram,
  type YogaProgramId,
  type YogaProgramState,
  type YogaRecommendation,
  type YogaSafetyHold,
  type YogaVariant,
} from '@/domain/yoga';

import { getDatabase } from './database';

type EnrollmentRow = {
  program_id: string;
  enrolled_at_utc: string;
  current_day_number: number;
  unlocked_asana_ids_json: string;
  unlock_reasons_json: string;
  safety_hold_active: number;
  safety_hold_since_utc: string | null;
  safety_hold_reason: string | null;
  safety_hold_day_number: number | null;
  consecutive_advances: number;
  last_recommendation_json: string | null;
  updated_at_utc: string;
};

type DayRow = {
  day_number: number;
  status: string;
  variant: string | null;
  completed_at_utc: string | null;
  feedback_json: string | null;
};

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/**
 * Rebuilds a program state from storage.
 *
 * Day records are merged onto the *bundled* day list rather than trusted as the
 * list itself: if a program grows a day, the new day appears as not-started
 * instead of being missing.
 */
export async function loadYogaProgramState(
  program: YogaProgram,
): Promise<YogaProgramState | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<EnrollmentRow>(
    'SELECT * FROM yoga_enrollments WHERE program_id = ?',
    program.id,
  );
  if (!row) return null;

  const dayRows = await db.getAllAsync<DayRow>(
    'SELECT day_number, status, variant, completed_at_utc, feedback_json FROM yoga_day_records WHERE program_id = ? ORDER BY day_number',
    program.id,
  );
  const stored = new Map(dayRows.map((day) => [day.day_number, day]));

  const days: YogaDayRecord[] = program.days.map((day) => {
    const record = stored.get(day.dayNumber);
    if (!record) {
      return {
        dayNumber: day.dayNumber,
        status: 'not-started',
        variant: null,
        completedAtUtc: null,
        feedback: null,
      };
    }
    return {
      dayNumber: record.day_number,
      status: record.status as YogaDayStatus,
      variant: (record.variant as YogaVariant | null) ?? null,
      completedAtUtc: record.completed_at_utc,
      feedback: parseJson<YogaFeedback | null>(record.feedback_json, null),
    };
  });

  const safetyHold: YogaSafetyHold = {
    active: row.safety_hold_active === 1,
    sinceUtc: row.safety_hold_since_utc,
    reason: row.safety_hold_reason,
    dayNumber: row.safety_hold_day_number,
  };

  return {
    programId: row.program_id as YogaProgramId,
    enrolledAtUtc: row.enrolled_at_utc,
    currentDayNumber: row.current_day_number,
    days,
    unlockedAsanaIds: parseJson<string[]>(row.unlocked_asana_ids_json, []),
    unlockReasons: parseJson<Record<string, string>>(row.unlock_reasons_json, {}),
    safetyHold,
    consecutiveAdvances: row.consecutive_advances,
    lastRecommendation: parseJson<YogaRecommendation | null>(row.last_recommendation_json, null),
    updatedAtUtc: row.updated_at_utc,
  };
}

/** Writes the enrollment and every day record in one transaction. */
export async function saveYogaProgramState(state: YogaProgramState): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO yoga_enrollments (
         program_id, enrolled_at_utc, current_day_number, unlocked_asana_ids_json,
         unlock_reasons_json, safety_hold_active, safety_hold_since_utc,
         safety_hold_reason, safety_hold_day_number, consecutive_advances,
         last_recommendation_json, updated_at_utc
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(program_id) DO UPDATE SET
         current_day_number = excluded.current_day_number,
         unlocked_asana_ids_json = excluded.unlocked_asana_ids_json,
         unlock_reasons_json = excluded.unlock_reasons_json,
         safety_hold_active = excluded.safety_hold_active,
         safety_hold_since_utc = excluded.safety_hold_since_utc,
         safety_hold_reason = excluded.safety_hold_reason,
         safety_hold_day_number = excluded.safety_hold_day_number,
         consecutive_advances = excluded.consecutive_advances,
         last_recommendation_json = excluded.last_recommendation_json,
         updated_at_utc = excluded.updated_at_utc`,
      state.programId,
      state.enrolledAtUtc,
      state.currentDayNumber,
      JSON.stringify(state.unlockedAsanaIds),
      JSON.stringify(state.unlockReasons),
      state.safetyHold.active ? 1 : 0,
      state.safetyHold.sinceUtc,
      state.safetyHold.reason,
      state.safetyHold.dayNumber,
      state.consecutiveAdvances,
      state.lastRecommendation ? JSON.stringify(state.lastRecommendation) : null,
      state.updatedAtUtc,
    );

    for (const day of state.days) {
      // Nothing is stored for a day that was never touched, so the table stays
      // a record of practice rather than a mirror of the whole program.
      if (day.status === 'not-started' && !day.feedback && !day.completedAtUtc) continue;
      await db.runAsync(
        `INSERT INTO yoga_day_records (
           program_id, day_number, status, variant, completed_at_utc, feedback_json
         ) VALUES (?,?,?,?,?,?)
         ON CONFLICT(program_id, day_number) DO UPDATE SET
           status = excluded.status,
           variant = excluded.variant,
           completed_at_utc = excluded.completed_at_utc,
           feedback_json = excluded.feedback_json`,
        state.programId,
        day.dayNumber,
        day.status,
        day.variant,
        day.completedAtUtc,
        day.feedback ? JSON.stringify(day.feedback) : null,
      );
    }
  });
}

/**
 * Creates a fresh enrollment, or returns the stored one. Enrollment is
 * idempotent so a double tap cannot reset progress.
 */
export async function enrollYogaProgram(
  program: YogaProgram,
  atUtc: string,
): Promise<YogaProgramState> {
  const existing = await loadYogaProgramState(program);
  if (existing) return existing;
  const state = initialProgramState(program, atUtc);
  await saveYogaProgramState(state);
  return state;
}

export async function listYogaEnrolledProgramIds(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ program_id: string }>(
    'SELECT program_id FROM yoga_enrollments ORDER BY enrolled_at_utc DESC',
  );
  return rows.map((row) => row.program_id);
}

/** Day numbers with a completed or reviewed outcome, per program. */
export async function countCompletedYogaDays(
  programId: YogaProgramId,
): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM yoga_day_records
     WHERE program_id = ? AND status IN ('completed', 'recovery')`,
    programId,
  );
  return row?.count ?? 0;
}

export async function deleteAllYogaData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM yoga_day_records');
    await db.runAsync('DELETE FROM yoga_enrollments');
  });
}

/**
 * Local export. The optional feedback note is included because it belongs to
 * the user on their own device — it is never sent anywhere, and it is never
 * interpreted as medical data.
 */
export async function exportYogaData(): Promise<string> {
  const db = await getDatabase();
  const enrollments = await db.getAllAsync<EnrollmentRow>('SELECT * FROM yoga_enrollments');
  const days = await db.getAllAsync<DayRow & { program_id: string }>(
    'SELECT * FROM yoga_day_records ORDER BY program_id, day_number',
  );
  return JSON.stringify(
    {
      exportedAtUtc: new Date().toISOString(),
      version: 1,
      enrollments,
      days,
    },
    null,
    2,
  );
}
