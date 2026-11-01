/**
 * Demo Stage D2: the owner-only dashboard figures (brief §6), computed from the
 * event log. Observe only. Definitions: docs/demo/EVENTS.md.
 */
import { accountTypeOf, isSyntheticEvent, splitSynthetic, subjectOfRow, syntheticMatchIds } from "./intents-events.ts";
import { oodaFromEvents } from "./intents-ooda.ts";

export type DashboardEvent = {
  name: string;
  user_id: string | null;
  subject_id?: string | null;
  seq?: number | string | null;
  session_id?: string | null;
  account_type?: string | null;
  created_at: string | Date;
  props?: Record<string, unknown> | null;
};

const CANCEL_WINDOW_MS = 30 * 60 * 1000;
const SESSION_IDLE_MS = 30 * 60 * 1000;
const REASONS = ["photo", "age", "distance", "intent", "gender", "other"] as const;

const time = (row: DashboardEvent) => new Date(row.created_at).getTime();
const prop = (row: DashboardEvent, key: string) => (row.props ?? {})[key];
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

export function dashboardFromEvents(allEvents: DashboardEvent[], totalProfiles: number) {
  // Test data (the seeded sample-sam interest, sample-* and demo-* accounts) is counted apart.
  const { real: events, synthetic } = splitSynthetic(allEvents);
  const named = (name: string) => events.filter((row) => row.name === name);
  const pair = (row: DashboardEvent, other: string) => `${row.user_id ?? prop(row, "user_id")}>${prop(row, other)}`;

  // 2–3. Views and view-to-allocation conversion (unique viewer→profile pairs).
  const viewed = named("profile_viewed");
  const viewedPairs = new Set(viewed.map((row) => pair(row, "profile_id")));
  const sent = named("interest_sent");
  const sentPairs = new Set(sent.map((row) => pair(row, "profile_id")));
  const converted = [...viewedPairs].filter((key) => sentPairs.has(key)).length;

  // 5. Allocations: opened sheet with no send to the same profile within 30 minutes = cancelled.
  const opened = named("interest_choice_opened");
  const cancelled = opened.filter(
    (open) =>
      !sent.some(
        (s) => pair(s, "profile_id") === pair(open, "profile_id") && time(s) >= time(open) && time(s) - time(open) <= CANCEL_WINDOW_MS,
      ),
  ).length;

  // 6. Allowance.
  const sum = (rows: DashboardEvent[], key: string) => rows.reduce((total, row) => total + Number(prop(row, key) ?? 0), 0);
  const spent = named("tokens_spent");
  const activeDays = new Set(spent.map((row) => `${row.user_id}:${new Date(row.created_at).toISOString().slice(0, 10)}`));

  // Sessions: grouped by session id; ended = last event, idle 30 minutes.
  const sessions = new Map<string, { start: number; last: number }>();
  for (const row of events) {
    const sid = prop(row, "session_id");
    if (typeof sid !== "string" || !sid) continue;
    const entry = sessions.get(sid) ?? { start: time(row), last: time(row) };
    entry.start = Math.min(entry.start, time(row));
    entry.last = Math.max(entry.last, time(row));
    sessions.set(sid, entry);
  }
  const now = Date.now();
  const ended = [...sessions.values()].filter((s) => now - s.last >= SESSION_IDLE_MS);
  const avgMinutes = ended.length
    ? Math.round(ended.reduce((total, s) => total + (s.last - s.start), 0) / ended.length / 60000)
    : 0;

  const filtered = named("profiles_filtered_out");
  const ooda = oodaFromEvents(events);
  const matches = named("match_created");

  return {
    quality: { events_total: allEvents.length, synthetic_left_out: synthetic.length },
    access: {
      sign_ins: named("sign_in").length,
      sign_ins_failed: named("sign_in_failed").length,
      sessions: sessions.size,
      sessions_ended: ended.length,
      avg_session_minutes: avgMinutes,
    },
    profiles: {
      total_available: totalProfiles,
      views: viewed.length,
      unique_viewed: viewedPairs.size,
      view_to_allocation_pct: pct(converted, viewedPairs.size),
    },
    discovery: {
      lists_displayed: named("profiles_displayed").length,
      criteria_changes: named("search_criteria_changed").length,
      filtered_out: Object.fromEntries(REASONS.map((reason) => [reason, sum(filtered, reason)])) as Record<(typeof REASONS)[number], number>,
    },
    allocations: {
      total: sent.length,
      sheets_opened: opened.length,
      cancelled,
      levels: ooda.observe.level_distribution,
    },
    allowance: {
      tokens_spent: sum(spent, "cost"),
      tokens_refunded: sum(named("tokens_refunded"), "amount_refunded"),
      avg_spent_per_active_day: activeDays.size ? Math.round((sum(spent, "cost") / activeDays.size) * 10) / 10 : 0,
      daily_cap_hits: named("daily_spend_limit_reached").length,
      expired: named("interest_expired").length,
    },
    matches: {
      created: matches.length,
      reciprocated: named("interest_reciprocated").length,
      dismissed: named("interest_dismissed").length,
      unmatched: named("unmatch").length,
      conversations: new Set(named("message_sent").map((row) => String(prop(row, "match_id") ?? ""))).size,
      blocked_or_reported: named("interest_blocked").length + named("interest_reported").length,
    },
  };
}

export type Dashboard = ReturnType<typeof dashboardFromEvents>;

/**
 * CSV of raw events. Props are already free of personal data (EVENTS.md). The last column,
 * `synthetic`, is true for test data (see `isSyntheticEvent`), so it can be filtered out. `seq` is
 * the exact event order, `session_id` the session, `account_type` real / demo / sample (filled in
 * from the user id for events written before migration 0020).
 */
export function eventsCsv(events: (DashboardEvent & { id: string })[]) {
  const cell = (value: unknown) => {
    let text = value == null ? "" : String(value);
    // Stop spreadsheet apps treating a cell as a formula.
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const matches = syntheticMatchIds(events);
  const lines = ["id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type"];
  for (const row of events) {
    const created = row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at;
    const matchId = row.props?.match_id;
    const synthetic =
      isSyntheticEvent(row) || (typeof matchId === "string" && matches.has(matchId) && row.name !== "match_created");
    lines.push(
      [
        row.id,
        created,
        row.name,
        row.user_id,
        subjectOfRow(row),
        JSON.stringify(row.props ?? {}),
        synthetic ? "true" : "false",
        row.seq,
        row.session_id ?? row.props?.session_id,
        row.account_type ?? accountTypeOf(subjectOfRow(row)),
      ]
        .map(cell)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
