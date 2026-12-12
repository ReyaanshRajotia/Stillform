/**
 * Body tracking persistence.
 *
 * Two quiet records, both stored only on this device: one weight per calendar
 * day (so re-logging the same morning replaces rather than appends) and a photo
 * whose file name points at a copy in the app's document directory.
 */
import { getDatabase } from './database';

export type WeightEntry = {
  /** Local calendar day, `YYYY-MM-DD`. */
  date: string;
  weightKg: number;
  recordedAtUtc: string;
};

export type ProgressPhoto = {
  id: string;
  /** File name inside the app's `progress-photos` directory. */
  fileName: string;
  /** Local calendar day, `YYYY-MM-DD`. */
  takenOn: string;
  createdAtUtc: string;
};

type WeightRow = {
  date: string;
  weight_kg: number;
  recorded_at_utc: string;
};

type PhotoRow = {
  id: string;
  file_name: string;
  taken_on: string;
  created_at_utc: string;
};

export async function listWeightEntries(): Promise<WeightEntry[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<WeightRow>(
    'SELECT date, weight_kg, recorded_at_utc FROM weight_entries ORDER BY date ASC',
  );
  return rows.map((row) => ({
    date: row.date,
    weightKg: row.weight_kg,
    recordedAtUtc: row.recorded_at_utc,
  }));
}

export async function saveWeightEntry(
  date: string,
  weightKg: number,
  recordedAtUtc = new Date().toISOString(),
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO weight_entries (date, weight_kg, recorded_at_utc) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       weight_kg = excluded.weight_kg,
       recorded_at_utc = excluded.recorded_at_utc`,
    date,
    weightKg,
    recordedAtUtc,
  );
}

export async function deleteWeightEntry(date: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM weight_entries WHERE date = ?', date);
}

export async function listProgressPhotos(): Promise<ProgressPhoto[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PhotoRow>(
    'SELECT id, file_name, taken_on, created_at_utc FROM progress_photos ORDER BY created_at_utc DESC',
  );
  return rows.map((row) => ({
    id: row.id,
    fileName: row.file_name,
    takenOn: row.taken_on,
    createdAtUtc: row.created_at_utc,
  }));
}

export async function insertProgressPhoto(photo: ProgressPhoto): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO progress_photos (id, file_name, taken_on, created_at_utc)
     VALUES (?, ?, ?, ?)`,
    photo.id,
    photo.fileName,
    photo.takenOn,
    photo.createdAtUtc,
  );
}

export async function deleteProgressPhotoRow(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM progress_photos WHERE id = ?', id);
}
