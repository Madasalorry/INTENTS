// A dismissal closes the pair for good (owner decision 2026-11-01, docs/13). Discover hides the
// pair both ways; this is the server side: a direct send is refused, spends nothing, and does not
// tell the caller a dismissal happened. In-memory PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest } from "../src/lib/intents-allocate.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = new Date().toISOString().slice(0, 10);

async function freshDb() {
  const db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  const query = async (text, params) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction(async (tx) => fn({ query: async (t, p) => (await tx.query(t, p)).rows })),
  };
  for (const id of ["a", "b", "c"]) {
    await query(
      `insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo, age_min, age_max, max_distance_km)
       values ($1,$1,30,'London',5,'dating','["x"]'::jsonb,'has',20,45,50)`,
      [id],
    );
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,10,0,$2)`, [id, TODAY]);
  }
  return { db, query, sql };
}

const balance = async (query, id) => Number((await query(`select balance from token_accounts where user_id = $1`, [id]))[0].balance);
const interests = async (query) => Number((await query(`select count(*)::int as n from interests`))[0].n);

test("after B dismisses A's interest, A cannot send again; nothing is spent and the answer is neutral", async () => {
  const { db, query, sql } = await freshDb();
  assert.equal((await allocateInterest(sql, "a", "b", "standard")).ok, true);
  await query(`update interests set status = 'dismissed' where sender_id = 'a' and recipient_id = 'b'`);
  const spentBefore = await balance(query, "a");
  const refused = await allocateInterest(sql, "a", "b", "strong");
  assert.equal(refused.ok, false);
  assert.equal(refused.code, 409);
  assert.equal(refused.error, "pair_unavailable");
  assert.ok(!/dismiss/i.test(JSON.stringify(refused)), "the caller is not told about the dismissal");
  assert.equal(await balance(query, "a"), spentBefore, "nothing spent");
  assert.equal(await interests(query), 1, "no new interest");
  // The owner's record has the real reason.
  const events = await query(`select props from events where name = 'interest_rejected'`);
  assert.equal(events.length, 1);
  assert.equal(events[0].props.reason, "pair_dismissed");
  await db.close();
});

test("it works both ways: the person who dismissed cannot send to the sender either", async () => {
  const { db, query, sql } = await freshDb();
  assert.equal((await allocateInterest(sql, "a", "b", "standard")).ok, true);
  await query(`update interests set status = 'dismissed'`);
  const refused = await allocateInterest(sql, "b", "a", "standard");
  assert.deepEqual([refused.ok, refused.code, refused.error], [false, 409, "pair_unavailable"]);
  assert.equal(await balance(query, "b"), 10);
  await db.close();
});

test("other pairs and other closed states are unaffected: an expired interest can still be re-sent", async () => {
  const { db, query, sql } = await freshDb();
  assert.equal((await allocateInterest(sql, "a", "b", "standard")).ok, true);
  await query(`update interests set status = 'dismissed' where sender_id = 'a'`);
  assert.equal((await allocateInterest(sql, "a", "c", "standard")).ok, true, "a different pair");
  assert.equal((await allocateInterest(sql, "c", "b", "standard")).ok, true, "B is not closed to others");
  assert.equal((await allocateInterest(sql, "b", "c", "standard")).error, "incoming_interest_exists", "other guards unchanged");
  await query(`update interests set status = 'expired' where sender_id = 'a' and recipient_id = 'c'`);
  assert.equal((await allocateInterest(sql, "a", "c", "standard")).ok, true, "after expiry the sender may send again (docs/13)");
  await db.close();
});

test("answering an interest they sent (reciprocate, allowIncoming) is still allowed", async () => {
  const { db, query, sql } = await freshDb();
  // An old dismissal exists, then a new pending interest from the same person (made before this rule).
  await query(
    `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
     values ('old','a','b','standard',1,'dismissed', now() + interval '7 days'),
            ('new','a','b','standard',1,'pending', now() + interval '7 days')`,
  );
  const back = await allocateInterest(sql, "b", "a", "standard", new Date(), { allowIncoming: true });
  assert.equal(back.ok, true);
  await db.close();
});
