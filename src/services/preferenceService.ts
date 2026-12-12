/**
 * Preference persistence.
 *
 * The store is the source of truth in memory; this service mirrors it to the
 * `preferences` table so a relaunch keeps the user's choices.
 */
import type { Preferences } from '@/stores/preferencesStore';
import { DEFAULT_PREFERENCES, readPreferences } from '@/stores/preferencesStore';

import { getDatabase } from '@/db/database';

const KEYS: (keyof Preferences)[] = [
  'themeMode',
  'keepAwake',
  'voiceCues',
  'haptics',
  'reduceMotion',
  'spokenCountdown',
  'safetyAcknowledged',
  'onboardingComplete',
];

export async function loadPreferences(): Promise<Preferences> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM preferences',
  );
  const stored: Partial<Preferences> = {};
  for (const row of rows) {
    if (row.key === 'reduceMotion') {
      stored.reduceMotion = row.value as Preferences['reduceMotion'];
      continue;
    }
    if (row.key === 'themeMode') {
      stored.themeMode = row.value as Preferences['themeMode'];
      continue;
    }
    if (row.value === 'true' || row.value === 'false') {
      (stored as Record<string, unknown>)[row.key] = row.value === 'true';
    }
  }
  return { ...DEFAULT_PREFERENCES, ...stored };
}

export async function savePreferences(preferences?: Preferences): Promise<void> {
  const db = await getDatabase();
  const values = preferences ?? readPreferences();
  await db.withTransactionAsync(async () => {
    for (const key of KEYS) {
      const value = values[key];
      await db.runAsync(
        'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        key,
        typeof value === 'boolean' ? String(value) : value,
      );
    }
  });
}

export async function clearPreferences(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM preferences');
}

/* -------------------------------------------------------------------------- */
/* Favourites                                                                 */
/* -------------------------------------------------------------------------- */

export async function listFavorites(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ session_id: string }>(
    'SELECT session_id FROM favorites ORDER BY created_at_utc DESC',
  );
  return rows.map((row) => row.session_id);
}

export async function toggleFavorite(sessionId: string, favorite: boolean): Promise<void> {
  const db = await getDatabase();
  if (favorite) {
    await db.runAsync(
      'INSERT INTO favorites (session_id, created_at_utc) VALUES (?, ?) ON CONFLICT(session_id) DO NOTHING',
      sessionId,
      new Date().toISOString(),
    );
    return;
  }
  await db.runAsync('DELETE FROM favorites WHERE session_id = ?', sessionId);
}
