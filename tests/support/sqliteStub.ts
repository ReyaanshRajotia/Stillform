/**
 * An in-memory stand-in for `expo-sqlite`.
 *
 * It recognises the *statements the repositories issue* and throws on anything
 * else, so a change to a repository's SQL shows up as a failing test rather than
 * as a silent no-op. It is not a SQL engine: it does not parse SQL, and it
 * cannot prove that SQLite would accept the DDL. What it proves is the mapping
 * in both directions is lossless, which is where the seams in this app live.
 *
 * Kept in a module rather than inside a `jest.mock` factory because a factory
 * may only reference variables it can see when it is hoisted.
 */
export type SqliteRow = Record<string, unknown>;

export const ENROLLMENT_COLUMNS = [
  'program_id',
  'enrolled_at_utc',
  'current_day_number',
  'unlocked_asana_ids_json',
  'unlock_reasons_json',
  'safety_hold_active',
  'safety_hold_since_utc',
  'safety_hold_reason',
  'safety_hold_day_number',
  'consecutive_advances',
  'last_recommendation_json',
  'updated_at_utc',
] as const;

export const DAY_COLUMNS = [
  'program_id',
  'day_number',
  'status',
  'variant',
  'completed_at_utc',
  'feedback_json',
] as const;

export type SqliteStub = {
  openDatabaseAsync: () => Promise<unknown>;
  __tables: Record<string, SqliteRow[]>;
};

export function createSqliteStub(): SqliteStub {
  const tables: Record<string, SqliteRow[]> = { yoga_enrollments: [], yoga_day_records: [] };

  const upsert = (table: string, row: SqliteRow, key: readonly string[]): void => {
    const rows = tables[table]!;
    const existing = rows.findIndex((candidate) =>
      key.every((column) => candidate[column] === row[column]),
    );
    if (existing >= 0) rows[existing] = { ...rows[existing], ...row };
    else rows.push({ ...row });
  };

  const db = {
    execAsync: async (): Promise<void> => undefined,
    closeAsync: async (): Promise<void> => undefined,
    withTransactionAsync: async (fn: () => Promise<void>): Promise<void> => {
      await fn();
    },
    runAsync: async (sql: string, ...params: unknown[]): Promise<void> => {
      if (sql.includes('INSERT INTO yoga_enrollments')) {
        const row: SqliteRow = {};
        ENROLLMENT_COLUMNS.forEach((column, index) => {
          row[column] = params[index] ?? null;
        });
        upsert('yoga_enrollments', row, ['program_id']);
        return;
      }
      if (sql.includes('INSERT INTO yoga_day_records')) {
        const row: SqliteRow = {};
        DAY_COLUMNS.forEach((column, index) => {
          row[column] = params[index] ?? null;
        });
        upsert('yoga_day_records', row, ['program_id', 'day_number']);
        return;
      }
      if (sql.includes('DELETE FROM yoga_day_records')) {
        tables.yoga_day_records = [];
        return;
      }
      if (sql.includes('DELETE FROM yoga_enrollments')) {
        tables.yoga_enrollments = [];
        return;
      }
      throw new Error(`Unrecognised statement in the sqlite stand-in: ${sql}`);
    },
    getFirstAsync: async <T>(sql: string, ...params: unknown[]): Promise<T | null> => {
      // Already migrated, so `migrate()` returns before it runs the DDL. The
      // DDL text is asserted directly in the test instead.
      if (sql.includes('PRAGMA user_version')) return { user_version: 999 } as T;
      if (sql.includes('FROM yoga_enrollments WHERE program_id')) {
        return (tables.yoga_enrollments!.find((row) => row.program_id === params[0]) ??
          null) as T | null;
      }
      if (sql.includes('COUNT(*)') && sql.includes('FROM yoga_day_records')) {
        const count = tables.yoga_day_records!.filter(
          (row) =>
            row.program_id === params[0] &&
            (row.status === 'completed' || row.status === 'recovery'),
        ).length;
        return { count } as T;
      }
      throw new Error(`Unrecognised statement in the sqlite stand-in: ${sql}`);
    },
    getAllAsync: async <T>(sql: string, ...params: unknown[]): Promise<T[]> => {
      if (sql.includes('FROM yoga_day_records WHERE program_id')) {
        return tables.yoga_day_records!
          .filter((row) => row.program_id === params[0])
          .sort((a, b) => Number(a.day_number) - Number(b.day_number)) as T[];
      }
      if (sql.includes('FROM yoga_enrollments ORDER BY enrolled_at_utc DESC')) {
        return [...tables.yoga_enrollments!].sort((a, b) =>
          String(b.enrolled_at_utc).localeCompare(String(a.enrolled_at_utc)),
        ) as T[];
      }
      throw new Error(`Unrecognised statement in the sqlite stand-in: ${sql}`);
    },
  };

  return { openDatabaseAsync: async () => db, __tables: tables };
}
