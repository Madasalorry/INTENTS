type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export async function record(query: Query, name: string, props: Record<string, unknown>) {
  const userId = props.user_id ?? props.sender_id ?? props.recipient_id ?? props.blocker_id ?? props.reporter_id ?? null;
  const variant = props.variant == null ? null : String(props.variant);
  await query(`insert into events (id, name, user_id, props, variant) values ($1, $2, $3, $4::jsonb, $5)`, [
    `evt-${crypto.randomUUID()}`,
    name,
    userId,
    JSON.stringify({ ...props, timestamp: new Date().toISOString() }),
    variant,
  ]);
}

/**
 * Demo Stage D: record an event once per `dedupeKey` (e.g. session + profile),
 * so a page refresh doesn't double-count views and displays. The key is kept in
 * props. Events stay append-only: a duplicate is simply not inserted.
 */
export async function recordOnce(query: Query, name: string, dedupeKey: string, props: Record<string, unknown>) {
  const seen = await query(`select 1 from events where name = $1 and props->>'dedupe_key' = $2 limit 1`, [name, dedupeKey]);
  if (seen.length > 0) return false;
  await record(query, name, { ...props, dedupe_key: dedupeKey });
  return true;
}
