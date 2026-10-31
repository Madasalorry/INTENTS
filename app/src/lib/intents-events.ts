type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/**
 * Events that happen on the recipient's side of an interest (docs/09, section C). They carry
 * both `sender_id` and `recipient_id`.
 */
export const RECIPIENT_SIDE_EVENTS: ReadonlySet<string> = new Set([
  "interest_received",
  "interest_opened",
  "interest_dismissed",
  "interest_reciprocated",
  "interest_blocked",
  "interest_reported",
]);

/**
 * Who an event is about. The recipient for recipient-side events, otherwise `userId`. Used when
 * writing, and when reading rows from before `subject_id` existed (events are append-only, so
 * those rows still have the sender in `user_id`).
 */
export function subjectOf(name: string, userId: unknown, props: Record<string, unknown>) {
  if (RECIPIENT_SIDE_EVENTS.has(name) && typeof props.recipient_id === "string" && props.recipient_id) {
    return props.recipient_id;
  }
  return userId == null ? null : String(userId);
}

/** The subject of a stored event row: its `subject_id`, or derived for older rows. */
export function subjectOfRow(row: {
  name: string;
  user_id: string | null;
  subject_id?: string | null;
  props?: Record<string, unknown> | null;
}) {
  return row.subject_id ?? subjectOf(row.name, row.user_id, row.props ?? {});
}

export async function record(query: Query, name: string, props: Record<string, unknown>) {
  const userId = props.user_id ?? props.sender_id ?? props.recipient_id ?? props.blocker_id ?? props.reporter_id ?? null;
  const variant = props.variant == null ? null : String(props.variant);
  await query(`insert into events (id, name, user_id, subject_id, props, variant) values ($1, $2, $3, $4, $5::jsonb, $6)`, [
    `evt-${crypto.randomUUID()}`,
    name,
    userId,
    subjectOf(name, userId, props),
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

export const MAX_LIST_POSITION = 1000;

/**
 * DISC-01, D6: where in the list a profile was when it was opened or sent to (1 is first), and
 * which list. Only valid values are kept; a missing or bad value records nothing.
 */
export function listPosition(input: { position?: unknown; list?: unknown }) {
  const out: { position?: number; list?: "discover" | "inbox" } = {};
  const position = input.position;
  if (typeof position === "number" && Number.isInteger(position) && position >= 1 && position <= MAX_LIST_POSITION) {
    out.position = position;
  }
  if (input.list === "discover" || input.list === "inbox") out.list = input.list;
  return out;
}
