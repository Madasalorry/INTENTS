/**
 * Your own intent allocations over the last 7 days, for the "Recent intent allocations" graph on the
 * You screen (owner decision 2026-11-09; docs/15 A10, docs/12).
 *
 * What it is: for each of the last 7 UTC days (oldest first, today last), the tokens you allocated that
 * day, 0 to the daily limit of 10. It is the sum of the cost of the interests YOU sent that day, whatever
 * became of them later (a refund on expiry does not reduce it, the same as `daily_spend`).
 *
 * What it is not: it never reads anyone else's allocations, and it is never sent to anyone else. The only
 * input is the signed-in person's own id, taken from the session on the server, never from the browser.
 * No levels, no names, no totals, no comparison. Pure apart from the injected query, so it can be tested.
 */

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export const ALLOCATION_DAYS = 7;
/** The daily limit (CLAUDE.md fixed rules): no day can show more. */
export const ALLOCATION_MAX = 10;

export type Allocations = {
  /** Tokens allocated per day, oldest first, today last. Always 7 numbers. */
  tokens: number[];
  /** The graph's top: the daily limit. */
  max: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** The seven UTC days ending today, as YYYY-MM-DD, oldest first. */
export function allocationDays(now: Date): string[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: ALLOCATION_DAYS }, (_, i) =>
    new Date(today - (ALLOCATION_DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

/** One number per day, zero where nothing was allocated, never above the daily limit. */
export function fillAllocations(days: readonly string[], rows: readonly { day: string; tokens: number }[]): number[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.tokens) || 0]));
  return days.map((day) => Math.max(0, Math.min(ALLOCATION_MAX, byDay.get(day) ?? 0)));
}

export async function loadAllocations(query: Query, userId: string, now = new Date()): Promise<Allocations> {
  const days = allocationDays(now);
  const rows = await query(
    `select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, sum(cost)::int as tokens
       from interests
      where sender_id = $1 and created_at >= $2::timestamptz
      group by 1`,
    [userId, `${days[0]}T00:00:00Z`],
  );
  return {
    tokens: fillAllocations(
      days,
      rows.map((r) => ({ day: String(r.day), tokens: Number(r.tokens) })),
    ),
    max: ALLOCATION_MAX,
  };
}
