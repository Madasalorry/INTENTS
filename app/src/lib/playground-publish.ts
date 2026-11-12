/**
 * Design Playground only: storing the design the owner publishes to the live demo.
 * Pure over an injected query, so tests can run it on PGlite. No product logic.
 */
/** The design JSON as stored. Validated with the Import rules before it is written. */
type PlaygroundState = Record<string, unknown>;

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/** Same cap as Save to GitHub (a large background image is the usual cause). */
export const MAX_DESIGN_CHARS = 3_000_000;

export type Published = { version: number; publishedAt: string; design: PlaygroundState | null };

/** Add a row. A null design means "back to the built-in design". Returns the new version. */
export async function insertPublished(
  query: Query,
  design: PlaygroundState | null,
  ownerId: string,
): Promise<number> {
  const rows = await query(
    "insert into published_design (design, published_by) values ($1::jsonb, $2) returning id",
    [design === null ? null : JSON.stringify(design), ownerId],
  );
  return Number(rows[0]?.id);
}

/** The newest row, or null when nothing was ever published. A null design means built-in. */
export async function loadPublished(query: Query): Promise<Published | null> {
  const rows = await query(
    "select id, design, published_at from published_design order by id desc limit 1",
  );
  const row = rows[0];
  if (!row) return null;
  const raw = row.design;
  const design =
    raw === null || raw === undefined ? null : typeof raw === "string" ? JSON.parse(raw) : raw;
  return {
    version: Number(row.id),
    publishedAt: new Date(row.published_at as string).toISOString(),
    design: design as PlaygroundState | null,
  };
}
