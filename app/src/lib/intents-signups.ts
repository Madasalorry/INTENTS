/**
 * New sign-ups in the last N hours, for the owner dashboard. A sign-up is a successful email
 * sign-up (the `sign_in` event with `method: "sign_up"`, written by the auth route). Sign-ins by
 * existing people and completed profiles are not counted. Read-only.
 */

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export const DEFAULT_SIGNUP_HOURS = 12;
export const MAX_SIGNUP_HOURS = 168;

export async function countRecentSignups(query: Query, hours: number, now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - hours * 3_600_000).toISOString();
  const rows = await query(
    `select count(*)::int as n from events
     where name = 'sign_in' and props->>'method' = 'sign_up'
       and created_at >= $1::timestamptz and created_at <= $2::timestamptz`,
    [since, now.toISOString()],
  );
  return Number(rows[0]?.n ?? 0);
}

/** Distinct real accounts that signed up over the whole beta (demo and sample profiles are not sign-ups). */
export async function countBetaSignups(query: Query): Promise<number> {
  const rows = await query(
    `select count(distinct user_id)::int as n from events
     where name = 'sign_in' and props->>'method' = 'sign_up' and user_id is not null`,
  );
  return Number(rows[0]?.n ?? 0);
}
