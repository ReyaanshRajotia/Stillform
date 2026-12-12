/**
 * Local SQLite schema.
 *
 * The device is the only source of truth in v1. Content lives in the bundle;
 * the database holds catalog metadata plus what the user actually did.
 */
/**
 * Bumped to 2 for Yoga and to 3 for body tracking. The DDL is additive
 * (`CREATE TABLE IF NOT EXISTS`), so an older device gains the new tables
 * without losing a single stored run.
 */
export const SCHEMA_VERSION = 3;

export const DATABASE_NAME = 'stillform.db';

export const DDL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS catalog_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_runs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  status TEXT NOT NULL,
  phase TEXT NOT NULL,
  current_interval_index INTEGER NOT NULL,
  pending_interval_index INTEGER,
  phase_ends_at_monotonic_ms REAL,
  -- Wall-clock mirror of the deadline. The monotonic clock resets with the
  -- process, so this is what makes an interrupted run resumable.
  phase_ends_at_utc TEXT,
  phase_duration_ms REAL NOT NULL DEFAULT 0,
  phase_remaining_ms_at_pause REAL,
  resume_phase TEXT,
  started_at_utc TEXT NOT NULL,
  completed_at_utc TEXT,
  ended_at_utc TEXT,
  plan_snapshot_json TEXT NOT NULL,
  override_log_json TEXT NOT NULL DEFAULT '[]',
  mood TEXT,
  catalog_version TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_session_runs_status ON session_runs (status, started_at_utc DESC);

CREATE TABLE IF NOT EXISTS session_run_intervals (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES session_runs (id) ON DELETE CASCADE,
  interval_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  laterality TEXT NOT NULL,
  planned_seconds INTEGER NOT NULL,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  completed_at_utc TEXT
);

CREATE INDEX IF NOT EXISTS idx_run_intervals_run ON session_run_intervals (run_id);

CREATE TABLE IF NOT EXISTS favorites (
  session_id TEXT PRIMARY KEY,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- --------------------------------------------------------------------------
-- Yoga
-- --------------------------------------------------------------------------
-- One row per enrolled program. Progress beyond that is per day, so a day can
-- be re-run without rewriting the enrollment.
CREATE TABLE IF NOT EXISTS yoga_enrollments (
  program_id TEXT PRIMARY KEY,
  enrolled_at_utc TEXT NOT NULL,
  current_day_number INTEGER NOT NULL,
  unlocked_asana_ids_json TEXT NOT NULL DEFAULT '[]',
  unlock_reasons_json TEXT NOT NULL DEFAULT '{}',
  safety_hold_active INTEGER NOT NULL DEFAULT 0,
  safety_hold_since_utc TEXT,
  safety_hold_reason TEXT,
  safety_hold_day_number INTEGER,
  consecutive_advances INTEGER NOT NULL DEFAULT 0,
  last_recommendation_json TEXT,
  updated_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS yoga_day_records (
  program_id TEXT NOT NULL REFERENCES yoga_enrollments (program_id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  status TEXT NOT NULL,
  variant TEXT,
  completed_at_utc TEXT,
  feedback_json TEXT,
  PRIMARY KEY (program_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_yoga_days_program ON yoga_day_records (program_id, day_number);

-- --------------------------------------------------------------------------
-- Body tracking
-- --------------------------------------------------------------------------
-- One morning weight per local calendar day: logging again replaces the day.
CREATE TABLE IF NOT EXISTS weight_entries (
  date TEXT PRIMARY KEY,
  weight_kg REAL NOT NULL,
  recorded_at_utc TEXT NOT NULL
);

-- The image itself lives in the document directory; the row only names it.
CREATE TABLE IF NOT EXISTS progress_photos (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  taken_on TEXT NOT NULL,
  created_at_utc TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_progress_photos_created ON progress_photos (created_at_utc DESC);
`;

/** Terminal statuses never resume; only `active` and `paused` runs do. */
export const RESUMABLE_STATUSES = ['preparing', 'running', 'transitioning', 'paused'] as const;
