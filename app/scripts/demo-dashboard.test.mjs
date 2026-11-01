// Demo Stage D2: dashboard figures and CSV (src/lib/intents-dashboard.ts) match the raw rows.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dashboardFromEvents, eventsCsv } from "../src/lib/intents-dashboard.ts";

const T0 = Date.parse("2026-10-30T10:00:00Z");
const at = (min) => new Date(T0 + min * 60000).toISOString();
const ev = (name, min, props = {}) => ({ name, user_id: props.user_id ?? "owner", created_at: at(min), props: { user_id: "owner", ...props } });

const events = [
  ev("sign_in", 0, { method: "sign_in" }),
  ev("sign_in_failed", 0, { user_id: null, reason: "not_allowed" }),
  ev("session_start", 1, { session_id: "s1" }),
  ev("profiles_displayed", 1, { session_id: "s1", count: 6 }),
  ev("profiles_filtered_out", 1, { session_id: "s1", photo: 0, age: 10, distance: 3, intent: 0, gender: 9, other: 0 }),
  ev("profile_viewed", 2, { session_id: "s1", profile_id: "demo-1" }),
  ev("profile_viewed", 3, { session_id: "s1", profile_id: "demo-2" }),
  ev("profile_viewed", 4, { session_id: "s1", profile_id: "demo-3" }),
  ev("interest_choice_opened", 5, { profile_id: "demo-1" }),
  ev("interest_sent", 6, { profile_id: "demo-1", level: "strong", cost: 5, interest_id: "i1" }),
  ev("tokens_spent", 6, { profile_id: "demo-1", cost: 5, level: "strong" }),
  ev("interest_choice_opened", 7, { profile_id: "demo-2" }),
  ev("interest_choice_opened", 8, { profile_id: "demo-3" }),
  ev("interest_sent", 50, { profile_id: "demo-3", level: "standard", cost: 1, interest_id: "i2" }), // > 30 min: still cancelled
  ev("tokens_spent", 50, { profile_id: "demo-3", cost: 1, level: "standard" }),
  ev("match_created", 51, { match_id: "m1" }),
  ev("message_sent", 52, { match_id: "m1" }),
  ev("message_sent", 53, { match_id: "m1" }),
  ev("interest_dismissed", 54, { level: "high" }),
];

test("dashboard figures match the raw events", () => {
  const d = dashboardFromEvents(events, 28);
  assert.deepEqual(d.access, { sign_ins: 1, sign_ins_failed: 1, sessions: 1, sessions_ended: 1, avg_session_minutes: 3 });
  assert.deepEqual(d.profiles, { total_available: 28, views: 3, unique_viewed: 3, view_to_allocation_pct: 66.7 });
  assert.equal(d.discovery.lists_displayed, 1);
  assert.deepEqual(d.discovery.filtered_out, { photo: 0, age: 10, distance: 3, intent: 0, gender: 9, other: 0 });
  assert.deepEqual(d.allocations, { total: 2, sheets_opened: 3, cancelled: 2, levels: { standard: 1, high: 0, strong: 1 } });
  assert.equal(d.allowance.tokens_spent, 6);
  assert.equal(d.allowance.avg_spent_per_active_day, 6);
  assert.deepEqual(d.matches, { created: 1, reciprocated: 0, dismissed: 1, unmatched: 0, conversations: 1, blocked_or_reported: 0 });
});

test("no events gives zeros, not errors", () => {
  const d = dashboardFromEvents([], 0);
  assert.equal(d.profiles.view_to_allocation_pct, 0);
  assert.equal(d.access.avg_session_minutes, 0);
  assert.equal(d.allocations.total, 0);
});

test("CSV has one line per event, quotes JSON, and blocks spreadsheet formulas", () => {
  const rows = [
    { id: "e1", name: "sign_in", user_id: "u1", created_at: at(0), props: { method: "sign_in" } },
    { id: "e2", name: "=cmd", user_id: null, created_at: new Date(T0), props: {} },
  ];
  const lines = eventsCsv(rows).trim().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], "id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type");
  assert.equal(lines[1], `e1,${at(0)},sign_in,u1,u1,"{""method"":""sign_in""}",false,,,real`);
  assert.ok(lines[2].includes(",'=cmd,"));
});
