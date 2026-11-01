// Event tracking for the testing phase (docs/demo/MEASUREMENT_SPEC.md, migration 0020).
// Bands and privacy, atomic once-only events, exact ordering, refused sends, silent status changes,
// the migration on existing data, and the client-event allowlist.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import {
  COMPAT_HIGH_FROM,
  COMPAT_MID_FROM,
  activityBand,
  ageBand,
  compatBand,
  distanceBand,
  exposureContext,
  intentRelation,
  listItems,
  profileVersion,
} from "../src/lib/intents-context.ts";
import { accountTypeOf, record, recordOnce, track, trackOnce } from "../src/lib/intents-events.ts";
import { blockPair, hideReported } from "../src/lib/intents-safety.ts";
import { compatibility } from "../src/lib/intents-score.ts";
import { CLIENT_EVENT_NAMES, MAX_DWELL_MS, deviceClass, errorCategory, parseClientEvent } from "../src/lib/intents-track.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIGRATIONS = join(ROOT, "migrations");
const files = () => readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
const NOW = new Date("2026-10-18T10:00:00Z");
const DAY = "2026-10-18";

async function freshDb(upTo) {
  const db = new PGlite();
  for (const file of files()) {
    if (upTo && file > upTo) break;
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  const user = async (id, balance = 10, spend = 0) => {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating') on conflict (user_id) do nothing`, [id]);
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,$2,$3,$4)
       on conflict (user_id) do update set balance = $2, daily_spend = $3, day_key = $4`,
      [id, balance, spend, DAY],
    );
  };
  return { db, query, sql, user };
}

// ---------- bands ----------

test("compatibility band: 65 and over high, 45 to 64 mid, under 45 low", () => {
  assert.equal(COMPAT_HIGH_FROM, 65);
  assert.equal(COMPAT_MID_FROM, 45);
  for (const [score, band] of [[100, "high"], [65, "high"], [64, "mid"], [45, "mid"], [44, "low"], [0, "low"]]) {
    assert.equal(compatBand(score), band, String(score));
  }
});

test("age, distance and activity bands have exact edges", () => {
  assert.deepEqual([18, 24, 25, 29, 30, 34, 35, 44, 45, 80].map(ageBand), ["18-24", "18-24", "25-29", "25-29", "30-34", "30-34", "35-44", "35-44", "45+", "45+"]);
  assert.deepEqual([0, 4.9, 5, 14.9, 15, 29.9, 30, 59.9, 60, 400].map(distanceBand), ["<5", "<5", "5-15", "5-15", "15-30", "15-30", "30-60", "30-60", "60+", "60+"]);
  const ago = (days) => new Date(NOW.getTime() - days * 86_400_000);
  assert.deepEqual([0.5, 1, 1.01, 3, 3.01, 7, 7.01, 30].map((d) => activityBand(ago(d), NOW)), ["1d", "1d", "3d", "3d", "7d", "7d", "older", "older"]);
});

test("intent relation names the locked categories", () => {
  assert.equal(intentRelation("dating", "dating"), "same");
  assert.equal(intentRelation("relationship", "dating"), "one_step");
  assert.equal(intentRelation("not_sure", "nsa"), "not_sure");
  assert.equal(intentRelation("dating", "not_sure"), "not_sure");
  assert.equal(intentRelation("relationship", "drinks"), "two_steps");
  assert.equal(intentRelation("relationship", "nsa"), "far");
});

const ROW = {
  viewer_intent: "dating",
  intent: "relationship",
  age: 31,
  dist_km: 12.4,
  active_at: new Date(NOW.getTime() - 2 * 86_400_000),
  age_min: 25,
  age_max: 40,
  max_distance_km: 50,
  updated_at: "2026-10-17T09:08:07.654Z",
  gender: "woman",
  has_bio: true,
  prompt_count: 2,
  interest_count: 3,
  photo_count: 1,
  casual_style: null,
};

test("context is bands and categories only, and its band is the band of the real score", () => {
  const ctx = exposureContext(ROW, NOW);
  const score = compatibility(
    { age: 0, distanceKm: 0, intent: "dating", activeAt: ROW.active_at, ageMin: 25, ageMax: 40, maxDistanceKm: 50 },
    { age: 31, distanceKm: 12.4, intent: "relationship", activeAt: ROW.active_at, ageMin: 0, ageMax: 0, maxDistanceKm: 0 },
    NOW,
  );
  assert.equal(ctx.compat_band, compatBand(score));
  assert.deepEqual(ctx, {
    viewer_intent: "dating",
    candidate_intent: "relationship",
    intent_relation: "one_step",
    candidate_age_band: "30-34",
    distance_band: "5-15",
    activity_band: "3d",
    compat_band: ctx.compat_band,
    candidate_gender: "woman",
    has_bio: true,
    prompt_count: 2,
    interest_count: 3,
    photo_count: 1,
    profile_version: "2026-10-17T09:08:07Z",
  });
  // Nothing exact about the person, and no score.
  const text = JSON.stringify(ctx);
  assert.ok(!text.includes("12.4") && !/"(age|score|compat|compatibility|distance_km|latitude|longitude)"/.test(text));
  assert.equal(profileVersion(null), null);
});

test("list items keep order, carry positions, drop the repeated viewer intent and stay small", () => {
  const rows = Array.from({ length: 130 }, (_, i) => ({ ...ROW, id: `p${i}` }));
  const items = listItems(rows, NOW);
  assert.equal(items.length, 100, "capped");
  assert.deepEqual([items[0].id, items[0].position, items[99].position], ["p0", 1, 100]);
  assert.ok(items.every((item) => !("viewer_intent" in item) && "compat_band" in item));
});

// ---------- recording ----------

test("record fills session, account type and an increasing sequence; events in one transaction keep their order", async () => {
  const { db, query, sql } = await freshDb();
  assert.deepEqual(["u1", "demo-3", "sample-sam", null].map(accountTypeOf), ["real", "demo", "sample", null]);
  await record(query, "a", { user_id: "u1", session_id: "s1" });
  await record(query, "b", { user_id: "demo-3" });
  await sql.transaction(async (tx) => {
    await record(tx.query, "t1", { user_id: "u1" });
    await record(tx.query, "t2", { user_id: "u1" });
    await record(tx.query, "t3", { user_id: "u1" });
  });
  const rows = await query(`select name, session_id, account_type, seq, created_at from events order by seq`);
  assert.deepEqual(rows.map((r) => r.name), ["a", "b", "t1", "t2", "t3"]);
  assert.deepEqual([rows[0].session_id, rows[0].account_type, rows[1].account_type, rows[1].session_id], ["s1", "real", "demo", null]);
  // A recipient-side event is about the recipient, so it takes the recipient's type, not the sender's.
  await record(query, "interest_opened", { recipient_id: "u9", sender_id: "sample-sam", interest_id: "seed-u9" });
  assert.equal((await query(`select account_type from events where name = 'interest_opened'`))[0].account_type, "real");
  const seqs = rows.map((r) => Number(r.seq));
  assert.ok(seqs.every((n, i) => i === 0 || n > seqs[i - 1]), "strictly increasing");
  assert.equal(new Set(rows.slice(2).map((r) => String(r.created_at))).size, 1, "same created_at in a transaction: seq is what orders them");
  await db.close();
});

test("recordOnce writes once per key and name; the same key under another name is a different event", async () => {
  const { db, query } = await freshDb();
  assert.equal(await recordOnce(query, "x", "k", { user_id: "u1" }), true);
  assert.equal(await recordOnce(query, "x", "k", { user_id: "u1" }), false);
  assert.equal(await recordOnce(query, "y", "k", { user_id: "u1" }), true);
  assert.equal((await query(`select count(*)::int as n from events where dedupe_key = 'k'`))[0].n, 2);
  assert.equal(await trackOnce(query, "x", "k", {}), false);
  await db.close();
});

test("track never throws, so an analytics failure cannot break an action", async () => {
  const failing = async () => {
    throw new Error("db is down");
  };
  const original = console.error;
  console.error = () => undefined;
  try {
    assert.equal(await track(failing, "x", { user_id: "u1" }), false);
    assert.equal(await trackOnce(failing, "x", "k", {}), false);
  } finally {
    console.error = original;
  }
});

const url = process.env.TEST_DATABASE_URL;
const hasTestDb = Boolean(url && url.toLowerCase().includes("test"));

test("simultaneous recordOnce calls on Postgres write exactly one event", { skip: !hasTestDb && "TEST_DATABASE_URL is not set" }, async () => {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  const query = async (text, params = []) => (await pool.query(text, params)).rows;
  const key = `race-${crypto.randomUUID()}`;
  try {
    const results = await Promise.all(Array.from({ length: 20 }, () => recordOnce(query, "race_test", key, { user_id: "race-user" })));
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal((await query(`select count(*)::int as n from events where name = 'race_test' and dedupe_key = $1`, [key]))[0].n, 1);
  } finally {
    await query(`delete from events where name = 'race_test' and dedupe_key = $1`, [key]);
    await pool.end();
  }
});

// ---------- the migration on existing data ----------

test("migration 0020 keeps existing events as they were and is safe to run twice", async () => {
  const { db, query } = await freshDb("0019_coordinates_activity.sql");
  await query(`insert into events (id, name, user_id, props) values ('old-1', 'interest_sent', 'u1', '{"level":"high","dedupe_key":"legacy"}'), ('old-2', 'interest_sent', 'u1', '{"level":"high","dedupe_key":"legacy"}')`);
  const before = await query(`select id, name, user_id, subject_id, props, created_at from events order by id`);
  const sqlText = readFileSync(join(MIGRATIONS, "0020_events_measurement.sql"), "utf8");
  await db.exec(sqlText);
  await db.exec(sqlText);
  const after = await query(`select id, name, user_id, subject_id, props, created_at, seq, session_id, account_type, dedupe_key from events order by id`);
  assert.equal(after.length, 2);
  for (const [i, row] of after.entries()) {
    for (const key of ["id", "name", "user_id", "subject_id", "created_at"]) assert.deepEqual(row[key], before[i][key], key);
    assert.deepEqual(row.props, before[i].props, "props untouched, including legacy duplicates");
    assert.ok(Number(row.seq) > 0);
    assert.equal(row.dedupe_key, null, "history has no dedupe key, so the unique index cannot clash with it");
    assert.equal(row.session_id, null);
  }
  assert.notEqual(after[0].seq, after[1].seq);
  await db.close();
});

// ---------- allocation: completed and refused sends ----------

test("a completed send records the choice, spend and send in order, with context, session and consistent balances", async () => {
  const { db, query, sql, user } = await freshDb();
  await user("u1", 10, 0);
  await user("u2");
  await record(query, "interest_choice_opened", { user_id: "u1", profile_id: "u2", balance: 10 });
  const result = await allocateInterest(sql, "u1", "u2", "high", NOW, {
    position: 3,
    list: "discover",
    sessionId: "sess-1",
    context: exposureContext(ROW, NOW),
  });
  assert.equal(result.ok, true);
  const rows = await query(`select name, session_id, props from events where user_id in ('u1') or subject_id = 'u2' order by seq`);
  assert.deepEqual(rows.map((r) => r.name), ["interest_choice_opened", "tokens_spent", "interest_sent", "interest_received"]);
  const spent = rows[1].props;
  assert.equal(spent.balance_before - spent.cost, spent.balance_after);
  assert.equal(spent.daily_spend_before + spent.cost, spent.daily_spend_after);
  assert.deepEqual([spent.balance_before, spent.balance_after], [10, 7]);
  const sent = rows[2];
  assert.equal(sent.session_id, "sess-1");
  assert.deepEqual([sent.props.position, sent.props.list, sent.props.compat_band, sent.props.intent_relation], [3, "discover", exposureContext(ROW, NOW).compat_band, "one_step"]);
  assert.ok(rows.slice(1).every((r) => r.session_id === "sess-1"));
  await db.close();
});

test("every refusal leaves one interest_rejected with its reason and the balance, and changes nothing else", async () => {
  const { db, query, sql, user } = await freshDb();
  for (const id of ["u1", "u2", "u3", "u4", "u5", "u6", "u7", "u8", "u9", "u10", "u11"]) await user(id);
  await user("u9", 0, 0); // nothing left
  await user("u10", 5, 10); // daily cap reached
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b, active) values ('m1','u5','u6','standard','standard',true), ('m2','u7','u8','standard','standard',false)`);

  assert.equal((await allocateInterest(sql, "u1", "u2", "standard", NOW)).ok, true);
  await allocateInterest(sql, "u3", "u4", "standard", NOW);
  const cases = [
    ["u1", "u2", "active_interest_exists", 409],
    ["u4", "u3", "incoming_interest_exists", 409],
    ["u5", "u6", "already_matched", 409],
    ["u7", "u8", "unmatched_pair", 409],
    ["u9", "u11", "insufficient_balance", 402],
    ["u10", "u11", "daily_spend_cap", 429],
  ];
  for (const [from, to, reason, code] of cases) {
    const before = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [from]))[0];
    const result = await allocateInterest(sql, from, to, "standard", NOW, { position: 2, list: "discover", sessionId: "s9" });
    assert.deepEqual([result.ok, result.code, result.error], [false, code, reason], reason);
    const rows = await query(`select props, session_id from events where name = 'interest_rejected' and user_id = $1 and props->>'reason' = $2`, [from, reason]);
    assert.equal(rows.length, 1, reason);
    assert.equal(rows[0].session_id, "s9");
    assert.deepEqual([rows[0].props.profile_id, rows[0].props.level, rows[0].props.position, rows[0].props.list], [to, "standard", 2, "discover"]);
    assert.equal(rows[0].props.balance, Number(before.balance), `${reason}: balance`);
    assert.equal(rows[0].props.daily_spend, Number(before.daily_spend), `${reason}: daily spend`);
    const after = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [from]))[0];
    assert.deepEqual({ ...after }, { ...before }, `${reason}: nothing spent`);
    assert.equal((await query(`select count(*)::int as n from events where user_id = $1 and name in ('interest_sent','tokens_spent')`, [from]))[0].n, from === "u1" ? 2 : 0, `${reason}: no new send recorded (u1 has its one earlier send: tokens_spent + interest_sent)`);
  }
  // The older event for the daily cap is still written.
  assert.equal((await query(`select count(*)::int as n from events where name = 'daily_spend_limit_reached' and user_id = 'u10'`))[0].n, 1);
  await db.close();
});

// ---------- silent status changes ----------

test("block and report now return what they closed, so it can be recorded", async () => {
  const { db, query, user } = await freshDb();
  for (const id of ["a", "b", "c"]) await user(id);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('i1','a','b','standard',1,'pending', now() + interval '7 days'), ('i2','b','a','high',3,'pending', now() + interval '7 days')`);
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m1','a','c','standard','standard')`);
  const blocked = await blockPair(query, "a", "b");
  assert.deepEqual(blocked.closed.map((r) => r.id).sort(), ["i1", "i2"]);
  assert.deepEqual(blocked.ended, []);
  const blockC = await blockPair(query, "a", "c");
  assert.deepEqual(blockC.ended.map((r) => r.id), ["m1"]);
  assert.deepEqual((await blockPair(query, "a", "c")).ended, [], "already ended: nothing to record twice");

  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('i3','c','a','strong',5,'pending', now() + interval '7 days')`);
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m2','a','b','standard','standard') on conflict do nothing`);
  const hidden = await hideReported(query, "a", "c");
  assert.deepEqual(hidden.dismissed.map((r) => [r.id, r.sender_id, r.level]), [["i3", "c", "strong"]]);
  assert.equal(hidden.refunded, false);
  assert.deepEqual(hidden.unmatched, []);
  await db.close();
});

// ---------- privacy ----------

const BANNED_KEYS = /^(email|password|passwd|token|session_token|secret|body|text|note|bio|address|ip|user_agent|latitude|longitude|lat|lng|score|compat|compatibility|age|distance_km|city)$/i;

function scan(value, path, problems) {
  if (Array.isArray(value)) return value.forEach((v, i) => scan(v, `${path}[${i}]`, problems));
  if (value && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      if (BANNED_KEYS.test(key)) problems.push(`${path}.${key}`);
      scan(inner, `${path}.${key}`, problems);
    }
  } else if (typeof value === "string" && /@/.test(value)) {
    problems.push(`${path} contains @`);
  }
}

test("no event carries an email, password, token, message text, exact age or location, or a compatibility score", async () => {
  const { db, query, sql, user } = await freshDb();
  for (const id of ["u1", "u2", "u3"]) await user(id);
  const ctx = exposureContext(ROW, NOW);
  await allocateInterest(sql, "u1", "u2", "strong", NOW, { sessionId: "s", position: 1, list: "discover", context: ctx });
  await allocateInterest(sql, "u1", "u2", "standard", NOW, { sessionId: "s" });
  await record(query, "profiles_displayed", { user_id: "u1", session_id: "s", count: 1, viewer_intent: "dating", items: listItems([{ ...ROW, id: "u2" }], NOW) });
  await record(query, "message_sent", { match_id: "m", sender_id: "u1", message_length: 12, is_first_message: true });
  await record(query, "search_criteria_changed", { user_id: "u1", fields: ["ageMax"], changes: { ageMax: [40, 45] } });
  const problems = [];
  for (const row of await query(`select name, props from events`)) scan(row.props, row.name, problems);
  assert.deepEqual(problems, []);
  // The scan really would catch them.
  const caught = [];
  scan({ email: "a@b.c", nested: { password: "x", items: [{ score: 80 }] } }, "probe", caught);
  assert.equal(caught.length, 4);
  await db.close();
});

// ---------- client events ----------

test("client events: only listed names with exactly the listed fields", () => {
  assert.deepEqual([...CLIENT_EVENT_NAMES].sort(), ["client_error", "profile_exit", "screen_viewed", "session_context", "sign_out"]);
  const ok = (name, props) => parseClientEvent({ name, props }).ok;
  assert.equal(ok("screen_viewed", { screen: "inbox" }), true);
  assert.equal(ok("profile_exit", { profile_id: "demo-3", dwell_ms: 4200, exit: "next", position: 2, list: "discover" }), true);
  assert.equal(ok("profile_exit", { profile_id: "u1", dwell_ms: MAX_DWELL_MS, exit: "pass" }), true);
  assert.equal(ok("sign_out", {}), true);
  assert.equal(ok("session_context", { device: "mobile", viewport: "narrow" }), true);
  assert.equal(ok("client_error", { category: "network", screen: "chat" }), true);

  // Not allowed: a name the server writes itself, unknown fields, free text, bad values.
  for (const bad of [
    { name: "interest_sent", props: {} },
    { name: "tokens_spent", props: { cost: 0 } },
    { name: "screen_viewed", props: { screen: "inbox", extra: "x" } },
    { name: "screen_viewed", props: { screen: "settings" } },
    { name: "client_error", props: { category: "render", message: "boom: a@b.c" } },
    { name: "client_error", props: { category: "Error: boom" } },
    { name: "profile_exit", props: { profile_id: "has space", dwell_ms: 1, exit: "next" } },
    { name: "profile_exit", props: { profile_id: "u1", dwell_ms: MAX_DWELL_MS + 1, exit: "next" } },
    { name: "profile_exit", props: { profile_id: "u1", dwell_ms: -1, exit: "next" } },
    { name: "profile_exit", props: { profile_id: "u1", dwell_ms: 1.5, exit: "next" } },
    { name: "profile_exit", props: { profile_id: "u1", dwell_ms: 5, exit: "swiped" } },
    { name: "profile_exit", props: { profile_id: "u1", dwell_ms: 5, exit: "next", position: 0 } },
    { name: "sign_out", props: { email: "a@b.c" } },
    { name: 7, props: {} },
    null,
    "screen_viewed",
  ]) {
    assert.equal(parseClientEvent(bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(parseClientEvent({ name: "sign_out" }).ok, true, "missing props means none");
});

test("errors are reduced to a category, and device classes come from the width only", () => {
  assert.deepEqual(
    [new Error("Unauthorized"), new Error("Forbidden"), new TypeError("Failed to fetch"), new Error("x is not a function"), undefined].map(errorCategory),
    ["unauthorized", "forbidden", "network", "render", "other"],
  );
  assert.deepEqual(deviceClass(390), { device: "mobile", viewport: "narrow" });
  assert.deepEqual(deviceClass(820), { device: "tablet", viewport: "medium" });
  assert.deepEqual(deviceClass(1440), { device: "desktop", viewport: "wide" });
});

// ---------- wiring (the server functions need a request, so these check the source) ----------

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

test("server functions record through the best-effort path and every new event is wired", () => {
  const source = read("src/lib/intents.functions.ts");
  assert.ok(!/\bawait record\(/.test(source) && !/\bawait recordOnce\(/.test(source), "no direct record: all go through emit, which swallows failures");
  for (const name of ["profile_passed", "discover_empty", "inbox_displayed", "inbox_empty", "interest_closed", "onboarding_failed", "profile_photos_saved", "profile_photos_failed"]) {
    assert.ok(source.includes(`"${name}"`), name);
  }
  assert.ok(source.includes('reason: "block"') && source.includes('reason: "report"') && source.includes('reason: "unmatch"'));
  assert.ok(/emitOnce\([^]*"interest_opened"[^]*interest_opened:\$\{data\.interestId\}/.test(source), "interest_opened is once per interest");
  assert.ok(/changes[^]*search_criteria_changed|search_criteria_changed[^]*changes/.test(source), "old and new search values");
  assert.ok(read("src/lib/track.functions.ts").includes("authMiddleware") && read("src/lib/track.functions.ts").includes("parseClientEvent"));
});

test("the app records dwell, the way a view ended, screens and the real profile-open", () => {
  const ui = read("src/routes/index.tsx");
  assert.ok(ui.includes('trackEvent("profile_exit"') && ui.includes("takeExit()"));
  for (const reason of ["next", "previous", "back", "tab", "interest", "reciprocate", "pass", "dismiss"]) assert.ok(ui.includes(`setExit("${reason}")`) || ui.includes(`"${reason}"`), reason);
  assert.ok(ui.includes('trackEvent("screen_viewed"') && ui.includes('trackEvent("session_context"'));
  // interest_opened comes from opening the profile, not from listing the Inbox.
  const effectLoop = /useEffect\([^]*?for \(const item of items\)[^]*?noteInterestOpened/.test(ui);
  assert.equal(effectLoop, false, "the Inbox list effect no longer marks every listed interest as opened");
  assert.ok(/onOpenProfile=\{\(\) => \{[^}]*noteInterestOpened/.test(ui));
  // TanStack refuses to import any *.client.* file in the server build, and the error screen is
  // rendered on the server, so the browser helper must not use that name.
  for (const importer of ["src/lib/error-component.tsx", "src/lib/auth/gates.tsx", "src/routes/index.tsx"]) {
    assert.ok(!/from "[^"]*\.client"/.test(read(importer)), `${importer} imports no *.client file`);
  }
  assert.ok(read("src/lib/error-component.tsx").includes('trackEvent("client_error"'));
  assert.ok(read("src/lib/auth/gates.tsx").includes('trackEventNow("sign_out")'));
});
