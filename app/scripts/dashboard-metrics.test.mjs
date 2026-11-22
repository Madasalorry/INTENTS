// The owner dashboard (docs/demo/DASHBOARD_SPEC.md): figures, sample-size rules, filters, history
// across a demo reset, the CSV exports and the wording. The scenario is produced by the real
// application code (sends, replies, expiry, a forced reset) so the event shapes cannot drift.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { COPY } from "../src/lib/copy.ts";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { eventsCsv } from "../src/lib/intents-dashboard.ts";
import { record } from "../src/lib/intents-events.ts";
import { integrityProblems } from "../src/lib/intents-integrity.ts";
import {
  MIN_PERCENT_N,
  buildDashboard,
  defaultFilters,
  eventsInFilters,
  filtersToParams,
  flattenMetrics,
  metricsCsv,
  observed,
  parseFilters,
  ratio,
  sampleStatus,
  summary,
} from "../src/lib/intents-metrics.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";
import { resetDemo } from "./seed-demo-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SENT = new Date("2026-10-20T10:00:00Z");
const LATER = new Date("2026-10-28T10:00:00Z");
const DAY = "2026-10-20";
const NOW = new Date();

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  return { db, query, sql };
}

const item = (id, rel, band, extra = {}) => ({
  id,
  intent_relation: rel,
  compat_band: band,
  candidate_age_band: "25-29",
  distance_band: "<5",
  candidate_gender: "woman",
  has_bio: true,
  profile_version: "2026-10-01T00:00:00Z",
  ...extra,
});
const ctxOf = ({ id: _id, position: _p, ...rest }) => ({ viewer_intent: "dating", candidate_intent: "dating", ...rest });

/** A small history made by the real code: sends, a reply and match, a dismissal, expiry, a refusal. */
async function scenario() {
  const t = await freshDb();
  const { query, sql } = t;
  for (const id of ["t1", "t2", "t3", "t4", "demo-1"]) {
    await query(`insert into profiles (user_id, display_name, age, city, intent, is_sample) values ($1, $2, 30, 'London', 'dating', $3) on conflict (user_id) do nothing`, [id, `Name ${id}`, id.startsWith("demo")]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, $2) on conflict (user_id) do update set balance = 10, daily_spend = 0, day_key = $2`, [id, DAY]);
  }
  await query(`update profiles set updated_at = '2026-10-01T00:00:00Z' where user_id = 'demo-1'`);
  const cT2 = item("t2", "same", "high");
  const cT3 = item("t3", "one_step", "mid");
  const cDemo = item("demo-1", "far", "low");

  await record(query, "demo_seeded", { profiles: 24, config_version: "aaa111" });
  for (const u of ["t1", "t2", "t3", "t4"]) await record(query, "sign_in", { user_id: u, method: "sign_in" });
  await record(query, "session_start", { user_id: "t1", session_id: "s1" });
  await record(query, "session_context", { user_id: "t1", session_id: "s1", device: "mobile", viewport: "narrow" });
  await record(query, "onboarding_completed", { user_id: "t1", session_id: "s1" });
  await record(query, "onboarding_completed", { user_id: "t2" });
  await record(query, "profile_photos_saved", { user_id: "t1", session_id: "s1", count: 1 });
  await record(query, "profiles_displayed", { user_id: "t1", session_id: "s1", count: 3, viewer_intent: "dating", items: [{ ...cT2, position: 1 }, { ...cT3, position: 2 }, { ...cDemo, position: 3 }] });
  await record(query, "profiles_filtered_out", { user_id: "t1", session_id: "s1", photo: 1, age: 2, distance: 0, intent: 3, gender: 0, other: 0 });
  for (const [p, pos] of [["t2", 1], ["t3", 2], ["demo-1", 3]]) await record(query, "profile_viewed", { user_id: "t1", session_id: "s1", profile_id: p, position: pos, list: "discover" });

  const send = (from, to, level, c, position, session = "s1") =>
    allocateInterest(sql, from, to, level, SENT, { position, list: "discover", sessionId: session, context: ctxOf(c) });
  const toT2 = await send("t1", "t2", "strong", cT2, 1);
  const toT3 = await send("t1", "t3", "standard", cT3, 2);
  const toDemo = await send("t1", "demo-1", "standard", cDemo, 3);
  const fromT4 = await send("t4", "t1", "high", item("t1", "same", "high"), 1, "s4");
  for (const r of [toT2, toT3, toDemo, fromT4]) assert.equal(r.ok, true);

  await record(query, "profile_exit", { user_id: "t1", session_id: "s1", profile_id: "t2", dwell_ms: 4000, exit: "interest", position: 1, list: "discover" });
  await record(query, "profile_exit", { user_id: "t1", session_id: "s1", profile_id: "t3", dwell_ms: 2000, exit: "interest", position: 2, list: "discover" });
  await record(query, "profile_exit", { user_id: "t1", session_id: "s1", profile_id: "demo-1", dwell_ms: 1000, exit: "next", position: 3, list: "discover" });

  // The interest every new tester gets from sample-sam (test data).
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('seed-t1', 'sample-sam', 't1', 'strong', 5, 'pending', '2027-01-01')`);
  const inbox = (user, rows) =>
    record(query, "inbox_displayed", { user_id: user, session_id: `s-${user}`, count: rows.length, items: rows.map((r, i) => ({ position: i + 1, badge: "x", ...r })) });
  await inbox("t2", [{ interest_id: toT2.interest_id, sender_id: "t1", ...item("t1", "same", "high") }]);
  await inbox("t3", [{ interest_id: toT3.interest_id, sender_id: "t1", ...item("t1", "same", "mid") }]);
  await inbox("t1", [{ interest_id: fromT4.interest_id, sender_id: "t4", ...item("t4", "same", "high") }, { interest_id: "seed-t1", sender_id: "sample-sam", synthetic: true, ...item("sample-sam", "one_step", "mid") }]);
  await record(query, "interest_opened", { recipient_id: "t2", sender_id: "t1", interest_id: toT2.interest_id, level: "strong" });
  await record(query, "interest_opened", { recipient_id: "t1", sender_id: "sample-sam", interest_id: "seed-t1", level: "strong" });

  const reply = await reciprocateInterest(sql, "t2", toT2.interest_id, "high", SENT, { sessionId: "s-t2", position: 1 });
  assert.equal(reply.ok, true);
  await record(query, "message_sent", { match_id: reply.match_id, sender_id: "t1", message_length: 5, is_first_message: true });
  await record(query, "message_sent", { match_id: reply.match_id, sender_id: "t2", message_length: 7, is_first_message: false });

  await query(`update interests set status = 'dismissed' where id = $1`, [toT3.interest_id]);
  await record(query, "interest_dismissed", { recipient_id: "t3", interest_id: toT3.interest_id, sender_id: "t1", level: "standard" });
  const refused = await send("t1", "t2", "standard", cT2, 1);
  assert.equal(refused.ok, false);

  await record(query, "search_criteria_changed", { user_id: "t1", session_id: "s1", fields: ["ageMax"], changes: { ageMax: [40, 45] } });
  await record(query, "profiles_displayed", { user_id: "t1", session_id: "s1", count: 5, viewer_intent: "dating", items: [] });
  await expireDue(sql, LATER); // t4 -> t1 and t1 -> demo-1 were never answered
  await query(`insert into events (id, name, user_id, props) values ('old-1', 'sign_in', 't2', '{}')`); // from before migration 0020
  await record(query, "profile_viewed", { user_id: "demo-1", profile_id: "t1" }); // a demo account acting: test data

  const events = async () => query(`select id, name, user_id, subject_id, seq, session_id, account_type, created_at, props from events order by seq`);
  const testers = [{ id: "t1", name: "Name t1" }, { id: "t2", name: "Name t2" }, { id: "t3", name: "Name t3" }, { id: "t4", name: "Name t4" }];
  const profiles = async () => query(`select user_id as id, display_name as name, updated_at from profiles`);
  const build = async (filters = defaultFilters(NOW), integrity = null) =>
    buildDashboard({ events: await events(), seeds: [{ version: "aaa111", at: new Date(Date.now() - 1000).toISOString() }], testers, profiles: await profiles(), integrity, filters, now: NOW });
  return { ...t, events, build, ids: { toT2, toT3, toDemo, fromT4, reply, refused } };
}

const get = (d, section, id) => d.sections.find((s) => s.id === section).metrics.find((m) => m.id === id);
const tableOf = (d, section, id) => d.sections.find((s) => s.id === section).tables.find((x) => x.id === id);
const rowOf = (table, label) => table.rows.find((r) => r.label === label);
const val = (cell) => cell.value;

// ------------------------------------------------------------ sample-size rules

test("a percentage needs 10 observations; the count behind it is always kept", () => {
  assert.deepEqual([9, 10, 29, 30, 99, 100].map(sampleStatus), ["hidden", "very_small", "very_small", "indicative", "indicative", "ok"]);
  assert.equal(MIN_PERCENT_N, 10);
  const small = ratio("a", "x", 3, 9, 6);
  assert.deepEqual([small.value, small.status, small.numerator, small.denominator], [null, "hidden", 3, 9]);
  const ten = ratio("a", "x", 5, 10, 6);
  assert.deepEqual([ten.value, ten.status, ten.kind], [50, "very_small", "calculated"]);
  assert.equal(ratio("a", "x", 1, 100, 9).status, "ok");
  assert.equal(ratio("a", "x", 0, 0, 0).value, null, "no division by zero");
  const med = summary("m", "x", [1, 2, 3, 4, 5, 6, 7, 8, 9], 3, "minutes");
  assert.deepEqual([med.value, med.status, med.n], [null, "hidden", 9]);
  assert.equal(summary("m", "x", Array.from({ length: 12 }, (_, i) => i + 1), 6, "minutes").value, 6.5);
  assert.equal(observed("o", "x", 2).status, "ok", "a count is a count");
});

test("fewer than 5 testers is marked anecdotal on calculated figures, 5 or more is not", () => {
  assert.equal(ratio("a", "x", 5, 12, 4).anecdotal, true);
  assert.equal(ratio("a", "x", 5, 12, 5).anecdotal, false);
  assert.equal(summary("m", "x", Array.from({ length: 12 }, (_, i) => i), 4, "count").anecdotal, true);
});

// ------------------------------------------------------------------- filters

test("filters read from a query string, repair bad input, and round trip", () => {
  const now = new Date("2026-11-01T12:00:00Z");
  assert.deepEqual(parseFilters({}, now), { ...defaultFilters(now), from: "2026-10-19", to: "2026-11-01" });
  const f = parseFilters({ from: "2026-10-01", to: "2026-10-31", testers: "a,b c,d", test: "1", vintent: "dating", level: "strong", age: "25-29", compat: "high", rel: "same", list: "inbox", bio: "0", version: "aaa111" }, now);
  assert.deepEqual(f.testers, ["a", "d"], "ids with spaces are dropped");
  assert.deepEqual([f.includeTestData, f.viewerIntent, f.level, f.version], [true, "dating", "strong", "aaa111"]);
  assert.deepEqual(f.candidate, { ageBand: "25-29", compatBand: "high", relation: "same", list: "inbox", hasBio: false });
  assert.deepEqual(parseFilters(filtersToParams(f, now), now), f);
  // Bad values never throw and never widen what is allowed.
  const bad = parseFilters({ from: "nope", to: "2026-13-45", level: "gold", vintent: "x", compat: "best", version: "<script>", list: "all" }, now);
  assert.deepEqual([bad.level, bad.viewerIntent, bad.candidate, bad.version], [null, null, {}, null]);
  assert.equal(parseFilters({ from: "2026-12-01", to: "2026-11-01" }, now).from, "2026-11-01", "from after to is repaired");
  assert.equal(parseFilters({ from: "2020-01-01", to: "2026-11-01" }, now).from, "2025-11-01", "at most a year");
});

// ----------------------------------------------------------------- the figures

test("the figures from a history made by the real code", async () => {
  const { db, build, query } = await scenario();
  const d = await build(defaultFilters(NOW), await integrityProblems(query));

  // 0 data quality
  assert.equal(get(d, "0", "testers").value, 4);
  assert.equal(get(d, "0", "before_new_fields").value, 1, "the pre-0020 event is counted and marked");
  const stamped = buildDashboard({ events: await (async () => (await query(`select id, name, user_id, subject_id, seq, session_id, account_type, created_at, props from events order by seq`)))(), seeds: [], testers: [], profiles: [], integrity: null, filters: defaultFilters(NOW), now: NOW, newFieldsSince: new Date(Date.now() + 60_000).toISOString() });
  assert.equal(get(stamped, "0", "before_new_fields").value, get(stamped, "0", "events").value, "everything is older than a later migration time");
  assert.ok(get(d, "0", "test_data_left_out").value > 0);
  assert.ok(get(d, "0", "events").value > 20);
  assert.equal(tableOf(d, "0", "markers").rows.length, 1, "the demo seed is a dated marker");

  // 1 first run
  const funnel = tableOf(d, "1", "funnel");
  assert.deepEqual(funnel.rows.map((r) => r.cells[0].value), [4, 2, 1, 1, 1, 3], "signed in, onboarded, photo, list, viewed, first interest");
  assert.equal(get(d, "1", "return_rate").value, null, "4 testers: percentage withheld");
  assert.equal(get(d, "1", "return_rate").denominator, 4);

  // 2 discovery and 3 engagement
  assert.equal(get(d, "2", "pool_median").value, null, "one tester: withheld");
  assert.equal(val(rowOf(tableOf(d, "2", "hidden"), "dashReason_intent").cells[0]), 3);
  const endings = tableOf(d, "2", "endings");
  assert.equal(val(rowOf(endings, "dashExit_interest").cells[0]), 2);
  assert.equal(val(rowOf(endings, "dashExit_next").cells[0]), 1);
  const byCompat = tableOf(d, "6", "by_compat");
  assert.deepEqual(["high", "mid", "low"].map((b) => val(rowOf(byCompat, b).cells[0])), [1, 1, 1], "viewed, with the band taken from the list each profile was in");
  assert.deepEqual(["high", "mid", "low"].map((b) => val(rowOf(byCompat, b).cells[1])), [3, 1, 1], "interests by band: t1->t2, t4->t1 and t2's reply (band taken from its Inbox list) are high");

  // 4 search
  assert.equal(get(d, "4", "widened").value, 1);
  assert.deepEqual(tableOf(d, "4", "pool").rows.map((r) => r.cells[0].value), [1, 0, 0], "the list grew after the change");

  // 5 allocation: t1->t2 strong, t1->t3 standard, t1->demo standard, t4->t1 high, and t2's reply (high)
  assert.equal(get(d, "5", "interests").value, 5);
  assert.equal(get(d, "5", "first_contact").value, 4);
  assert.equal(get(d, "5", "replies").value, 1);
  assert.deepEqual(tableOf(d, "5", "levels").rows.map((r) => r.cells[0].value), [2, 2, 1], "standard, high, strong");
  assert.equal(get(d, "5", "tokens_spent").value, 1 + 1 + 5 + 3 + 3);
  assert.equal(get(d, "5", "refused").value, 1);
  assert.equal(val(rowOf(tableOf(d, "5", "refused_by"), "dashRefusal_already_matched").cells[0]), 1);

  // 7 interests and matches: tester -> tester and tester -> demo are separate funnels
  assert.deepEqual(["t2t_sent", "t2t_shown", "t2t_opened", "t2t_replied", "t2t_dismissed", "t2t_expired", "t2t_pending"].map((id) => get(d, "7", id).value), [3, 3, 1, 1, 1, 1, 0]);
  const demo = Object.fromEntries(tableOf(d, "7", "demo_funnel").rows.map((r) => [r.label, r.cells[0].value]));
  assert.deepEqual([demo.dashMSent, demo.dashMExpired, demo.dashMPending, demo.dashMReplied], [1, 1, 0, 0]);
  assert.equal(get(d, "7", "matches").value, 1);
  assert.equal(get(d, "7", "both_wrote").value, 1);

  // 8 the seeded interest is reported on its own and kept out of the main figures
  const seed = Object.fromEntries(tableOf(d, "8", "seed_panel").rows.map((r) => [r.label, r.cells[0].value]));
  assert.deepEqual([seed.dashKSeedShown, seed.dashKSeedOpened, seed.dashKSeedReplied], [1, 1, 0]);
  assert.equal(get(d, "7", "t2t_opened").value, 1, "the seeded interest's open is not in the main funnel");

  // 9 friction
  assert.equal(get(d, "9", "empty_views").value, 0);
  await db.close();
});

test("the search pool effect orders events by seq when timestamps tie, and by time when seq is missing", () => {
  // Fixed, not the module's wall-clock NOW: all events here are dated 2026-11-01, so the filter
  // window must be anchored near that date too, or it drifts out of the default 14-day window as
  // real time passes and every assertion below sees an empty, already-filtered-out event list.
  const fixedNow = new Date("2026-11-01T12:00:00.000Z");
  const at = "2026-11-01T10:00:00.000Z";
  const ev = (name, seq, props, created_at = at) => ({ name, user_id: "t1", seq, session_id: "s1", created_at, props });
  const pool = (events) => {
    const d = buildDashboard({ events, seeds: [], testers: [{ id: "t1", name: "t1" }], profiles: [], integrity: null, filters: { ...defaultFilters(fixedNow), includeTestData: true }, now: fixedNow });
    return tableOf(d, "4", "pool").rows.map((r) => r.cells[0].value);
  };
  const change = { fields: ["ageMax"], changes: { ageMax: [40, 45] } };
  // All three in the same millisecond: only seq tells the order.
  assert.deepEqual(pool([ev("profiles_displayed", 1, { count: 2, items: [] }), ev("search_criteria_changed", 2, change), ev("profiles_displayed", 3, { count: 5, items: [] })]), [1, 0, 0], "list grew");
  assert.deepEqual(pool([ev("profiles_displayed", 1, { count: 5, items: [] }), ev("search_criteria_changed", 2, change), ev("profiles_displayed", 3, { count: 2, items: [] })]), [0, 1, 0], "list shrank");
  // No stored seq (before migration 0020): the array index is not comparable, so time decides.
  const t = (s) => `2026-11-01T10:00:0${s}.000Z`;
  assert.deepEqual(pool([ev("profiles_displayed", null, { count: 2, items: [] }, t(1)), ev("search_criteria_changed", null, change, t(2)), ev("profiles_displayed", null, { count: 5, items: [] }, t(3))]), [1, 0, 0], "no seq: by time");
  // One side has a real seq and the other does not: time decides, not the index stand-in.
  assert.deepEqual(pool([ev("profiles_displayed", null, { count: 2, items: [] }, t(1)), ev("search_criteria_changed", 900, change, t(2)), ev("profiles_displayed", 901, { count: 5, items: [] }, t(3))]), [1, 0, 0], "mixed: by time");
});

test("tester to demo interests never enter the response rates, and unanswered ones are pending, not ignored", async () => {
  const { db, build, sql } = await scenario();
  // t3 sends to the demo profile again later in the window: still unanswered, so pending.
  await sql.query(`update token_accounts set balance = 10, daily_spend = 0, day_key = '2026-11-02' where user_id in ('t3','t2')`);
  await allocateInterest(sql, "t3", "demo-1", "standard", new Date("2026-11-02T09:00:00Z"));
  const d = await build();
  const demo = Object.fromEntries(tableOf(d, "7", "demo_funnel").rows.map((r) => [r.label, r.cells[0].value]));
  assert.deepEqual([demo.dashMSent, demo.dashMExpired, demo.dashMPending], [2, 1, 1]);
  assert.equal(get(d, "7", "t2t_sent").value, 3, "tester-to-tester is unchanged");
  await db.close();
});

// ---------------------------------------------------------------------- filters

// #78 (owner): test data is shown by default; "Hide test data" (test=0) shows real testers only.
// The synthetic count is reported either way (DASHBOARD_SPEC.md, section 0).
test("test data is shown by default, always counted, and left out only when hidden", async () => {
  const { db, build } = await scenario();
  const byDefault = await build();
  const hidden = await build({ ...defaultFilters(NOW), includeTestData: false });
  assert.equal(defaultFilters(NOW).includeTestData, true, "shown by default");
  assert.ok(get(byDefault, "0", "test_data_left_out").value > 0, "counted when shown");
  assert.equal(get(hidden, "0", "test_data_left_out").value, get(byDefault, "0", "test_data_left_out").value, "same count either way");
  assert.ok(get(byDefault, "0", "events").value > get(hidden, "0", "events").value, "hiding leaves test data out");
  await db.close();
});

test("the weight filter keeps only that weight, and the tester filter keeps only those testers", async () => {
  const { db, build } = await scenario();
  const strong = await build({ ...defaultFilters(NOW), level: "strong" });
  assert.equal(get(strong, "5", "interests").value, 1);
  assert.deepEqual(tableOf(strong, "5", "levels").rows.map((r) => r.cells[0].value), [0, 0, 1]);
  const t4 = await build({ ...defaultFilters(NOW), testers: ["t4"] });
  assert.equal(get(t4, "5", "interests").value, 1);
  assert.equal(get(t4, "0", "testers").value, 1);
  await db.close();
});

test("a profile-characteristics filter keeps matching events and counts the ones that lack context", async () => {
  // Real testers only (test data hidden), so the counts are about testers' own events.
  const { db, build, events } = await scenario();
  const high = await build({ ...defaultFilters(NOW), includeTestData: false, candidate: { compatBand: "high" } });
  // t1->t2 and t4->t1 carry the band themselves; t2's reply takes it from the Inbox list it came from.
  assert.equal(get(high, "5", "interests").value, 3);
  assert.equal(get(high, "0", "no_context").value, 0, "every event in this history has a context");

  // An interest written before the context existed: no band, no list.
  const old = { id: "old-send", name: "interest_sent", user_id: "t3", seq: 99999, created_at: new Date().toISOString(), props: { user_id: "t3", interest_id: "int-old", profile_id: "t4", level: "standard", cost: 1 } };
  const rows = await events();
  const run = (filters) => buildDashboard({ events: [...rows, old], seeds: [], testers: [], profiles: [], integrity: null, filters, now: NOW });
  const filtered = run({ ...defaultFilters(NOW), includeTestData: false, candidate: { compatBand: "high" } });
  assert.equal(get(filtered, "5", "interests").value, 3, "the old interest does not match, so it is not counted");
  assert.equal(get(filtered, "0", "no_context").value, 1, "and it is reported as skipped, not silently dropped");
  assert.ok(get(filtered, "0", "warn_no_context"));
  assert.equal(get(run({ ...defaultFilters(NOW), includeTestData: false }), "5", "interests").value, 6, "with no filter it is counted like any other");

  const listed = await build({ ...defaultFilters(NOW), includeTestData: false, candidate: { list: "inbox" } });
  assert.equal(get(listed, "5", "interests").value, 1, "only t2's reply came from the Inbox");
  const intent = await build({ ...defaultFilters(NOW), includeTestData: false, viewerIntent: "relationship" });
  assert.equal(get(intent, "5", "interests").value, 0, "the viewers' intent was dating");
  await db.close();
});

test("the date window excludes other days, and a short window carries a warning", async () => {
  const { db, build } = await scenario();
  const past = await build({ ...defaultFilters(NOW), from: "2020-01-01", to: "2020-01-02" });
  assert.equal(get(past, "0", "events").value, 0);
  assert.ok(get(past, "0", "warn_short"), "under 7 days");
  assert.ok(get(past, "0", "warn_few_testers"));
  const normal = await build();
  assert.equal(get(normal, "0", "warn_short"), undefined);
  await db.close();
});

test("the demo-population filter keeps only what happened under that seed", async () => {
  const { db, events } = await scenario();
  const all = await events();
  const early = { version: "v-old", at: "2000-01-01T00:00:00Z" };
  const late = { version: "v-new", at: new Date(Date.now() + 60_000).toISOString() };
  const base = (version) => buildDashboard({ events: all, seeds: [early, late], testers: [], profiles: [], integrity: null, filters: { ...defaultFilters(NOW), version }, now: NOW });
  assert.ok(get(base("v-old"), "0", "events").value > 0, "everything so far happened under the old seed");
  assert.equal(get(base("v-new"), "0", "events").value, 0, "nothing under a seed that starts later");
  await db.close();
});

// ------------------------------------------------ history survives a demo reset

test("a forced demo reset leaves every figure as it was", async () => {
  const { db, build, query } = await scenario();
  const before = await build();
  await resetDemo(query, { force: true, demoMode: true });
  const after = await build();

  // The reset removed the demo profile and its interest rows; the history is in the events.
  assert.equal((await query(`select count(*)::int as n from profiles where user_id = 'demo-1'`))[0].n, 0);
  assert.equal((await query(`select count(*)::int as n from interests where recipient_id = 'demo-1'`))[0].n, 0);
  const strip = (d) =>
    d.sections
      .filter((s) => s.id !== "0")
      .map((s) => ({ ...s, tables: s.tables.map((x) => (x.id === "profiles" ? { ...x, rows: x.rows.map((r) => ({ ...r, label: r.label.split(" · ").pop() })) } : x)) }));
  assert.deepEqual(strip(after), strip(before));
  assert.equal(tableOf(after, "0", "markers").rows.length, 2, "and the reset is now a marker");
  assert.equal(val(rowOf(tableOf(after, "7", "demo_funnel"), "dashMExpired").cells[0]), 1, "the interest to the demo profile still counts");
  await db.close();
});

test("an edited or reseeded profile is a separate row, and an earlier version is labelled as such", async () => {
  const mk = (id, version, name) => ({ name: "profile_viewed", user_id: "t1", created_at: new Date().toISOString(), props: { profile_id: id, session_id: "s1" }, _v: version, _n: name });
  const lists = [
    { name: "profiles_displayed", user_id: "t1", seq: 1, created_at: new Date(Date.now() - 5000).toISOString(), props: { count: 1, viewer_intent: "dating", items: [{ id: "demo-3", position: 1, intent_relation: "same", compat_band: "high", profile_version: "2026-10-01T00:00:00Z" }] } },
    mk("demo-3", "2026-10-01T00:00:00Z", "Old name"),
  ].map((e, i) => ({ ...e, seq: i + 1 }));
  const later = [
    { name: "profiles_displayed", user_id: "t1", seq: 3, created_at: new Date(Date.now() - 3000).toISOString(), props: { count: 1, viewer_intent: "dating", items: [{ id: "demo-3", position: 1, intent_relation: "same", compat_band: "high", profile_version: "2026-10-25T00:00:00Z" }] } },
    { ...mk("demo-3", "", ""), seq: 4, created_at: new Date(Date.now() - 2000).toISOString() },
  ];
  const d = buildDashboard({
    events: [...lists, ...later],
    seeds: [],
    testers: [{ id: "t1", name: "T" }],
    profiles: [{ id: "demo-3", name: "New name", updated_at: "2026-10-25T00:00:00.000Z" }],
    integrity: null,
    filters: defaultFilters(NOW),
    now: NOW,
  });
  const labels = tableOf(d, "3", "profiles").rows.map((r) => r.label).sort();
  assert.deepEqual(labels, ["New name · demo-3", "demo-3 (earlier version)"]);
});

// ------------------------------------------------------- exports and wording

test("the metrics CSV carries exactly the numbers on screen, with the filters and window", async () => {
  const { db, build } = await scenario();
  const d = await build({ ...defaultFilters(NOW), level: "strong" });
  const csv = metricsCsv(d);
  const lines = csv.trim().split("\n");
  assert.equal(lines[0], "section,metric,kind,numerator,denominator,n,value,unit,testers,sample_status,anecdotal,filters,window_from,window_to,generated_at");
  const flat = flattenMetrics(d);
  assert.equal(lines.length, flat.length + 1, "one row per metric on screen");
  const row = lines.find((l) => l.startsWith("5,interests,"));
  assert.ok(row.startsWith("5,interests,observed,,,,1,count,"));
  assert.ok(row.includes(d.filters.from) && row.includes('""level"":""strong""'), "the filters travel with the numbers");
  // A hidden percentage is an empty value, never a made-up number.
  assert.ok(lines.some((l) => l.startsWith("1,return_rate,calculated,0,4,,,percent,")));
  assert.ok(!csv.split("\n").some((l) => /,=|,\+|,@/.test(l.replace(/"[^"]*"/g, ""))), "no cell starts like a formula");
  await db.close();
});

test("the events CSV honours the date, tester and test-data filters and keeps the new columns", async () => {
  const { db, events } = await scenario();
  const all = await events();
  const seeds = [];
  // Hiding test data (test=0) leaves demo events out; the default (#78) keeps them.
  const realOnly = { ...defaultFilters(NOW), includeTestData: false };
  const keepDefault = eventsInFilters(all, realOnly, seeds);
  assert.ok(keepDefault.length < all.length, "test data and nothing outside is left out");
  assert.ok(keepDefault.every((e) => !String(e.user_id).startsWith("demo-")));
  assert.ok(eventsInFilters(all, defaultFilters(NOW), seeds).some((e) => String(e.user_id).startsWith("demo-")), "shown by default");
  const t4 = eventsInFilters(all, { ...realOnly, testers: ["t4"] }, seeds);
  assert.ok(t4.length > 0 && t4.every((e) => (e.subject_id ?? e.user_id) === "t4" || e.props?.user_id === "t4" || e.user_id === "t4"));
  assert.equal(eventsInFilters(all, { ...defaultFilters(NOW), from: "2020-01-01", to: "2020-01-01" }, seeds).length, 0);
  const csv = eventsCsv(keepDefault).split("\n");
  assert.equal(csv[0], "id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type");
  await db.close();
});

test("every piece of wording the dashboard uses is in copy.ts", () => {
  const source = readFileSync(join(ROOT, "src/lib/intents-metrics.ts"), "utf8");
  const literal = [...source.matchAll(/"(dash[A-Za-z0-9]+)"/g)].map((m) => m[1]);
  const missing = literal.filter((key) => !(key in COPY.standard));
  assert.deepEqual(missing, []);
  const families = {
    dashReason_: ["photo", "age", "distance", "intent", "gender", "other"],
    dashExit_: ["interest", "reciprocate", "pass", "dismiss", "next", "previous", "back", "tab", "other"],
    dashLevel_: ["standard", "high", "strong"],
    dashPool_: ["up", "down", "same"],
    dashRefusal_: ["active_interest_exists", "incoming_interest_exists", "already_matched", "unmatched_pair", "pair_dismissed", "insufficient_balance", "daily_spend_cap", "interest_not_pending"],
    dashUnmatch_: ["unmatch", "block", "report"],
    dashScreen_: ["onboarding", "discover", "inbox", "chat", "you"],
    dashErrorKind_: ["network", "unauthorized", "forbidden", "render", "other"],
    dashOnboardingError_: ["incomplete", "age", "intent", "preferences", "gender"],
  };
  for (const [prefix, values] of Object.entries(families)) for (const v of values) assert.ok(`${prefix}${v}` in COPY.standard, `${prefix}${v}`);
  for (let i = 0; i <= 9; i++) for (const part of ["Title", "Q", "How", "Cant"]) assert.ok(`dashSec${i}${part}` in COPY.standard, `dashSec${i}${part}`);
});

test("every label a real dashboard shows is wording or a stored value, never a missing key", async () => {
  const { db, build } = await scenario();
  const d = await build();
  const labels = new Set();
  for (const s of d.sections) {
    for (const k of [s.question, s.how, s.cannotShow]) labels.add(k);
    for (const m of s.metrics) labels.add(m.label);
    for (const tb of s.tables) {
      labels.add(tb.title);
      tb.columns.forEach((c) => labels.add(c));
      tb.rows.forEach((r) => labels.add(r.label));
    }
  }
  const lost = [...labels].filter((l) => l.startsWith("dash") && !(l in COPY.standard));
  assert.deepEqual(lost, []);
  await db.close();
});

// ------------------------------------------------------------- access (source)

test("only the owner can reach the page data and both exports, and the page reads no database itself", () => {
  const fn = readFileSync(join(ROOT, "src/lib/dashboard.functions.ts"), "utf8");
  assert.ok(fn.includes("requireOwner()") && fn.indexOf("requireOwner()") < fn.indexOf("loadDashboard("), "checked before any data is read");
  for (const file of ["src/routes/admin/analytics[.]csv.ts", "src/routes/admin/metrics[.]csv.ts"]) {
    const src = readFileSync(join(ROOT, file), "utf8");
    assert.ok(src.includes("await requireOwner()"), file);
    assert.ok(src.indexOf("requireOwner()") < src.indexOf("getSql"), `${file}: the owner check comes first`);
    assert.ok(src.includes('"no-store"'), `${file}: not cached`);
    assert.ok(src.includes("403") && src.includes("401"), file);
  }
  const page = readFileSync(join(ROOT, "src/routes/admin/analytics.tsx"), "utf8");
  assert.ok(!page.includes("@/lib/db") && !page.includes("getSql"), "the page itself never touches the database");
  assert.ok(!/\b(score|rank|leaderboard|top)\b/i.test(Object.values(COPY.standard).filter((v, i) => Object.keys(COPY.standard)[i].startsWith("dash")).join(" ")), "no ranking language in the dashboard wording");
});
