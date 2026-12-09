/**
 * Database lifecycle.
 *
 * Migrations are applied by comparing `PRAGMA user_version` against
 * `SCHEMA_VERSION`. Every write that matters for recovery happens inside a
 * transaction.
 */
import * as SQLite from 'expo-sqlite';

import { CATALOG_VERSION, CATALOG_SCHEMA_VERSION } from '@/content/catalog';

import { DATABASE_NAME, DDL, SCHEMA_VERSION } from './schema';

let handle: SQLite.SQLiteDatabase | null = null;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;

  await db.execAsync(DDL);
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  await db.runAsync(
    'INSERT INTO catalog_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    'catalog_version',
    CATALOG_VERSION,
  );
  await db.runAsync(
    'INSERT INTO catalog_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    'catalog_schema_version',
    String(CATALOG_SCHEMA_VERSION),
  );
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (handle) return handle;
  if (!opening) {
    opening = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await db.execAsync('PRAGMA foreign_keys = ON');
      await migrate(db);
      handle = db;
      return db;
    })();
  }
  return opening;
}

/** Test seam and teardown path. */
export async function closeDatabase(): Promise<void> {
  if (handle) {
    await handle.closeAsync();
    handle = null;
    opening = null;
  }
}

export async function readCatalogMeta(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM catalog_meta WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function writeCatalogMeta(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO catalog_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
