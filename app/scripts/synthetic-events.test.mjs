// Test-data tagging: the interest seeded from sample-sam (id `seed-…`) and sample-* / demo-* accounts
// are set apart from real testing. Nothing is deleted; token rules are unchanged.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { eventsCsv } from "../src/lib/intents-dashboard.ts";
import { isSyntheticEvent, splitSynthetic } from "../src/lib/intents-events.ts";
import { buildDashboard, defaultFilters } from "../src/lib/intents-metrics.ts";
import { oodaFromEvents } from "../src/lib/intents-ooda.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const T0 = Date.parse("2026-10-30T10:00:00Z");
const at = (min) => new Date(T0 + min * 60000).toISOString();
const ev = (name, min, props = {}, user_id = props.user_id ?? props.sender_id ?? "tester") => ({
  id: `e-${name}-${min}`,
  name,
  user_id,
  created_at: at(min),
  props,
});

test("isSyntheticEvent: seed interests, sample-* / demo-* actors and tagged matches; a real tester viewing a demo profile is real", () => {
  assert.equal(isSyntheticEvent({ props: { interest_id: "seed-u1" } }), true);
  assert.equal(isSyntheticEvent({ props: { original_interest_id: "seed-u1" } }), true);
  assert.equal(isSyntheticEvent({ user_id: "sample-sam", props: {} }), true);
  assert.equal(isSyntheticEvent({ user_id: "demo-3", props: {} }), true);
  // SIM-01: the AI-photo sim-* / sim-g* profiles are simulated accounts too.
  assert.equal(isSyntheticEvent({ user_id: "sim-g17", props: {} }), true);
  assert.equal(isSyntheticEvent({ props: { user_a_id: "u1", user_b_id: "sim-20261107-002" } }), true);
  assert.equal(isSyntheticEvent({ props: { user_a_id: "sample-sam", user_b_id: "u1" } }), true);
  assert.equal(isSyntheticEvent({ props: { synthetic: true } }), true);
  assert.equal(isSyntheticEvent({ user_id: "u1", props: { profile_id: "demo-3", interest_id: "int-1" } }), false);
  assert.equal(isSyntheticEvent({ user_id: "u1", props: { user_a_id: "u2", user_b_id: "u1" } }), false);
});

test("splitSynthetic keeps every event and moves messages in a test-data match across", () => {
  const events = [
    ev("match_created", 1, { match_id: "m-seed", user_a_id: "sample-sam", user_b_id: "u1", synthetic: true }, null),
    ev("message_sent", 2, { match_id: "m-seed", sender_id: "u1" }),
    ev("match_created", 3, { match_id: "m-real", user_a_id: "u2", user_b_id: "u1" }, null),
    ev("message_sent", 4, { match_id: "m-real", sender_id: "u1" }),
  ];
  const { real, synthetic } = splitSynthetic(events);
  assert.equal(real.length + synthetic.length, events.length);
  assert.deepEqual(real.map((e) => e.props.match_id), ["m-real", "m-real"]);
  assert.deepEqual(synthetic.map((e) => e.props.match_id), ["m-seed", "m-seed"]);
});

const mixed = () => [
  // Real: one standard interest, dismissed by a real recipient.
  ev("interest_sent", 1, { user_id: "u1", interest_id: "int-1", profile_id: "u2", level: "standard", cost: 1 }),
  ev("tokens_spent", 1, { user_id: "u1", interest_id: "int-1", profile_id: "u2", level: 1, cost: 1 }),
  ev("interest_dismissed", 2, { recipient_id: "u2", sender_id: "u1", interest_id: "int-1", level: "standard" }),
  // Test data: the seeded strong interest is opened, answered, matched, chatted in, and a stale one expires.
  ev("interest_opened", 3, { recipient_id: "u1", sender_id: "sample-sam", interest_id: "seed-u1", level: "strong" }),
  ev("interest_reciprocated", 4, { recipient_id: "u1", sender_id: "sample-sam", original_interest_id: "seed-u1", reciprocal_level: "high", reciprocal_cost: 3 }),
  ev("interest_sent", 4, { user_id: "u1", interest_id: "int-2", profile_id: "sample-sam", level: "high", cost: 3, reciprocal: true, original_interest_id: "seed-u1" }),
  ev("tokens_spent", 4, { user_id: "u1", interest_id: "int-2", profile_id: "sample-sam", level: 3, cost: 3, reciprocal: true, original_interest_id: "seed-u1" }),
  ev("match_created", 4, { match_id: "m-seed", user_a_id: "sample-sam", user_b_id: "u1", level_a: "strong", level_b: "high", synthetic: true }, null),
  ev("message_sent", 5, { match_id: "m-seed", sender_id: "u1" }),
  ev("interest_expired", 6, { user_id: "sample-sam", interest_id: "seed-u9", profile_id: "u9", level: "strong", synthetic: true }),
  ev("tokens_refunded", 6, { user_id: "sample-sam", interest_id: "seed-u9", profile_id: "u9", level: "strong", amount_refunded: 5, synthetic: true }),
];

test("with test data hidden, dashboard figures ignore it and say how much there was", () => {
  // Real testers only (test=0); since #78 test data is shown by default.
  const filters = { ...defaultFilters(new Date("2026-10-30T12:00:00Z")), from: "2026-10-30", to: "2026-10-30", includeTestData: false };
  const d = buildDashboard({ events: mixed(), seeds: [], testers: [], profiles: [], integrity: null, filters, now: new Date("2026-10-30T12:00:00Z") });
  const get = (section, id) => d.sections.find((x) => x.id === section).metrics.find((m) => m.id === id).value;
  assert.equal(get("0", "events"), 3, "the real send, spend and dismissal");
  assert.equal(get("0", "test_data_left_out"), 8);
  assert.equal(get("5", "interests"), 1);
  assert.equal(get("5", "tokens_spent"), 1);
  assert.equal(get("7", "t2t_sent"), 1);
  assert.equal(get("7", "t2t_dismissed"), 1);
  assert.equal(get("7", "t2t_replied"), 0, "the seeded interest's reply is not counted");
  assert.equal(get("7", "matches"), 0, "the match with sample-sam is test data");
  assert.equal(get("7", "both_wrote"), 0);
});

test("OODA rates are not moved by test data", () => {
  const report = oodaFromEvents(mixed());
  assert.deepEqual(report.observe.level_distribution, { standard: 1, high: 0, strong: 0 });
  assert.equal(report.observe.reciprocation_rate_by_level.strong, 0);
  assert.equal(report.observe.open_rate_by_level.strong, 0);
  assert.equal(report.observe.match_count, 0);
  assert.equal(report.observe.expiry_volume, 0);
  assert.equal(report.observe.refund_rate, 0);
});

test("CSV keeps every row and flags test data in a last column", () => {
  const lines = eventsCsv(mixed()).trim().split("\n");
  assert.equal(lines.length, 12);
  assert.equal(lines[0], "id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type");
  const flags = Object.fromEntries(lines.slice(1).map((line) => [line.split(",")[0], line.split(",").at(-4)]));
  assert.equal(flags["e-interest_sent-1"], "false");
  assert.equal(flags["e-interest_dismissed-2"], "false");
  assert.equal(flags["e-interest_opened-3"], "true");
  assert.equal(flags["e-match_created-4"], "true");
  assert.equal(flags["e-message_sent-5"], "true");
  assert.equal(flags["e-tokens_refunded-6"], "true");
});

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  return { db, query, sql };
}

test("expiring the seeded interest still refunds as before and tags its events; a real interest is not tagged", async () => {
  const { db, query, sql } = await freshDb();
  for (const id of ["sample-sam", "u1", "u2"]) {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating') on conflict (user_id) do nothing`, [id]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, '2026-10-18') on conflict (user_id) do update set balance = 10, daily_spend = 0, day_key = '2026-10-18'`, [id]);
  }
  // The shape saveProfile gives every new user.
  await query(
    `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
     values ('seed-u1', 'sample-sam', 'u1', 'strong', 5, 'pending', '2026-10-18T00:00:00Z')`,
  );
  const sent = await allocateInterest(sql, "u1", "u2", "standard", new Date("2026-10-18T10:00:00Z"));
  assert.equal(sent.ok, true);
  await query(`update interests set expires_at = '2026-10-18T00:00:00Z' where id = $1`, [sent.interest_id]);
  await expireDue(sql, new Date("2026-10-19T00:00:00Z"));

  const refunds = await query(`select props from events where name = 'tokens_refunded' order by created_at`);
  const bySender = Object.fromEntries(refunds.map((r) => [r.props.user_id, r.props]));
  assert.equal(bySender["sample-sam"].synthetic, true);
  assert.equal(bySender["sample-sam"].amount_refunded, 5, "refund amount unchanged");
  assert.equal(bySender.u1.synthetic, undefined);
  const expired = await query(`select props from events where name = 'interest_expired'`);
  assert.equal(expired.filter((e) => e.props.synthetic === true).length, 1);
  const sam = (await query(`select balance from token_accounts where user_id = 'sample-sam'`))[0];
  assert.equal(Number(sam.balance), 15, "token rule untouched: expiry still refunds the cost once");

  const all = await query(`select name, user_id, created_at, props from events where name = 'tokens_refunded'`);
  const { real, synthetic } = splitSynthetic(all);
  assert.equal(real.length, 1, "u1's refund is real");
  assert.equal(synthetic.length, 1, "sample-sam's refund for the seeded interest is test data");
  await db.close();
});

test("a reply is marked reciprocal on its three events; a first interest is not", async () => {
  const { db, query, sql } = await freshDb();
  for (const id of ["u1", "u2"]) {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating')`, [id]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, '2026-10-18')`, [id]);
  }
  const now = new Date("2026-10-18T10:00:00Z");
  const first = await allocateInterest(sql, "u1", "u2", "standard", now);
  const reply = await allocateInterest(sql, "u2", "u1", "high", now, { allowIncoming: true, replyTo: first.interest_id });
  const rows = await query(`select name, props from events where props->>'interest_id' = $1 order by name`, [reply.interest_id]);
  assert.deepEqual(rows.map((r) => r.name), ["interest_received", "interest_sent", "tokens_spent"]);
  for (const row of rows) {
    assert.equal(row.props.reciprocal, true);
    assert.equal(row.props.original_interest_id, first.interest_id);
  }
  const firstRows = await query(`select props from events where props->>'interest_id' = $1`, [first.interest_id]);
  assert.ok(firstRows.length >= 3 && firstRows.every((r) => r.props.reciprocal === undefined));
  await db.close();
});
