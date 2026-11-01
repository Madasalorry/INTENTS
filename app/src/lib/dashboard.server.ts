/**
 * Loads what the owner dashboard and its two CSV exports are built from (server-only). Read-only.
 * Callers must have checked `requireOwner()` first.
 */
import type { Sql } from "@/lib/db";
import { integrityProblems } from "@/lib/intents-integrity";
import { buildDashboard, type DashboardFilters, type MetricEvent, type ProfileInfo, type Seed, type TesterInfo } from "@/lib/intents-metrics";

/** More events than this and the window is too big to compute on request: the most recent are kept. */
export const MAX_EVENTS = 200_000;
const DAY = 86_400_000;

export type LoadedEvent = MetricEvent & { id: string };

/** Events from one day before the window starts (a list shown just before it gives a view its context). */
export async function loadEvents(sql: Sql, filters: DashboardFilters): Promise<{ events: LoadedEvent[]; truncated: boolean }> {
  const since = new Date(Date.parse(`${filters.from}T00:00:00Z`) - DAY).toISOString();
  const rows = await sql.query<LoadedEvent>(
    `select id, name, user_id, subject_id, seq, session_id, account_type, created_at, props
     from events where created_at >= $1 order by seq desc limit $2`,
    [since, MAX_EVENTS + 1],
  );
  const truncated = rows.length > MAX_EVENTS;
  return { events: rows.slice(0, MAX_EVENTS).reverse(), truncated };
}

/** Every demo seed ever, so an event can be tied to the population it happened under. */
export async function loadSeeds(sql: Sql): Promise<Seed[]> {
  const rows = await sql.query<{ version: string | null; at: string }>(
    `select props->>'config_version' as version, created_at as at from events where name = 'demo_seeded' order by seq`,
  );
  return rows.filter((r) => r.version).map((r) => ({ version: String(r.version), at: new Date(r.at).toISOString() }));
}

export async function loadResets(sql: Sql): Promise<string[]> {
  const rows = await sql.query<{ at: string }>(`select created_at as at from events where name = 'demo_reset' order by seq`);
  return rows.map((r) => new Date(r.at).toISOString());
}

/** When migration 0020 was applied (null if it cannot be read). */
export async function loadNewFieldsSince(sql: Sql): Promise<string | null> {
  try {
    const rows = await sql.query<{ at: string }>(`select applied_at as at from _migrations where name = '0020_events_measurement.sql'`);
    return rows[0] ? new Date(rows[0].at).toISOString() : null;
  } catch {
    return null;
  }
}

export async function loadDashboard(sql: Sql, filters: DashboardFilters, now = new Date()) {
  const [{ events, truncated }, seeds, resets, newFieldsSince, testers, profiles, integrity] = await Promise.all([
    loadEvents(sql, filters),
    loadSeeds(sql),
    loadResets(sql),
    loadNewFieldsSince(sql),
    sql.query<TesterInfo>(`select user_id as id, display_name as name from profiles where is_sample = false order by created_at, user_id`),
    sql.query<ProfileInfo>(`select user_id as id, display_name as name, updated_at from profiles`),
    integrityProblems(sql.query.bind(sql)),
  ]);
  return buildDashboard({ events, seeds, resets, newFieldsSince, testers, profiles, integrity, filters, now, truncated });
}
