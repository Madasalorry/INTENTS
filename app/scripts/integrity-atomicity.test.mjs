// Backend integrity (Prompt 4): expiry and reciprocate are all-or-nothing, repeated and simultaneous
// requests cannot double-spend or double-match, and the records agree with each other afterwards.
// PGLite for the failure-injection cases (a database trigger raises part-way through); real
// Postgres (TEST_DATABASE_URL) for the races. Rules, costs, caps and expiry timing are unchanged.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { INTEGRITY_CHECKS, integrityProblems } from "../src/lib/intents-integrity.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const DAY = "2026-10-18";
const SENT = new Date("2026-10-18T10:00:00Z");
const LATER = new Date("2026-10-26T10:00:00Z"); // 8 days on: everything sent at SENT has expired

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  let transactions = 0;
  const sql = {
    query,
    transaction: (fn) => {
      transactions += 1;
      return db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows }));
    },
  };
  const user = async (id, balance = 10, spend = 0) => {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating') on conflict (user_id) do nothing`, [id]);
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,$2,$3,$4)
       on conflict (user_id) do update set balance = $2, daily_spend = $3, day_key = $4`,
      [id, balance, spend, DAY],
    );
  };
  const account = async (id) => {
    const row = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [id]))[0];
    return { balance: Number(row.balance), daily_spend: Number(row.daily_spend) };
  };
  const count = async (text, params = []) => Number((await query(text, params))[0].n);
  const names = async () => (await query(`select name from events order by seq`)).map((r) => r.name);
  const failOn = async (table, when, label) => {
    await db.exec(`
      create or replace function inject_failure() returns trigger language plpgsql as $$
      begin raise exception 'injected failure'; end $$;
      create trigger ${label} before ${when.event} on ${table} for each row when (${when.cond}) execute function inject_failure();`);
    return () => db.exec(`drop trigger ${label} on ${table}`);
  };
  return { db, query, sql, user, account, count, names, failOn, transactions: () => transactions };
}

const clean = async (query) => assert.deepEqual(await integrityProblems(query), []);

// ---------------------------------------------------------------- expiry

test("expiry: a failure while refunding undoes the whole batch, and the retry refunds once", async () => {
  const { db, query, sql, user, account, count, failOn } = await freshDb();
  await user("u1");
  await user("u2");
  assert.equal((await allocateInterest(sql, "u1", "u2", "strong", SENT)).ok, true);
  assert.deepEqual(await account("u1"), { balance: 5, daily_spend: 5 });

  const heal = await failOn("token_accounts", { event: "update", cond: "new.balance > old.balance" }, "fail_refund");
  await assert.rejects(() => expireDue(sql, LATER), /injected failure/);
  // Nothing was half-done: still pending, no refund, no expiry events, spend untouched.
  assert.equal(await count(`select count(*)::int as n from interests where status = 'pending'`), 1);
  assert.deepEqual(await account("u1"), { balance: 5, daily_spend: 5 });
  assert.equal(await count(`select count(*)::int as n from events where name in ('interest_expired','tokens_refunded')`), 0);

  await heal();
  const done = await expireDue(sql, LATER);
  assert.deepEqual(done.map((d) => [d.senderId, d.refunded]), [["u1", 5]]);
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 5 }, "refunded once; daily spend unchanged");
  assert.deepEqual(await expireDue(sql, LATER), [], "and not again");
  assert.equal(await count(`select count(*)::int as n from events where name = 'tokens_refunded'`), 1);
  await clean(query);
  await db.close();
});

test("expiry: a failure while writing the refund event undoes the refund and the status change", async () => {
  const { db, query, sql, user, account, count, failOn } = await freshDb();
  await user("u1");
  await user("u2");
  await allocateInterest(sql, "u1", "u2", "high", SENT);

  const heal = await failOn("events", { event: "insert", cond: "new.name = 'tokens_refunded'" }, "fail_event");
  await assert.rejects(() => expireDue(sql, LATER), /injected failure/);
  assert.equal(await count(`select count(*)::int as n from interests where status = 'expired'`), 0, "not left expired without its refund");
  assert.deepEqual(await account("u1"), { balance: 7, daily_spend: 3 });
  assert.equal(await count(`select count(*)::int as n from events where name = 'interest_expired'`), 0, "the earlier event was rolled back too");

  await heal();
  await expireDue(sql, LATER);
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 3 });
  await clean(query);
  await db.close();
});

test("expiry: several interests from one sender refund once each, with an unbroken before/after chain", async () => {
  const { db, query, sql, user, account } = await freshDb();
  for (const id of ["u1", "u2", "u3", "u4"]) await user(id);
  for (const [to, level] of [["u2", "standard"], ["u3", "high"], ["u4", "strong"]]) {
    assert.equal((await allocateInterest(sql, "u1", to, level, SENT)).ok, true);
  }
  assert.deepEqual(await account("u1"), { balance: 1, daily_spend: 9 });
  assert.equal((await expireDue(sql, LATER)).length, 3);
  const refunds = (await query(`select props from events where name = 'tokens_refunded' order by seq`)).map((r) => r.props);
  assert.equal(refunds.length, 3);
  let expectedBefore = 1;
  for (const refund of refunds) {
    assert.equal(refund.balance_before, expectedBefore, "each starts where the last one ended");
    assert.equal(refund.balance_after, refund.balance_before + refund.amount_refunded);
    expectedBefore = refund.balance_after;
  }
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 9 });
  await clean(query);
  await db.close();
});

test("expiry: nothing due costs no transaction, and a sender with no account is left pending, not half-refunded", async () => {
  const { db, query, sql, user, count, transactions } = await freshDb();
  await user("u1");
  await user("u2");
  await allocateInterest(sql, "u1", "u2", "standard", SENT);
  const before = transactions();
  assert.deepEqual(await expireDue(sql, new Date("2026-10-19T10:00:00Z")), []);
  assert.equal(transactions(), before, "the check for due interests is a plain read");

  await query(`delete from token_accounts where user_id = 'u1'`);
  assert.deepEqual(await expireDue(sql, LATER), []);
  assert.equal(await count(`select count(*)::int as n from interests where status = 'pending'`), 1);
  assert.equal(await count(`select count(*)::int as n from events where name = 'tokens_refunded'`), 0);
  await db.close();
});

// ------------------------------------------------------------ reciprocate

async function incomingSetup() {
  const t = await freshDb();
  await t.user("u1");
  await t.user("u2");
  const first = await allocateInterest(t.sql, "u1", "u2", "strong", SENT);
  assert.equal(first.ok, true);
  return { ...t, first };
}

test("reciprocate: spend, both interests, the match and every event commit together", async () => {
  const { db, query, sql, account, first } = await incomingSetup();
  const result = await reciprocateInterest(sql, "u2", first.interest_id, "high", SENT, { sessionId: "sess-9", position: 1 });
  assert.equal(result.ok, true);
  assert.deepEqual(await account("u2"), { balance: 7, daily_spend: 3 });
  assert.deepEqual((await query(`select status from interests order by created_at, id`)).map((r) => r.status), ["matched", "matched"]);
  const match = (await query(`select id, user_a_id, user_b_id, level_a, level_b, active from matches`))[0];
  assert.deepEqual([match.id, match.user_a_id, match.user_b_id, match.level_a, match.level_b, match.active], [result.match_id, "u1", "u2", "strong", "high", true]);
  const reply = (await query(`select id from interests where sender_id = 'u2'`))[0].id;
  for (const name of ["tokens_spent", "interest_sent", "interest_received"]) {
    const rows = await query(`select session_id, props from events where name = $1 and props->>'interest_id' = $2`, [name, reply]);
    assert.equal(rows.length, 1, `${name}: exactly one record for the reply`);
    assert.equal(rows[0].props.reciprocal, true, `${name} is marked as a reply`);
    assert.equal(rows[0].session_id, "sess-9", `${name} carries the session`);
  }
  for (const name of ["interest_reciprocated", "match_created"]) {
    const rows = await query(`select session_id from events where name = $1`, [name]);
    assert.equal(rows.length, 1, `${name}: exactly one`);
    assert.equal(rows[0].session_id, "sess-9");
  }
  const spent = (await query(`select props from events where name = 'tokens_spent' and props->>'interest_id' = $1`, [reply]))[0].props;
  assert.deepEqual([spent.balance_before, spent.balance_after, spent.cost], [10, 7, 3]);
  await clean(query);
  await db.close();
});

test("reciprocate: a failure creating the match leaves nothing behind, and the retry works once", async () => {
  const { db, query, sql, account, count, first, failOn } = await incomingSetup();
  const eventsBefore = await count(`select count(*)::int as n from events`);
  const heal = await failOn("matches", { event: "insert", cond: "true" }, "fail_match");
  await assert.rejects(() => reciprocateInterest(sql, "u2", first.interest_id, "high", SENT), /injected failure/);

  assert.deepEqual(await account("u2"), { balance: 10, daily_spend: 0 }, "no tokens spent");
  assert.deepEqual((await query(`select id, status from interests`)).map((r) => [r.id, r.status]), [[first.interest_id, "pending"]], "no reply interest, the original still pending");
  assert.equal(await count(`select count(*)::int as n from matches`), 0);
  assert.equal(await count(`select count(*)::int as n from events`), eventsBefore, "no spend, send, received or reciprocated events");
  await clean(query);

  await heal();
  const retry = await reciprocateInterest(sql, "u2", first.interest_id, "high", SENT);
  assert.equal(retry.ok, true);
  assert.deepEqual(await account("u2"), { balance: 7, daily_spend: 3 });
  assert.equal(await count(`select count(*)::int as n from matches`), 1);
  await clean(query);
  await db.close();
});

test("reciprocate: a failure writing the match event undoes the match and the spend", async () => {
  const { db, query, sql, account, count, first, failOn } = await incomingSetup();
  const heal = await failOn("events", { event: "insert", cond: "new.name = 'match_created'" }, "fail_event");
  await assert.rejects(() => reciprocateInterest(sql, "u2", first.interest_id, "standard", SENT), /injected failure/);
  assert.deepEqual(await account("u2"), { balance: 10, daily_spend: 0 });
  assert.equal(await count(`select count(*)::int as n from matches`), 0);
  assert.equal(await count(`select count(*)::int as n from interests where status = 'matched'`), 0);
  await clean(query);
  await heal();
  await db.close();
});

test("reciprocate: if the incoming interest is dismissed in between, nothing is spent", async () => {
  const { db, query, sql, account, count, first } = await incomingSetup();
  // The other side changes the interest after reciprocate has read it, just before the spend.
  const racing = {
    query: sql.query,
    transaction: async (fn) => {
      await query(`update interests set status = 'dismissed' where id = $1`, [first.interest_id]);
      return sql.transaction(fn);
    },
  };
  const result = await reciprocateInterest(racing, "u2", first.interest_id, "high", SENT);
  assert.deepEqual([result.ok, result.code, result.error], [false, 409, "interest_not_pending"]);
  assert.deepEqual(await account("u2"), { balance: 10, daily_spend: 0 });
  assert.deepEqual((await query(`select id, status from interests`)).map((r) => [r.id, r.status]), [[first.interest_id, "dismissed"]]);
  assert.equal(await count(`select count(*)::int as n from matches`), 0);
  assert.equal(await count(`select count(*)::int as n from events where name = 'interest_rejected' and props->>'reason' = 'interest_not_pending'`), 1);
  await db.close();
});

test("reciprocate: a match that appears in between refuses the second one and the spend with it", async () => {
  const { db, query, sql, account, count, first } = await incomingSetup();
  const racing = {
    query: sql.query,
    transaction: async (fn) => {
      await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m-existing', 'u1', 'u2', 'strong', 'standard')`);
      return sql.transaction(fn);
    },
  };
  const result = await reciprocateInterest(racing, "u2", first.interest_id, "high", SENT);
  assert.deepEqual([result.ok, result.code, result.error], [false, 409, "already_matched"]);
  assert.deepEqual(await account("u2"), { balance: 10, daily_spend: 0 });
  assert.equal(await count(`select count(*)::int as n from matches`), 1);
  assert.equal(await count(`select count(*)::int as n from interests where sender_id = 'u2'`), 0);
  await db.close();
});

test("reciprocate: the ordinary refusals spend nothing and leave the interest as it was", async () => {
  const { db, query, sql, user, account, count, first } = await incomingSetup();
  assert.deepEqual(await reciprocateInterest(sql, "u2", first.interest_id, "huge", SENT), { ok: false, code: 400, error: "unknown_level" });
  assert.deepEqual(await reciprocateInterest(sql, "u2", "int-nope", "high", SENT), { ok: false, code: 404, error: "interest_not_found" });
  assert.deepEqual(await reciprocateInterest(sql, "u1", first.interest_id, "high", SENT), { ok: false, code: 404, error: "interest_not_found" }, "only the recipient can answer");
  await user("u2", 0, 0);
  const poor = await reciprocateInterest(sql, "u2", first.interest_id, "standard", SENT);
  assert.deepEqual([poor.ok, poor.code, poor.error], [false, 402, "insufficient_balance"]);
  await user("u2", 10, 9);
  const capped = await reciprocateInterest(sql, "u2", first.interest_id, "high", SENT);
  assert.deepEqual([capped.ok, capped.code, capped.error], [false, 429, "daily_spend_cap"]);
  assert.deepEqual(await account("u2"), { balance: 10, daily_spend: 9 });
  assert.equal(await count(`select count(*)::int as n from matches`), 0);
  assert.deepEqual((await query(`select status from interests`)).map((r) => r.status), ["pending"]);
  await clean(query);
  await db.close();
});

// ------------------------------------------------------------- the oracle

test("the integrity checks stay quiet on a clean history and name each kind of broken record", async () => {
  const { db, query, sql, user } = await freshDb();
  for (const id of ["a", "b", "c", "d"]) await user(id);
  const first = await allocateInterest(sql, "a", "b", "high", SENT);
  await reciprocateInterest(sql, "b", first.interest_id, "standard", SENT);
  await allocateInterest(sql, "c", "d", "standard", SENT);
  await expireDue(sql, LATER);
  await clean(query);

  // Plant one of each problem.
  await query(`update token_accounts set balance = -1 where user_id = 'a'`);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('x-nospend', 'c', 'b', 'standard', 1, 'pending', now() + interval '7 days')`);
  await query(`update interests set status = 'expired' where id = 'x-nospend'`);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('x-1', 'd', 'c', 'standard', 1, 'pending', now()), ('x-2', 'c', 'd', 'standard', 1, 'pending', now())`);
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m-orphan', 'c', 'a', 'standard', 'standard')`);
  // A refund for an interest that still exists but is not expired is wrong. A refund whose interest row
  // is gone (a demo reset or an erased account removes rows, never events) is not.
  await query(`insert into events (id, name, props) values ('ev-refund', 'tokens_refunded', '{"interest_id":"x-1"}'), ('ev-refund-gone', 'tokens_refunded', '{"interest_id":"deleted-long-ago"}')`);
  const found = Object.fromEntries((await integrityProblems(query)).map((p) => [p.check, p.ids]));
  assert.deepEqual(Object.keys(found).sort(), [
    "expired_without_exactly_one_refund",
    "interest_without_exactly_one_sent_event",
    "interest_without_exactly_one_spend_record",
    "match_without_exactly_one_created_event",
    "match_without_interest_each_way",
    "pending_in_both_directions",
    "refund_for_interest_that_is_not_expired",
    "token_account_out_of_range",
  ].sort());
  assert.ok(INTEGRITY_CHECKS.includes("matched_interest_without_match"));
  await db.close();
});

// ------------------------------------------------- races on real Postgres

const url = process.env.TEST_DATABASE_URL;
const hasTestDb = Boolean(url && url.toLowerCase().includes("test"));
const skip = !hasTestDb && "TEST_DATABASE_URL (a database with 'test' in its name) is not set";

function pgSql(pool) {
  return {
    query: async (text, params = []) => (await pool.query(text, params)).rows,
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({ query: async (text, params = []) => (await client.query(text, params)).rows });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

async function pgScenario(count, balance = 10) {
  const pool = new pg.Pool({ connectionString: url, max: 12 });
  const sql = pgSql(pool);
  const today = new Date().toISOString().slice(0, 10);
  const ids = Array.from({ length: count }, () => `it-${crypto.randomUUID()}`);
  for (const id of ids) {
    await sql.query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, 'x', 30, 'London', 'dating')`, [id]);
    await sql.query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, $2, 0, $3)`, [id, balance, today]);
  }
  const cleanup = async () => {
    await sql.query(`delete from matches where user_a_id = any($1) or user_b_id = any($1)`, [ids]);
    await sql.query(`delete from interests where sender_id = any($1) or recipient_id = any($1)`, [ids]);
    await sql.query(`delete from events where user_id = any($1) or subject_id = any($1) or props->>'user_a_id' = any($1)`, [ids]);
    await sql.query(`delete from token_accounts where user_id = any($1)`, [ids]);
    await sql.query(`delete from profiles where user_id = any($1)`, [ids]);
    await pool.end();
  };
  const balanceOf = async (id) => Number((await sql.query(`select balance from token_accounts where user_id = $1`, [id]))[0].balance);
  return { sql, ids, cleanup, balanceOf };
}

test("simultaneous reciprocate: one match, one spend, the rest refused with nothing spent", { skip }, async () => {
  const { sql, ids, cleanup, balanceOf } = await pgScenario(2);
  const [a, b] = ids;
  try {
    const first = await allocateInterest(sql, a, b, "strong", new Date());
    assert.equal(first.ok, true);
    const results = await Promise.all(Array.from({ length: 5 }, () => reciprocateInterest(sql, b, first.interest_id, "high", new Date())));
    const ok = results.filter((r) => r.ok);
    assert.equal(ok.length, 1, JSON.stringify(results));
    for (const refused of results.filter((r) => !r.ok)) assert.ok([404, 409].includes(refused.code), JSON.stringify(refused));
    assert.equal(await balanceOf(b), 7, "charged for one reply only");
    assert.equal(Number((await sql.query(`select count(*)::int as n from matches where user_a_id = any($1)`, [ids]))[0].n), 1);
    assert.deepEqual((await sql.query(`select status from interests where sender_id = any($1) order by created_at`, [ids])).map((r) => r.status), ["matched", "matched"]);
    assert.equal(Number((await sql.query(`select count(*)::int as n from events where name = 'match_created' and props->>'user_b_id' = $1`, [b]))[0].n), 1);
  } finally {
    await cleanup();
  }
});

test("simultaneous identical sends: one interest, charged once, the rest refused", { skip }, async () => {
  const { sql, ids, cleanup, balanceOf } = await pgScenario(2);
  const [a, b] = ids;
  try {
    const results = await Promise.all(Array.from({ length: 8 }, () => allocateInterest(sql, a, b, "high", new Date())));
    assert.equal(results.filter((r) => r.ok).length, 1);
    for (const refused of results.filter((r) => !r.ok)) assert.deepEqual([refused.code, refused.error], [409, "active_interest_exists"]);
    assert.equal(await balanceOf(a), 7);
    assert.equal(Number((await sql.query(`select count(*)::int as n from interests where sender_id = $1`, [a]))[0].n), 1);
    assert.equal(Number((await sql.query(`select count(*)::int as n from events where name = 'tokens_spent' and user_id = $1`, [a]))[0].n), 1);
  } finally {
    await cleanup();
  }
});

test("simultaneous expiry: each interest is refunded once however many run at the same time", { skip }, async () => {
  const { sql, ids, cleanup, balanceOf } = await pgScenario(4);
  const [a, b, c, d] = ids;
  try {
    const sent = new Date();
    for (const [to, level] of [[b, "standard"], [c, "high"], [d, "strong"]]) assert.equal((await allocateInterest(sql, a, to, level, sent)).ok, true);
    assert.equal(await balanceOf(a), 1);
    const later = new Date(sent.getTime() + 8 * 86_400_000);
    const runs = await Promise.all(Array.from({ length: 8 }, () => expireDue(sql, later)));
    // Other tests' leftovers are not ours: count only these interests.
    const mine = runs.flat().filter((r) => r.senderId === a);
    assert.equal(mine.length, 3, "claimed once in total");
    assert.equal(await balanceOf(a), 10, "refunded once in total");
    assert.equal(Number((await sql.query(`select count(*)::int as n from events where name = 'tokens_refunded' and user_id = $1`, [a]))[0].n), 3);
  } finally {
    await cleanup();
  }
});

test("repeated and concurrent spending never takes a balance below zero or past the daily limit", { skip }, async () => {
  const { sql, ids, cleanup } = await pgScenario(7, 10);
  const [a, ...others] = ids;
  try {
    // Six different people, six strong interests (5 each): only two fit in a day.
    const results = await Promise.all(others.map((to) => allocateInterest(sql, a, to, "strong", new Date())));
    assert.equal(results.filter((r) => r.ok).length, 2);
    assert.deepEqual([...new Set(results.filter((r) => !r.ok).map((r) => r.error))], ["daily_spend_cap"]);
    const row = (await sql.query(`select balance, daily_spend from token_accounts where user_id = $1`, [a]))[0];
    assert.deepEqual([Number(row.balance), Number(row.daily_spend)], [0, 10]);
  } finally {
    await cleanup();
  }
});
