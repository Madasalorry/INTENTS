// Two rules of allocateInterest (docs/13), tested on in-memory PGLite with every migration applied:
//  1. A block closes the pair, and a report uses the same removal: a send either way is refused with
//     a neutral answer, spends nothing and writes no interest.
//  2. Two people sending to each other at the same moment must not both succeed: one wins, the other
//     gets 409 incoming_interest_exists, and only one token spend and one interest exist.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";
import { blockPair, fileReport } from "../src/lib/intents-safety.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = new Date().toISOString().slice(0, 10);

async function freshDb(ids = ["a", "b", "c"]) {
  const db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  const query = async (text, params) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction(async (tx) => fn({ query: async (t, p) => (await tx.query(t, p)).rows })),
  };
  for (const id of ids) {
    await query(
      `insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo, age_min, age_max, max_distance_km)
       values ($1,$1,30,'London',5,'dating','["x"]'::jsonb,'has',20,45,50)`,
      [id],
    );
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,10,0,$2)`, [id, TODAY]);
  }
  return { db, query, sql };
}
const account = async (query, id) => {
  const r = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [id]))[0];
  return { balance: Number(r.balance), daily_spend: Number(r.daily_spend) };
};
const count = async (query, table) => Number((await query(`select count(*)::int as n from ${table}`))[0].n);

test("a block closes the pair for sends, in both directions, with a neutral answer and no spend", async () => {
  const { db, query, sql } = await freshDb();
  await blockPair(query, "a", "b"); // a blocks b
  for (const [from, to] of [["b", "a"], ["a", "b"]]) {
    const refused = await allocateInterest(sql, from, to, "high");
    assert.deepEqual(refused, { ok: false, code: 409, error: "pair_unavailable" });
    assert.ok(!/block/i.test(JSON.stringify(refused)), "the caller is not told about the block");
    assert.deepEqual(await account(query, from), { balance: 10, daily_spend: 0 }, `${from} spent nothing`);
  }
  assert.equal(await count(query, "interests"), 0, "no interest was written");
  const events = await query(`select props from events where name = 'interest_rejected' order by seq`);
  assert.deepEqual(events.map((e) => e.props.reason), ["pair_blocked", "pair_blocked"], "the owner's record has the real reason");
  assert.equal((await query(`select 1 from events where name in ('tokens_spent','interest_sent','interest_received')`)).length, 0);
  // an unrelated pair is untouched
  assert.equal((await allocateInterest(sql, "a", "c", "standard")).ok, true);
  await db.close();
});

test("a report closes the pair for sends the same way, in both directions", async () => {
  const { db, query, sql } = await freshDb();
  await fileReport(query, "a", "b", "Spam");
  for (const [from, to] of [["b", "a"], ["a", "b"]]) {
    assert.deepEqual(await allocateInterest(sql, from, to, "standard"), { ok: false, code: 409, error: "pair_unavailable" });
  }
  assert.equal(await count(query, "interests"), 0);
  assert.deepEqual(await account(query, "b"), { balance: 10, daily_spend: 0 });
  await db.close();
});

test("a block after a pending interest: the pending one is closed and nothing can be sent or answered", async () => {
  const { db, query, sql } = await freshDb();
  const first = await allocateInterest(sql, "a", "b", "high");
  assert.equal(first.ok, true);
  await blockPair(query, "b", "a");
  assert.equal((await query(`select status from interests where id = $1`, [first.interest_id]))[0].status, "blocked_closed");
  assert.deepEqual(await reciprocateInterest(sql, "b", first.interest_id, "standard"), { ok: false, code: 404, error: "interest_not_found" });
  assert.equal((await allocateInterest(sql, "a", "b", "standard")).error, "pair_unavailable");
  assert.deepEqual(await account(query, "a"), { balance: 7, daily_spend: 3 }, "no refund, nothing more spent");
  await db.close();
});

test("two people sending to each other at the same moment: one succeeds, the other is refused, one spend", async () => {
  for (let round = 0; round < 25; round += 1) {
    const { db, query, sql } = await freshDb(["a", "b"]);
    const [x, y] = await Promise.all([allocateInterest(sql, "a", "b", "strong"), allocateInterest(sql, "b", "a", "high")]);
    const results = [x, y];
    assert.equal(results.filter((r) => r.ok).length, 1, `round ${round}: exactly one send succeeds`);
    const loser = results.find((r) => !r.ok);
    assert.deepEqual(loser, { ok: false, code: 409, error: "incoming_interest_exists" });
    assert.equal(await count(query, "interests"), 1, "one interest");
    assert.equal((await query(`select count(*)::int as n from events where name = 'tokens_spent'`))[0].n, 1, "one spend event");
    const rejected = await query(`select props from events where name = 'interest_rejected'`);
    assert.equal(rejected.length, 1);
    assert.equal(rejected[0].props.reason, "incoming_interest_exists");
    // the loser spent nothing and can answer with interest back
    const winner = x.ok ? "a" : "b";
    const other = winner === "a" ? "b" : "a";
    assert.deepEqual(await account(query, other), { balance: 10, daily_spend: 0 });
    const pending = (await query(`select id from interests`))[0].id;
    const answer = await reciprocateInterest(sql, other, pending, "standard");
    assert.equal(answer.ok, true, "the refused person can express interest back and match");
    assert.equal(await count(query, "matches"), 1);
    await db.close();
  }
});

test("a reply to an incoming interest is still allowed (the lock does not block reciprocate)", async () => {
  const { db, query, sql } = await freshDb(["a", "b"]);
  const first = await allocateInterest(sql, "a", "b", "standard");
  assert.equal((await reciprocateInterest(sql, "b", first.interest_id, "high")).ok, true);
  assert.equal(await count(query, "matches"), 1);
  assert.deepEqual(await account(query, "b"), { balance: 7, daily_spend: 3 });
  await db.close();
});
