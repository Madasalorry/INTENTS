/** Profile photos stored in Postgres (migration 0014) for the MVP. */

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
const DB_PHOTO = /^\/photos\/([0-9a-f-]{36})\.(jpg|png|webp)$/;

/**
 * AI-generated sim-profile pictures live in public/uploads/sim/ (owner decision 2026-11-25, SIM-01).
 * Any photo there is labelled "AI-generated photo" wherever it is shown large.
 */
export function isAiPhoto(path: string | null | undefined): boolean {
  return typeof path === "string" && path.startsWith("/uploads/sim/");
}

function photoId(path: string) {
  return DB_PHOTO.exec(path)?.[1] ?? null;
}

/**
 * Saves a data:image URL and returns its /photos/ path. Bytes travel as base64
 * text and are decoded in SQL, so this works the same on Neon, pg and PGLite.
 */
export async function storePhoto(query: Query, ownerId: string, dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw new Error("photo");
  const mime = match[1] as keyof typeof EXT;
  const id = crypto.randomUUID();
  await query(`insert into photo_files (id, owner_id, mime, bytes) values ($1, $2, $3, decode($4, 'base64'))`, [
    id,
    ownerId,
    mime,
    match[2],
  ]);
  return `/photos/${id}.${EXT[mime]}`;
}

/** True when every /photos/ path in the list belongs to ownerId. Stops reusing someone else's photo. */
export async function ownsPhotos(query: Query, ownerId: string, paths: string[]) {
  const ids = paths.map(photoId).filter((id): id is string => id !== null);
  if (ids.length === 0) return true;
  const rows = await query(`select id from photo_files where owner_id = $1 and id = any($2)`, [ownerId, ids]);
  return rows.length === new Set(ids).size;
}

/** Deletes ownerId's stored photos that are no longer in their profile. */
export async function pruneRemovedPhotos(query: Query, ownerId: string, keep: string[]) {
  const ids = keep.map(photoId).filter((id): id is string => id !== null);
  await query(`delete from photo_files where owner_id = $1 and not (id = any($2))`, [ownerId, ids]);
}

/** The photo for a /photos/<file> request, or null. The extension must match the stored type. */
export async function loadPhoto(query: Query, file: string) {
  const id = photoId(`/photos/${file}`);
  if (!id) return null;
  const rows = await query(`select mime, encode(bytes, 'base64') as data from photo_files where id = $1`, [id]);
  const row = rows[0];
  const ext = file.slice(file.lastIndexOf(".") + 1) as keyof typeof MIME;
  if (!row || MIME[ext] !== row.mime) return null;
  return { mime: String(row.mime), bytes: Buffer.from(String(row.data).replace(/\s/g, ""), "base64") };
}
