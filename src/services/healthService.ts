/**
 * Body tracking service.
 *
 * Weight entries are plain numbers keyed by local day. Photos are copied out of
 * the picker's temporary location into the app's document directory first, so a
 * later relaunch — or the system clearing its cache — cannot orphan the gallery.
 */
import { Directory, File, Paths } from 'expo-file-system';

import {
  deleteProgressPhotoRow,
  deleteWeightEntry,
  insertProgressPhoto,
  listProgressPhotos,
  listWeightEntries,
  saveWeightEntry,
  type ProgressPhoto,
  type WeightEntry,
} from '@/db/healthRepository';

const PHOTO_DIRECTORY = 'progress-photos';

/** Local calendar day, so "today" follows the user's clock, not UTC. */
export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** "Tue 3 Dec" without a year, for compact rows. */
export function formatEntryDate(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/* -------------------------------------------------------------------------- */
/* Weight                                                                     */
/* -------------------------------------------------------------------------- */

export async function loadWeights(): Promise<WeightEntry[]> {
  return listWeightEntries();
}

export async function logWeight(weightKg: number, date = localDateKey()): Promise<void> {
  await saveWeightEntry(date, weightKg);
}

export async function removeWeight(date: string): Promise<void> {
  await deleteWeightEntry(date);
}

/* -------------------------------------------------------------------------- */
/* Photos                                                                     */
/* -------------------------------------------------------------------------- */

function photoDirectory(): Directory {
  return new Directory(Paths.document, PHOTO_DIRECTORY);
}

function ensurePhotoDirectory(): Directory {
  const directory = photoDirectory();
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

/** Absolute URI for a stored photo, for `<Image source={{ uri }} />`. */
export function progressPhotoUri(photo: ProgressPhoto): string {
  return new File(photoDirectory(), photo.fileName).uri;
}

export async function loadPhotos(): Promise<ProgressPhoto[]> {
  return listProgressPhotos();
}

/**
 * Copies the picked image into app storage and records it. The picker's URI is
 * temporary, so the copy happens before the row is written.
 */
export async function addProgressPhoto(
  sourceUri: string,
  mimeType?: string | null,
): Promise<ProgressPhoto> {
  const directory = ensurePhotoDirectory();
  const fromMime = /^image\/([a-z0-9]+)$/i.exec(mimeType ?? '')?.[1]?.toLowerCase();
  const extension =
    (fromMime === 'jpeg' ? 'jpg' : fromMime) ??
    /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(sourceUri)?.[1]?.toLowerCase() ??
    'jpg';
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const fileName = `${id}.${extension}`;

  await new File(sourceUri).copy(new File(directory, fileName), { overwrite: true });

  const photo: ProgressPhoto = {
    id,
    fileName,
    takenOn: localDateKey(),
    createdAtUtc: new Date().toISOString(),
  };
  await insertProgressPhoto(photo);
  return photo;
}

export async function removeProgressPhoto(photo: ProgressPhoto): Promise<void> {
  await deleteProgressPhotoRow(photo.id);
  try {
    const file = new File(photoDirectory(), photo.fileName);
    if (file.exists) file.delete();
  } catch {
    // A missing file should never stop the row from being removed.
  }
}
