// Repair of pairs stuck by the old simultaneous-send race (docs/13: treat as mutual, one match, both
// spends stand). The stuck state is built directly, because the race itself is now prevented.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { findStuckPairs, repairStuckPairs } from "../src/lib/intents-repair.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = new Date().toISOString().slice(0, 10);
const COST = { standard: 1, high: 3, strong: 5 };

async function freshDb(ids) {
  const db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  const query = async (text, params) => (await db.query(text, params)).rows;
  const sql = { query, transaction: (fn) => db.transaction(async (tx) => fn({ query: async (t, p) => (await tx.query(t, p)).rows })) };
  for (const id of ids) {
    await query(`insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo) values ($1,$1,30,'London',5,'dating','["x"]'::jsonb,'has')`, [id]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,10,0,$2)`, [id, TODAY]);
  }
  return { db, query, sql };
}
let n = 0;
const pend = (query, from, to, level, at) =>
  query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at, created_at) values ($1,$2,$3,$4,$5,'pending', now() + interval '7 days', $6)`, [`int-${++n}`, from, to, level, COST[level], at]);
const T = (s) => new Date(Date.parse("2026-11-01T10:00:00Z") + s * 1000).toISOString();
const matchesOf = (query) => query(`select * from matches order by created_at`);

test("a stuck pair becomes one match: earlier sender first, both interests matched, nothing spent or refunded", async () => {
  const { db, query, sql } = await freshDb(["a", "b"]);
  await pend(query, "a", "b", "strong", T(0));
  await pend(query, "b", "a", "high", T(1));
  await query(`update token_accounts set balance = 5, daily_spend = 5 where user_id = 'a'`);
  await query(`update token_accounts set balance = 7, daily_spend = 3 where user_id = 'b'`);
  assert.equal((await findStuckPairs(query)).length, 1);
  const done = await repairStuckPairs(sql);
  assert.equal(done.length, 1);
  const m = await matchesOf(query);
  assert.equal(m.length, 1);
  assert.deepEqual([m[0].user_a_id, m[0].user_b_id, m[0].level_a, m[0].level_b, m[0].active], ["a", "b", "strong", "high", true]);
  assert.deepEqual((await query(`select status from interests order by id`)).map((r) => r.status), ["matched", "matched"]);
  assert.deepEqual((await query(`select user_id, balance, daily_spend from token_accounts where user_id in ('a','b') order by user_id`)).map((r) => [r.user_id, Number(r.balance), Number(r.daily_spend)]), [["a", 5, 5], ["b", 7, 3]], "both spends stand");
  const created = await query(`select props from events where name = 'match_created'`);
  assert.equal(created.length, 1);
  assert.deepEqual([created[0].props.match_id, created[0].props.repaired, created[0].props.user_a_id], [m[0].id, true, "a"]);
  assert.equal((await query(`select props from events where name = 'stuck_pairs_repaired'`))[0].props.pairs, 1);
  assert.equal((await query(`select 1 from events where name in ('tokens_spent','tokens_refunded')`)).length, 0, "no money event");
  await db.close();
});

test("running it again changes nothing", async () => {
  const { db, query, sql } = await freshDb(["a", "b"]);
  await pend(query, "a", "b", "standard", T(0));
  await pend(query, "b", "a", "standard", T(1));
  assert.equal((await repairStuckPairs(sql)).length, 1);
  assert.equal((await repairStuckPairs(sql)).length, 0);
  assert.equal((await matchesOf(query)).length, 1);
  assert.equal((await query(`select 1 from events where name = 'match_created'`)).length, 1);
  await db.close();
});

test("pairs that must be left alone: existing match, block, report, answered, one-directional", async () => {
  const { db, query, sql } = await freshDb(["a", "b", "c", "d", "e", "f", "g", "h"]);
  // a-b already has a match
  await pend(query, "a", "b", "standard", T(0)); await pend(query, "b", "a", "standard", T(1));
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m1','a','b','standard','standard')`);
  // c-d blocked
  await pend(query, "c", "d", "standard", T(0)); await pend(query, "d", "c", "standard", T(1));
  await query(`insert into blocks (blocker_id, blocked_id) values ('c','d')`);
  // e-f reported
  await pend(query, "e", "f", "standard", T(0)); await pend(query, "f", "e", "standard", T(1));
  await query(`insert into reports (id, reporter_id, reported_id, reason) values ('r1','f','e','Spam')`);
  // g-h: only one direction pending
  await pend(query, "g", "h", "standard", T(0));
  assert.deepEqual(await findStuckPairs(query), []);
  assert.deepEqual(await repairStuckPairs(sql), []);
  assert.equal((await matchesOf(query)).length, 1, "only the match that already existed");
  assert.equal((await query(`select 1 from events where name = 'stuck_pairs_repaired'`)).length, 0);
  await db.close();
});

test("several stuck pairs at once are each matched once; unrelated pending interests are untouched", async () => {
  const { db, query, sql } = await freshDb(["a", "b", "c", "d", "e"]);
  await pend(query, "a", "b", "standard", T(0)); await pend(query, "b", "a", "high", T(2));
  await pend(query, "c", "d", "high", T(1)); await pend(query, "d", "c", "strong", T(1)); // same time: the lower id is "first"
  await pend(query, "e", "a", "standard", T(3)); // unrelated
  const done = await repairStuckPairs(sql);
  assert.equal(done.length, 2);
  assert.equal((await matchesOf(query)).length, 2);
  assert.equal((await query(`select status from interests where sender_id = 'e'`))[0].status, "pending");
  assert.equal((await query(`select props from events where name = 'stuck_pairs_repaired'`))[0].props.pairs, 2);
  await db.close();
});
