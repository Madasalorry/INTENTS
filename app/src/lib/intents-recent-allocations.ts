/**
 * "Recent intent allocations" on the You screen (docs/15 A10, docs/12; owner decision 2026-11-09).
 * Your own tokens allocated per UTC day for the last 7 days, oldest first, 0 to the daily limit.
 *
 * Every spend (a send or an interest back) writes one `interests` row with its cost, so the sum of
 * your own rows' costs per day is what you allocated that day. A refund on expiry does not lower it,
 * just as it does not lower `daily_spend`. Read-only: nothing new is stored and no event is recorded.
 * Only the signed-in person's own rows are ever read (see `getRecentAllocations`).
 *
 * Pure apart from the query, so node's test runner can load it.
 */
type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export const RECENT_DAYS = 7;
const DAY_MS = 86_400_000;

export type DayAllocation = { date: string; tokens: number };

/** The last 7 UTC dates, oldest first, ending today (YYYY-MM-DD). */
export function recentDates(now = new Date()): string[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: RECENT_DAYS }, (_, i) =>
    new Date(today - (RECENT_DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

/** One entry per day, oldest first; a day with no rows is 0. */
export function fillDays(
  rows: { day: string; tokens: number }[],
  now = new Date(),
): DayAllocation[] {
  const byDay = new Map(rows.map((r) => [r.day, r.tokens]));
  return recentDates(now).map((date) => ({ date, tokens: byDay.get(date) ?? 0 }));
}

export async function recentAllocations(
  query: Query,
  userId: string,
  now = new Date(),
): Promise<DayAllocation[]> {
  const [first] = recentDates(now);
  const rows = await query(
    `select to_char((created_at at time zone 'utc')::date, 'YYYY-MM-DD') as day, sum(cost)::int as tokens
       from interests
      where sender_id = $1 and created_at >= $2::timestamptz
      group by 1`,
    [userId, `${first}T00:00:00Z`],
  );
  return fillDays(
    rows.map((r) => ({ day: String(r.day), tokens: Number(r.tokens) })),
    now,
  );
}
