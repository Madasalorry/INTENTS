// FREE_RSVP (experimental branch): a recipient accepts an incoming interest for free.
// The sender still pays to send; accepting spends nothing and creates the match.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { acceptInterest } from "../src/lib/intents-reciprocate.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const NOW = new Date("2026-10-18T10:00:00Z");
const DAY = "2026-10-18";

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) =>
      db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  for (const id of ["alice", "bob"]) {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating')`, [id]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, $2)`, [id, DAY]);
  }
  const account = async (id) => {
    const r = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [id]))[0];
    return { balance: Number(r.balance), daily_spend: Number(r.daily_spend) };
  };
  return { query, sql, account };
}

test("sender is charged; recipient accepts free; a match exists", async () => {
  const { query, sql, account } = await freshDb();
  const sent = await allocateInterest(sql, "alice", "bob", "high", NOW);
  assert.equal(sent.ok, true);
  assert.deepEqual(await account("alice"), { balance: 7, daily_spend: 3 });

  const res = await acceptInterest(sql, "bob", sent.interest_id, NOW);
  assert.equal(res.ok, true);
  // Nothing spent by either side after the accept.
  assert.deepEqual(await account("alice"), { balance: 7, daily_spend: 3 });
  assert.deepEqual(await account("bob"), { balance: 10, daily_spend: 0 });
  const matches = await query(`select user_a_id, user_b_id, level_a, level_b, active from matches`);
  assert.equal(matches.length, 1);
  assert.deepEqual([matches[0].user_a_id, matches[0].user_b_id, matches[0].level_a, matches[0].level_b], ["alice", "bob", "high", "high"]);
  // Only the sender's interest exists, and it is closed as matched.
  const interests = await query(`select sender_id, status from interests`);
  assert.deepEqual(interests.map((r) => [r.sender_id, r.status]), [["alice", "matched"]]);
});

test("accepting twice or a missing interest changes nothing", async () => {
  const { query, sql, account } = await freshDb();
  const sent = await allocateInterest(sql, "alice", "bob", "standard", NOW);
  assert.equal((await acceptInterest(sql, "bob", sent.interest_id, NOW)).ok, true);
  const again = await acceptInterest(sql, "bob", sent.interest_id, NOW);
  assert.deepEqual([again.ok, again.code], [false, 404]);
  assert.equal((await query(`select 1 from matches`)).length, 1);
  assert.deepEqual(await account("bob"), { balance: 10, daily_spend: 0 });
});

test("only the recipient can accept; a block refuses it", async () => {
  const { query, sql } = await freshDb();
  const sent = await allocateInterest(sql, "alice", "bob", "strong", NOW);
  const wrong = await acceptInterest(sql, "alice", sent.interest_id, NOW);
  assert.deepEqual([wrong.ok, wrong.code], [false, 404]);
  await query(`insert into blocks (blocker_id, blocked_id) values ('bob', 'alice')`);
  const blocked = await acceptInterest(sql, "bob", sent.interest_id, NOW);
  assert.deepEqual([blocked.ok, blocked.code], [false, 409]);
  assert.equal((await query(`select 1 from matches`)).length, 0);
});

test("integrity checks stay clean after a free accept", async () => {
  const { query, sql } = await freshDb();
  const { integrityProblems } = await import("../src/lib/intents-integrity.ts");
  const sent = await allocateInterest(sql, "alice", "bob", "high", NOW);
  await acceptInterest(sql, "bob", sent.interest_id, NOW);
  assert.deepEqual(await integrityProblems(query), []);
});
