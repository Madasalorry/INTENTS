// The hard UTC daily reset (rollDay) is applied when the balance is read as well as when it is spent,
// so the balance shown is the balance that can be spent. The rule itself is unchanged: new UTC day,
// balance exactly 10 (no rollover, even of a refund surplus; owner decision 2026-11-20), daily_spend 0.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { allocateInterest, rollDay } from "../src/lib/intents-allocate.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const YESTERDAY = "2026-10-18";
const MORNING = new Date("2026-10-19T08:00:00Z");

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
  const user = async (id, balance, dailySpend, dayKey) => {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating') on conflict (user_id) do nothing`, [id]);
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, $2, $3, $4)
       on conflict (user_id) do update set balance = $2, daily_spend = $3, day_key = $4`,
      [id, balance, dailySpend, dayKey],
    );
  };
  const account = async (id) => {
    const row = (await query(`select balance, daily_spend, day_key from token_accounts where user_id = $1`, [id]))[0];
    return { balance: Number(row.balance), daily_spend: Number(row.daily_spend), day_key: row.day_key };
  };
  const grants = (id) => query(`select props from events where name = 'tokens_granted' and user_id = $1`, [id]);
  return { db, query, sql, user, account, grants };
}

test("a new UTC day gives 10 and clears daily spend when the balance is read, with one tokens_granted", async () => {
  const { db, query, user, account, grants } = await freshDb();
  await user("u1", 2, 8, YESTERDAY);
  assert.equal(await rollDay(query, "u1", MORNING), true);
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 0, day_key: "2026-10-19" });
  const events = await grants("u1");
  assert.equal(events.length, 1);
  assert.equal(events[0].props.amount, 10);
  assert.equal(events[0].props.balance_after, 10);
  // Reading again the same day changes nothing and records nothing.
  assert.equal(await rollDay(query, "u1", new Date("2026-10-19T23:59:59Z")), false);
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 0, day_key: "2026-10-19" });
  assert.equal((await grants("u1")).length, 1);
  await db.close();
});

test("the reset falls exactly on midnight UTC", async () => {
  const { db, query, user, account } = await freshDb();
  await user("u1", 3, 7, YESTERDAY);
  assert.equal(await rollDay(query, "u1", new Date("2026-10-18T23:59:59Z")), false);
  assert.deepEqual(await account("u1"), { balance: 3, daily_spend: 7, day_key: YESTERDAY });
  assert.equal(await rollDay(query, "u1", new Date("2026-10-19T00:00:00Z")), true);
  assert.deepEqual(await account("u1"), { balance: 10, daily_spend: 0, day_key: "2026-10-19" });
  await db.close();
});

test("a refund surplus above 10 does not roll over: the new day starts at exactly 10", async () => {
  const { db, query, user, account, grants } = await freshDb();
  await user("u1", 14, 10, YESTERDAY);
  await rollDay(query, "u1", MORNING);
  assert.equal((await account("u1")).balance, 10);
  assert.equal((await grants("u1"))[0].props.balance_after, 10);
  await user("u2", 0, 10, YESTERDAY);
  await rollDay(query, "u2", MORNING);
  assert.equal((await account("u2")).balance, 10, "an empty balance is topped up to 10, not to 10 + yesterday");
  await db.close();
});

test("other accounts and a same-day account are untouched", async () => {
  const { db, query, user, account } = await freshDb();
  await user("u1", 4, 6, "2026-10-19");
  await user("u2", 1, 9, YESTERDAY);
  await rollDay(query, "u2", MORNING);
  assert.deepEqual(await account("u1"), { balance: 4, daily_spend: 6, day_key: "2026-10-19" });
  assert.equal((await account("u2")).balance, 10);
  await db.close();
});

test("spending after a read-side reset is the same as spending after a send-side one", async () => {
  const { db, query, sql, user, account, grants } = await freshDb();
  await user("u1", 0, 10, YESTERDAY);
  await user("u2", 10, 0, "2026-10-19");
  await rollDay(query, "u1", MORNING); // the app opened
  const sent = await allocateInterest(sql, "u1", "u2", "strong", MORNING);
  assert.equal(sent.ok, true);
  assert.deepEqual(await account("u1"), { balance: 5, daily_spend: 5, day_key: "2026-10-19" });
  assert.equal((await grants("u1")).length, 1, "the send did not grant a second time");

  // A user who never opened the app first still gets the same result on the send path.
  await user("u3", 0, 10, YESTERDAY);
  const second = await allocateInterest(sql, "u3", "u2", "strong", MORNING);
  assert.equal(second.ok, true);
  assert.deepEqual(await account("u3"), { balance: 5, daily_spend: 5, day_key: "2026-10-19" });
  assert.equal((await grants("u3")).length, 1);
  await db.close();
});

test("the daily cap of 10 still holds after the reset", async () => {
  const { db, query, sql, user, account } = await freshDb();
  await user("u1", 0, 10, YESTERDAY);
  await user("u2", 10, 0, "2026-10-19");
  await user("u3", 10, 0, "2026-10-19");
  await user("u4", 10, 0, "2026-10-19");
  await rollDay(query, "u1", MORNING);
  assert.equal((await allocateInterest(sql, "u1", "u2", "strong", MORNING)).ok, true);
  assert.equal((await allocateInterest(sql, "u1", "u3", "strong", MORNING)).ok, true);
  const third = await allocateInterest(sql, "u1", "u4", "standard", MORNING);
  assert.equal(third.ok, false);
  assert.equal(third.code, 429);
  assert.deepEqual(await account("u1"), { balance: 0, daily_spend: 10, day_key: "2026-10-19" });
  await db.close();
});

test("the places that show or record the balance apply the reset first (source guard)", () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "src/lib/intents.functions.ts"), "utf8");
  const block = (name, next) => source.slice(source.indexOf(`export const ${name} `), source.indexOf(`export const ${next} `));
  const getMe = block("getMe", "saveProfile");
  assert.ok(getMe.includes("rollDay(") && getMe.indexOf("rollDay(") < getMe.indexOf("select balance from token_accounts"), "getMe rolls the day before reading the balance");
  const choice = source.slice(source.indexOf("export const noteChoiceOpened "), source.indexOf("export const noteInterestOpened "));
  assert.ok(choice.includes("rollDay(") && choice.indexOf("rollDay(") < choice.indexOf("select balance, daily_spend from token_accounts"), "noteChoiceOpened rolls the day before reading the balance");
  const ui = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "src/routes/index.tsx"), "utf8");
  assert.ok(/await noteChoiceOpened\(/.test(ui), "the choice event is awaited before the send, so its balance is the pre-spend one");
  // Every place a send or a paid reply spends tokens refreshes the balance shown in the header.
  // FREE_RSVP: the inbox and profile Accept paths spend nothing, so only the paid reply path remains.
  assert.equal((ui.match(/await onSpent\(\)\.catch\(\(\) => undefined\);\s*onMatched\(\);/g) ?? []).length, 1, "the paid reply path refreshes the balance before opening the match");
  assert.ok(/await acceptFree\(/.test(ui), "the free accept paths exist and spend nothing (no balance refresh needed)");
});

const url = process.env.TEST_DATABASE_URL;
const hasTestDb = Boolean(url && url.toLowerCase().includes("test"));

test("concurrent resets on Postgres grant once", { skip: !hasTestDb && "TEST_DATABASE_URL (a database with 'test' in its name) is not set" }, async () => {
  const pool = new pg.Pool({ connectionString: url, max: 8 });
  const query = async (text, params = []) => (await pool.query(text, params)).rows;
  const id = `roll-${crypto.randomUUID()}`;
  try {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, 'r', 30, 'London', 'dating')`, [id]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 2, 8, $2)`, [id, YESTERDAY]);
    const results = await Promise.all(Array.from({ length: 8 }, () => rollDay(query, id, MORNING)));
    assert.equal(results.filter(Boolean).length, 1, "exactly one call rolled the day");
    const row = (await query(`select balance, daily_spend, day_key from token_accounts where user_id = $1`, [id]))[0];
    assert.deepEqual({ ...row }, { balance: 10, daily_spend: 0, day_key: "2026-10-19" });
    const events = await query(`select 1 from events where name = 'tokens_granted' and user_id = $1`, [id]);
    assert.equal(events.length, 1);
  } finally {
    await query(`delete from events where user_id = $1`, [id]);
    await query(`delete from token_accounts where user_id = $1`, [id]);
    await query(`delete from profiles where user_id = $1`, [id]);
    await pool.end();
  }
});
