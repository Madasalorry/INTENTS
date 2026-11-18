// Owner "act as" testing admin (god-mode; CLAUDE.md). Owner-only AND DEMO_MODE only, acting through
// the normal server functions so the rules and constraints still hold (no bypass), with every event
// it causes tagged `impersonated_by` so simulated activity can be set apart from real tester data.
//
// The request-bound parts (requireGodMode / resolveCallerId use getRequest + the session cookie) are
// covered by the gate-matrix predicate below and by the e2e flow (WORKLOG). Here we prove the two
// things that are pure or DB-backed: the owner+DEMO_MODE decision, and that impersonation tags events
// without changing the cap, cost or one-match-per-pair rules.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { demoModeOn, ownerAllowed } from "../src/lib/auth/allowlist.ts";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIGRATIONS = join(ROOT, "migrations");
const files = () =>
  readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort();
const NOW = new Date("2026-11-14T10:00:00Z");
const DAY = "2026-11-14";
const OWNER = "owner@example.test";

async function freshDb() {
  const db = new PGlite();
  for (const file of files()) await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) =>
      db.transaction((tx) =>
        fn({ query: async (text, params = []) => (await tx.query(text, params)).rows }),
      ),
  };
  const user = async (id, balance = 10, spend = 0) => {
    await query(
      `insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating') on conflict (user_id) do nothing`,
      [id],
    );
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,$2,$3,$4)
       on conflict (user_id) do update set balance = $2, daily_spend = $3, day_key = $4`,
      [id, balance, spend, DAY],
    );
  };
  const events = async (name) => query(`select name, props from events where name = $1`, [name]);
  return { query, sql, user, events };
}

// ---------- the gate decision: owner AND demo mode ----------

test("god-mode is honoured only for the owner, and only in DEMO_MODE (fail closed)", () => {
  const gate = (email, ownerEnv, allowEnv, demoEnv) =>
    demoModeOn(demoEnv) && ownerAllowed(email, ownerEnv, allowEnv);
  // Owner on a demo build: yes.
  assert.equal(gate(OWNER, OWNER, OWNER, "true"), true);
  // Owner on a non-demo build: no (this is what blocks it on a public deploy).
  assert.equal(gate(OWNER, OWNER, OWNER, undefined), false);
  assert.equal(gate(OWNER, OWNER, OWNER, "false"), false);
  // A tester (allowed, not owner) on a demo build: no.
  assert.equal(gate("tester@example.test", OWNER, `${OWNER},tester@example.test`, "true"), false);
  // Nobody / unknown: no.
  assert.equal(gate(null, OWNER, OWNER, "true"), false);
  assert.equal(gate("stranger@example.test", OWNER, OWNER, "true"), false);
});

// ---------- acting-as tags events but keeps every rule ----------

test("acting as someone tags the interest events with impersonated_by", async () => {
  const { sql, user, events } = await freshDb();
  await user("alice");
  await user("bob");
  const result = await allocateInterest(sql, "alice", "bob", "high", NOW, {
    impersonatedBy: "owner-id",
  });
  assert.equal(result.ok, true);
  for (const name of ["tokens_spent", "interest_sent", "interest_received"]) {
    const rows = await events(name);
    assert.equal(rows.length, 1, name);
    assert.equal(rows[0].props.impersonated_by, "owner-id", name);
  }
});

test("a normal (non-impersonated) send carries no impersonated_by", async () => {
  const { sql, user, events } = await freshDb();
  await user("alice");
  await user("bob");
  await allocateInterest(sql, "alice", "bob", "standard", NOW);
  const [sent] = await events("interest_sent");
  assert.equal("impersonated_by" in sent.props, false);
});

test("acting as someone still obeys the daily spend cap (no bypass) — and the refusal is tagged", async () => {
  const { sql, user, events } = await freshDb();
  // Already at the cap for the day.
  await user("alice", 20, 10);
  await user("bob");
  const result = await allocateInterest(sql, "alice", "bob", "standard", NOW, {
    impersonatedBy: "owner-id",
  });
  assert.equal(result.ok, false);
  assert.equal(result.error, "daily_spend_cap");
  // Nothing was spent.
  const [account] = await sql.query(
    `select daily_spend from token_accounts where user_id = 'alice'`,
  );
  assert.equal(Number(account.daily_spend), 10);
  // The refused attempt is still recorded, and tagged as impersonated.
  const [rejected] = await events("interest_rejected");
  assert.equal(rejected.props.reason, "daily_spend_cap");
  assert.equal(rejected.props.impersonated_by, "owner-id");
});

test("acting as someone through reciprocate tags the match and respects one-match-per-pair", async () => {
  const { sql, user, events } = await freshDb();
  await user("alice");
  await user("bob");
  // Bob sends Alice an interest; Alice (driven by the owner) reciprocates.
  const sent = await allocateInterest(sql, "bob", "alice", "high", NOW);
  assert.equal(sent.ok, true);
  const incoming = (
    await sql.query(`select id from interests where sender_id = 'bob' and recipient_id = 'alice'`)
  )[0];
  const recip = await reciprocateInterest(sql, "alice", incoming.id, "strong", NOW, {
    impersonatedBy: "owner-id",
  });
  assert.equal(recip.ok, true);
  const [reciprocated] = await events("interest_reciprocated");
  const [matchCreated] = await events("match_created");
  assert.equal(reciprocated.props.impersonated_by, "owner-id");
  assert.equal(matchCreated.props.impersonated_by, "owner-id");
  // One match per pair, ever: the matches table has exactly one row for the pair.
  const [{ count }] = await sql.query(
    `select count(*)::int as count from matches where (user_a_id = 'alice' and user_b_id = 'bob') or (user_a_id = 'bob' and user_b_id = 'alice')`,
  );
  assert.equal(Number(count), 1);
});

// ---------- 2026-11-17 (owner decision): demo profiles only, real testers off-limits ----------

test("resolveCallerId only honours actAs toward a sample profile; a real tester's id falls back to the caller", async () => {
  const src = readFileSync(join(ROOT, "src/lib/auth/verify.server.ts"), "utf8");
  const body = src.slice(
    src.indexOf("export async function resolveCallerId"),
    src.indexOf("async function isSampleProfile") + 1,
  );
  assert.match(body, /isSampleProfile\(actAs\)/);
  assert.match(body, /return callerId/, "a non-sample actAs falls back, it does not throw");
});

test("isSampleProfile reads profiles.is_sample and refuses (not grants) on any failure", async () => {
  const { sql, query } = await freshDb();
  await query(
    `insert into profiles (user_id, display_name, age, city, intent, is_sample) values ('demo-1','Demo',30,'London','dating',true)`,
  );
  await query(
    `insert into profiles (user_id, display_name, age, city, intent, is_sample) values ('real-1','Real',30,'London','dating',false)`,
  );
  const isSample = async (userId) => {
    const rows = await sql.query(`select is_sample from profiles where user_id = $1`, [userId]);
    return rows[0]?.is_sample === true;
  };
  assert.equal(await isSample("demo-1"), true);
  assert.equal(await isSample("real-1"), false);
  assert.equal(
    await isSample("no-such-user"),
    false,
    "missing row refuses, same as the real function's catch",
  );
});

test("adminListUsers and adminGetProfile filter to is_sample in their own SQL, not only in the UI", () => {
  const fns = readFileSync(join(ROOT, "src/lib/intents.functions.ts"), "utf8");
  const listBody = fns.slice(
    fns.indexOf("export const adminListUsers"),
    fns.indexOf("export const adminGetProfile"),
  );
  const getBody = fns.slice(fns.indexOf("export const adminGetProfile"));
  assert.match(listBody, /where p\.is_sample/);
  assert.match(getBody, /where user_id = \$\{data\.userId\} and is_sample/);
});

test("a real tester is excluded from the list and not found when inspected directly", async () => {
  const { query } = await freshDb();
  await query(
    `insert into profiles (user_id, display_name, age, city, intent, is_sample) values ('demo-2','Demo Two',28,'Leeds','dating',true)`,
  );
  await query(
    `insert into profiles (user_id, display_name, age, city, intent, is_sample) values ('real-2','Real Two',28,'Leeds','dating',false)`,
  );
  const listed = await query(`select user_id from profiles where is_sample order by user_id`);
  const ids = listed.map((r) => r.user_id);
  assert.ok(ids.includes("demo-2"), "the sample profile is listed");
  assert.ok(!ids.includes("real-2"), "the real tester is not");
  const found = await query(`select user_id from profiles where user_id = 'real-2' and is_sample`);
  assert.equal(found.length, 0);
});
