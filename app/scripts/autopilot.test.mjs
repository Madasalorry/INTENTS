// Autonomous demo profiles (src/lib/intents-autopilot.ts, docs/demo/AUTOPILOT.md).
// The point of these tests: an autonomous profile is held to every normal rule. It spends from a
// real allowance, is refused like anyone else, and its interests expire and refund like anyone's.
// Runs on in-memory PGLite with every migration applied; no TEST_DATABASE_URL needed.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest, expireDue, LEVEL_COST } from "../src/lib/intents-allocate.ts";
import {
  MAX_OPEN_PER_TESTER,
  answerFor,
  autopilotEnabled,
  delayFor,
  opensTo,
  parseAutopilot,
  pickLevel,
  runAutopilot,
  unit,
} from "../src/lib/intents-autopilot.ts";
import { discoverRows } from "../src/lib/intents-discover.ts";
import { accountTypeOf, isSyntheticEvent, subjectOfRow } from "../src/lib/intents-events.ts";
import { buildDemoRows, seedDemo } from "./seed-demo-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed", "demo.config.json"), "utf8"));
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * "An hour from now" for a bot run, with the accounts' allowance day moved to that moment's UTC day.
 * Accounts are seeded with the real clock's day, so a run an hour later that crosses midnight UTC
 * would roll the daily allowance over and break the balance and spend assertions. Aligning the day
 * keeps every test independent of the time of day it runs at.
 */
async function soon(query, ms = HOUR) {
  const now = new Date(Date.now() + ms);
  await query(`update token_accounts set day_key = $1`, [now.toISOString().slice(0, 10)]);
  return now;
}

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

/** A seeded demo population, every bot switched off, so each test turns on only the bots it needs. */
async function seeded() {
  const env = await freshDb();
  await seedDemo(env.query, config);
  await env.query(`update profiles set autopilot = null where user_id like 'demo-%'`);
  return env;
}

const NO_REPLY = { match: 0, dismiss: 0 };
const persona = (over = {}) => ({
  persona: "test",
  initiate: 1,
  levels: { standard: 1, high: 0, strong: 0 },
  reply: NO_REPLY,
  delayMinutes: [0, 0],
  ...over,
});
const setBot = (query, id, over) =>
  query(`update profiles set autopilot = $2::jsonb where user_id = $1`, [id, JSON.stringify(persona(over))]);

async function addTester(query, id, over = {}) {
  const t = { gender: "man", show_me: "everyone", intent: "nsa", age: 30, city: "London", deal: null, ...over };
  await query(
    `insert into profiles (user_id, display_name, age, city, distance_km, latitude, longitude, intent, intent_dealbreaker,
       gender, show_me, photos, photo, age_min, age_max, max_distance_km, is_sample)
     values ($1, $1, $2, $3, 0, 51.5072, -0.1276, $4, $5, $6, $7, '["/uploads/sample.svg"]'::jsonb, 'has', 18, 60, 100, false)`,
    [id, t.age, t.city, t.intent, t.deal, t.gender, t.show_me],
  );
  await query(
    `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD'))`,
    [id],
  );
}
const account = async (query, id) => {
  const row = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [id]))[0];
  return { balance: Number(row.balance), daily_spend: Number(row.daily_spend) };
};
const interestsFrom = (query, sender) => query(`select * from interests where sender_id = $1 order by created_at`, [sender]);

// ---------------------------------------------------------------------------------------------
// The data

test("config: every autonomous profile resolves to behaviour the app accepts, and none is a real person", () => {
  const rows = buildDemoRows(config);
  const bots = rows.filter((r) => r.autopilot);
  assert.ok(bots.length >= 8, "a useful number of autonomous profiles");
  assert.equal(bots.length, rows.length, "every demo profile is autonomous");
  for (const row of bots) {
    const parsed = parseAutopilot(row.autopilot);
    assert.ok(parsed, `${row.user_id} behaviour parses`);
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(row.autopilot)), `${row.user_id} script and app agree`);
    assert.match(row.user_id, /^demo-\d+$/);
    assert.equal(row.autopilot.persona, "balanced", `${row.user_id} is balanced`);
    assert.equal(row.autopilot.initiate, 0.8);
    assert.deepEqual(row.autopilot.reply, { match: 0.33, dismiss: 0.33 }, "a third match, a third dismiss, the rest silence");
  }
});

test("config: bad behaviour is rejected before anything is written", () => {
  const one = (over, personas = config.personas) => ({ ...config, personas, profiles: [{ ...config.profiles[0], autopilot: "keen", ...over }] });
  assert.throws(() => buildDemoRows(one({ autopilot: "nobody" })), /unknown autopilot persona/);
  assert.throws(() => buildDemoRows(one({}, { keen: { ...config.personas.keen, initiate: 2 } })), /initiate/);
  assert.throws(() => buildDemoRows(one({}, { keen: { ...config.personas.keen, reply: { match: 0.8, dismiss: 0.5 } } })), /add up/);
  assert.throws(() => buildDemoRows(one({}, { keen: { ...config.personas.keen, levels: { standard: 0, high: 0, strong: 0 } } })), /levels/);
  assert.throws(() => buildDemoRows(one({}, { keen: { ...config.personas.keen, delayMinutes: [10, 5] } })), /delayMinutes/);
  assert.equal(parseAutopilot({ persona: "x" }), null, "a malformed stored value makes that profile do nothing");
  assert.equal(parseAutopilot("not json"), null);
  assert.equal(parseAutopilot(null), null);
});

test("database: only a sample profile can carry autopilot behaviour", async () => {
  const { query } = await freshDb();
  await assert.rejects(
    query(
      `insert into profiles (user_id, display_name, age, city, intent, is_sample, autopilot) values ('real-1', 'R', 30, 'London', 'nsa', false, '{}'::jsonb)`,
    ),
    /profiles_autopilot_sample_check/,
  );
  await query(`insert into profiles (user_id, display_name, age, city, intent, is_sample, autopilot) values ('demo-x', 'D', 30, 'London', 'nsa', true, '{}'::jsonb)`);
});

test("seed: re-seeding is idempotent, stores behaviour, and clears it when a profile is made passive", async () => {
  const { query } = await freshDb();
  await seedDemo(query, config);
  await seedDemo(query, config);
  const expected = buildDemoRows(config).filter((r) => r.autopilot).length;
  assert.equal((await query(`select count(*)::int as n from profiles where autopilot is not null`))[0].n, expected);
  assert.equal((await query(`select count(*)::int as n from token_accounts where user_id like 'demo-%'`))[0].n, config.profiles.length);
  const passive = { ...config, profiles: config.profiles.map((p) => ({ ...p, autopilot: undefined })) };
  await seedDemo(query, passive);
  assert.equal((await query(`select count(*)::int as n from profiles where autopilot is not null`))[0].n, 0);
});

// ---------------------------------------------------------------------------------------------
// The decisions

test("decisions are deterministic, spread out, and respect the persona", () => {
  assert.equal(unit("a", "b"), unit("a", "b"));
  assert.notEqual(unit("a", "b"), unit("b", "a"));
  const draws = Array.from({ length: 4000 }, (_, i) => unit("demo-1", `user-${i}`, "open"));
  assert.ok(draws.every((u) => u >= 0 && u < 1));
  const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
  assert.ok(Math.abs(mean - 0.5) < 0.03, `mean ${mean}`);

  const keen = parseAutopilot(persona({ initiate: 0.8 }));
  const opened = Array.from({ length: 4000 }, (_, i) => opensTo(keen, "demo-1", `user-${i}`)).filter(Boolean).length / 4000;
  assert.ok(Math.abs(opened - 0.8) < 0.03, `opens ${opened}`);
  assert.equal(opensTo(parseAutopilot(persona({ initiate: 0 })), "demo-1", "u"), false);

  const mixed = parseAutopilot(persona({ reply: { match: 0.5, dismiss: 0.3 } }));
  const tally = { match: 0, dismiss: 0, none: 0 };
  for (let i = 0; i < 4000; i++) tally[answerFor(mixed, "demo-1", `int-${i}`)] += 1;
  assert.ok(Math.abs(tally.match / 4000 - 0.5) < 0.03 && Math.abs(tally.dismiss / 4000 - 0.3) < 0.03, JSON.stringify(tally));

  assert.equal(pickLevel({ standard: 0, high: 0, strong: 1 }, 0.4), "strong");
  assert.equal(pickLevel({ standard: 1, high: 1, strong: 0 }, 0.99), "high");
  const slow = parseAutopilot(persona({ delayMinutes: [30, 90] }));
  for (let i = 0; i < 200; i++) {
    const d = delayFor(slow, "demo-1", `u${i}`);
    assert.ok(d >= 30 && d <= 90);
  }
});

test("switch: only on a testing build, and DEMO_AUTOPILOT=off turns it off", () => {
  assert.equal(autopilotEnabled({}), false);
  assert.equal(autopilotEnabled({ DEMO_MODE: "false" }), false);
  assert.equal(autopilotEnabled({ DEMO_MODE: "true" }), true);
  assert.equal(autopilotEnabled({ DEMO_MODE: " true " }), true);
  assert.equal(autopilotEnabled({ DEMO_MODE: "true", DEMO_AUTOPILOT: "off" }), false);
  assert.equal(autopilotEnabled({ DEMO_MODE: "true", DEMO_AUTOPILOT: "OFF" }), false);
  // Owner decision 2026-11-26: DEMO_AUTOPILOT=on runs the bots without DEMO_MODE; off still wins.
  assert.equal(autopilotEnabled({ DEMO_AUTOPILOT: "on" }), true);
  assert.equal(autopilotEnabled({ DEMO_MODE: "false", DEMO_AUTOPILOT: " ON " }), true);
  assert.equal(autopilotEnabled({ DEMO_AUTOPILOT: "yes" }), false);
});

// ---------------------------------------------------------------------------------------------
// Opening interests

test("opening: a bot opens to a tester it could be shown to, at a real cost, once, and the tester sees it in the Inbox", async () => {
  const { query, sql } = await seeded();
  await addTester(query, "tester-1");
  await setBot(query, "demo-14", { levels: { standard: 0, high: 1, strong: 0 } }); // Mia: nsa, shows everyone
  const now = await soon(query);

  const first = await runAutopilot(sql, { testerId: "tester-1", now });
  assert.equal(first.opened, 1);
  const sent = await interestsFrom(query, "demo-14");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].recipient_id, "tester-1");
  assert.equal(sent[0].status, "pending");
  assert.equal(sent[0].level, "high");
  assert.equal(Number(sent[0].cost), LEVEL_COST.high, "each interest's cost equals its level's cost");
  assert.deepEqual(await account(query, "demo-14"), { balance: 7, daily_spend: 3 }, "it paid from its own allowance");
  assert.deepEqual(await account(query, "tester-1"), { balance: 10, daily_spend: 0 }, "the tester pays nothing");

  const again = await runAutopilot(sql, { testerId: "tester-1", now });
  assert.equal(again.opened, 0, "running the tick again changes nothing");
  assert.equal((await interestsFrom(query, "demo-14")).length, 1);
  assert.deepEqual(await account(query, "demo-14"), { balance: 7, daily_spend: 3 });

  const inbox = await query(`select interest_id from (select i.id as interest_id from interests i where i.recipient_id = 'tester-1' and i.status = 'pending') x`);
  assert.equal(inbox.length, 1);
});

test("opening: waits for its delay, counted from when the tester joined", async () => {
  const { query, sql } = await seeded();
  await addTester(query, "tester-1");
  await setBot(query, "demo-14", { delayMinutes: [30, 30] });
  const joined = Date.now();
  assert.equal((await runAutopilot(sql, { testerId: "tester-1", now: new Date(joined + 29 * MINUTE) })).opened, 0);
  assert.equal((await runAutopilot(sql, { testerId: "tester-1", now: new Date(joined + 31 * MINUTE) })).opened, 1);
});

test("opening: never more than the cap pending for one tester", async () => {
  const { query, sql } = await seeded();
  await addTester(query, "tester-1");
  for (const id of ["demo-2", "demo-4", "demo-6", "demo-10", "demo-12", "demo-14"]) await setBot(query, id);
  const now = await soon(query);
  await runAutopilot(sql, { testerId: "tester-1", now });
  await runAutopilot(sql, { testerId: "tester-1", now });
  const pending = (await query(`select count(*)::int as n from interests where recipient_id = 'tester-1' and status = 'pending'`))[0].n;
  assert.equal(pending, MAX_OPEN_PER_TESTER);
});

test("opening: follows the normal Discover rules (show me, deal-breaker, block, report, pass, dismissal, distance, age)", async () => {
  const { query, sql } = await seeded();
  const now = await soon(query);
  const opens = async (tester) => (await runAutopilot(sql, { testerId: tester, now })).opened;

  // Show me: demo-1 Tom is a man who shows women; demo-2 Priya shows men.
  await setBot(query, "demo-1");
  await addTester(query, "man-1", { gender: "man" });
  await addTester(query, "woman-1", { gender: "woman" });
  assert.equal(await opens("man-1"), 0, "a man who shows women does not open to a man");
  assert.equal(await opens("woman-1"), 1, "but does open to a woman");

  // Deal-breaker: a tester who wants only relationship-ish intents is not opened to by an nsa profile.
  await setBot(query, "demo-14");
  await addTester(query, "picky-1", { intent: "relationship", deal: "relationship" });
  assert.equal(await opens("picky-1"), 0);

  // Block, report, pass, dismissal.
  await addTester(query, "blocker");
  await addTester(query, "reporter");
  await addTester(query, "passer");
  await addTester(query, "dismissed");
  await query(`insert into blocks (blocker_id, blocked_id) values ('blocker', 'demo-14')`);
  await query(`insert into reports (id, reporter_id, reported_id, reason) values ('rep-1', 'reporter', 'demo-14', 'spam')`);
  await query(`insert into passes (user_id, passed_id) values ('passer', 'demo-14')`);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('dis-1', 'dismissed', 'demo-14', 'standard', 1, 'dismissed', now() + interval '7 days')`);
  for (const t of ["blocker", "reporter", "passer", "dismissed"]) assert.equal(await opens(t), 0, `${t} is not opened to`);

  // Distance and age: outside the bot's own limits.
  await query(`update profiles set max_distance_km = 5 where user_id = 'demo-14'`);
  await addTester(query, "far-1");
  assert.equal(await opens("far-1"), 0, "Harlow is more than 5 km from London");
  await query(`update profiles set max_distance_km = 100, age_max = 40 where user_id = 'demo-14'`);
  await addTester(query, "old-1", { age: 55 });
  assert.equal(await opens("old-1"), 0);
});

test("opening: never targets demo or sample profiles, and a passive profile never opens", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14");
  await setBot(query, "demo-2");
  await query(`update profiles set autopilot = null where user_id = 'demo-14'`); // passive again
  const result = await runAutopilot(sql, { now: await soon(query) });
  assert.deepEqual(result, { opened: 0, matched: 0, dismissed: 0 });
  assert.equal((await query(`select count(*)::int as n from interests where sender_id like 'demo-%'`))[0].n, 0);
});

// ---------------------------------------------------------------------------------------------
// The allowance, the cap and expiry

test("allowance: a bot cannot spend past 10 a day, resets at UTC midnight, and never writes refusals", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14", { levels: { standard: 0, high: 0, strong: 1 } }); // 5 each
  for (let i = 1; i <= 6; i++) await addTester(query, `t-${i}`);
  const now = await soon(query);
  const opened = (await runAutopilot(sql, { now })).opened;
  assert.equal(opened, 2, "two Strong interests use the whole allowance");
  assert.deepEqual(await account(query, "demo-14"), { balance: 0, daily_spend: 10 });
  assert.equal((await runAutopilot(sql, { now })).opened, 0);
  const refusals = await query(`select count(*)::int as n from events where name in ('interest_rejected', 'daily_spend_limit_reached')`);
  assert.equal(refusals[0].n, 0, "an empty allowance is skipped, not tried");

  // The next UTC day it is a fresh 10.
  const tomorrow = new Date(now.getTime() + DAY);
  assert.equal((await runAutopilot(sql, { now: tomorrow })).opened, 2);
  assert.equal((await interestsFrom(query, "demo-14")).length, 4);
});

test("allowance: when the wanted level is too dear it drops to one it can pay for", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14", { levels: { standard: 0, high: 0, strong: 1 } });
  await addTester(query, "t-1");
  await query(`update token_accounts set balance = 2, daily_spend = 8 where user_id = 'demo-14'`);
  assert.equal((await runAutopilot(sql, { testerId: "t-1", now: await soon(query) })).opened, 1);
  const sent = await interestsFrom(query, "demo-14");
  assert.equal(sent[0].level, "standard");
  assert.deepEqual(await account(query, "demo-14"), { balance: 1, daily_spend: 9 });
});

test("expiry: an unanswered bot interest expires after 7 days and the bot is refunded once; daily spend stays", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14", { levels: { standard: 0, high: 1, strong: 0 } });
  await addTester(query, "t-1");
  const now = await soon(query);
  await runAutopilot(sql, { testerId: "t-1", now });
  assert.deepEqual(await account(query, "demo-14"), { balance: 7, daily_spend: 3 });

  const later = new Date(now.getTime() + 7 * DAY + MINUTE);
  const expired = await expireDue(sql, later);
  assert.equal(expired.length, 1);
  assert.equal(expired[0].refunded, 3);
  assert.deepEqual(await account(query, "demo-14"), { balance: 10, daily_spend: 3 }, "refunded, daily spend unchanged");
  assert.deepEqual(await expireDue(sql, later), [], "a second sweep refunds nothing more");
  assert.equal((await interestsFrom(query, "demo-14"))[0].status, "expired");

  // One opening per pair, ever: it does not try again after the expiry.
  assert.equal((await runAutopilot(sql, { testerId: "t-1", now: later })).opened, 0);
});

test("a second interest to a pending recipient is still a 409 for an autonomous profile", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14");
  await addTester(query, "t-1");
  const now = await soon(query);
  await runAutopilot(sql, { testerId: "t-1", now });
  const before = await account(query, "demo-14");
  // The same moment the bot ran at: another clock would roll the allowance over.
  const again = await allocateInterest(sql, "demo-14", "t-1", "standard", now);
  assert.equal(again.ok, false);
  assert.equal(again.code, 409);
  assert.deepEqual(await account(query, "demo-14"), before, "a refused attempt spends nothing");
});

// ---------------------------------------------------------------------------------------------
// Answering

test("answer: match. The bot accepts for free (Free_RSVP), the pair is matched once, and a repeat does nothing", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-18", { initiate: 0, reply: { match: 1, dismiss: 0 }, delayMinutes: [5, 5], levels: { standard: 0, high: 1, strong: 0 } });
  await addTester(query, "t-1", { intent: "relationship" });
  const t0 = new Date();
  assert.equal((await allocateInterest(sql, "t-1", "demo-18", "standard", t0)).ok, true);

  assert.deepEqual(await runAutopilot(sql, { testerId: "t-1", now: new Date(t0.getTime() + 4 * MINUTE) }), { opened: 0, matched: 0, dismissed: 0 }, "not before its delay");
  const done = await runAutopilot(sql, { testerId: "t-1", now: new Date(t0.getTime() + 6 * MINUTE) });
  assert.equal(done.matched, 1);

  const match = await query(`select * from matches where (user_a_id = 'demo-18' and user_b_id = 't-1') or (user_a_id = 't-1' and user_b_id = 'demo-18')`);
  assert.equal(match.length, 1);
  assert.equal((await query(`select status from interests where sender_id = 't-1'`))[0].status, "matched");
  assert.deepEqual(await account(query, "demo-18"), { balance: 10, daily_spend: 0 }, "the bot paid nothing for its accept");
  assert.deepEqual(await account(query, "t-1"), { balance: 9, daily_spend: 1 }, "the tester paid only to send");
  assert.deepEqual([match[0].level_a, match[0].level_b], ["standard", "standard"], "both levels mirror the sender's");

  const repeat = await runAutopilot(sql, { testerId: "t-1", now: new Date(t0.getTime() + HOUR) });
  assert.deepEqual(repeat, { opened: 0, matched: 0, dismissed: 0 });
  assert.equal((await query(`select count(*)::int as n from matches`))[0].n, 1);
});

test("answer: dismiss. The pair is hidden both ways and a send between them is refused without saying why", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-18", { initiate: 0, reply: { match: 0, dismiss: 1 } });
  await addTester(query, "t-1", { intent: "relationship" });
  assert.equal((await allocateInterest(sql, "t-1", "demo-18", "high")).ok, true);
  const done = await runAutopilot(sql, { testerId: "t-1", now: await soon(query) });
  assert.equal(done.dismissed, 1);
  assert.equal((await query(`select status from interests where sender_id = 't-1'`))[0].status, "dismissed");
  assert.deepEqual(await account(query, "t-1"), { balance: 7, daily_spend: 3 }, "no refund on a dismissal");
  assert.equal((await discoverRows(sql, "t-1")).some((row) => row.user_id === "demo-18"), false, "hidden from the tester");
  assert.equal((await discoverRows(sql, "demo-18")).some((row) => row.user_id === "t-1"), false, "and the tester from the bot");
  const resend = await allocateInterest(sql, "t-1", "demo-18", "strong");
  assert.deepEqual([resend.ok, resend.code, resend.error], [false, 409, "pair_unavailable"]);
});

test("answer: silence. The interest stays pending until it expires, and the tester is refunded", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-9", { initiate: 0, reply: NO_REPLY }); // ghost
  await addTester(query, "t-1", { intent: "nsa" });
  const t0 = new Date();
  assert.equal((await allocateInterest(sql, "t-1", "demo-9", "strong", t0)).ok, true);
  assert.deepEqual(await runAutopilot(sql, { testerId: "t-1", now: new Date(t0.getTime() + 3 * DAY) }), { opened: 0, matched: 0, dismissed: 0 });
  assert.equal((await query(`select status from interests where sender_id = 't-1'`))[0].status, "pending");
  const swept = await expireDue(sql, new Date(t0.getTime() + 7 * DAY + MINUTE));
  assert.equal(swept.length, 1);
  assert.deepEqual(await account(query, "t-1"), { balance: 10, daily_spend: 5 }, "refunded once; daily spend unchanged");
});

test("answer: a bot with nothing left still accepts for free and writes no refusal", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-18", { initiate: 0, reply: { match: 1, dismiss: 0 } });
  await addTester(query, "t-1", { intent: "relationship" });
  await allocateInterest(sql, "t-1", "demo-18", "standard");
  await query(`update token_accounts set balance = 0, daily_spend = 10 where user_id = 'demo-18'`);
  const done = await runAutopilot(sql, { testerId: "t-1", now: await soon(query) });
  assert.equal(done.matched, 1);
  assert.equal((await query(`select status from interests where sender_id = 't-1'`))[0].status, "matched");
  assert.deepEqual(await account(query, "demo-18"), { balance: 0, daily_spend: 10 }, "nothing was spent");
  assert.equal((await query(`select count(*)::int as n from events where name = 'interest_rejected'`))[0].n, 0);
});

test("answer: only what the bot could see in its own Inbox gets an answer (blocked senders do not)", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-18", { initiate: 0, reply: { match: 1, dismiss: 0 } });
  await addTester(query, "t-1", { intent: "relationship" });
  await allocateInterest(sql, "t-1", "demo-18", "standard");
  await query(`insert into blocks (blocker_id, blocked_id) values ('demo-18', 't-1')`);
  const done = await runAutopilot(sql, { testerId: "t-1", now: await soon(query) });
  assert.deepEqual(done, { opened: 0, matched: 0, dismissed: 0 });
});

// ---------------------------------------------------------------------------------------------
// Analytics

test("analytics: nothing a bot does counts as a real tester's behaviour", async () => {
  const { query, sql } = await seeded();
  await setBot(query, "demo-14");
  await setBot(query, "demo-18", { initiate: 0, reply: { match: 1, dismiss: 0 } });
  await addTester(query, "t-1", { intent: "nsa" });
  await addTester(query, "t-2", { intent: "relationship" });
  const t0 = new Date();
  await allocateInterest(sql, "t-2", "demo-18", "standard", t0);
  await runAutopilot(sql, { now: new Date(t0.getTime() + HOUR) });

  const events = await query(`select name, user_id, subject_id, props from events order by created_at`);
  const names = new Set(events.map((e) => e.name));
  for (const need of ["tokens_spent", "interest_sent", "interest_received", "interest_reciprocated", "match_created"]) assert.ok(names.has(need), `${need} was recorded`);

  for (const e of events) {
    const actor = subjectOfRow(e);
    const involvesBot = /^demo-/.test(String(e.user_id ?? "")) || /^demo-/.test(String(actor ?? "")) || /^demo-/.test(String(e.props?.sender_id ?? "")) || /^demo-/.test(String(e.props?.user_b_id ?? ""));
    if (!involvesBot || e.name === "interest_sent" && /^t-/.test(String(e.user_id))) continue;
    // Either it is test data, or the person it is about is the fictional profile, never a real tester.
    assert.ok(isSyntheticEvent(e) || accountTypeOf(actor) === "demo", `${e.name} (${e.user_id} / ${actor}) would count as a real tester's`);
  }
  const received = events.find((e) => e.name === "interest_received" && e.subject_id === "t-1");
  assert.ok(received, "the tester was sent an interest");
  assert.equal(isSyntheticEvent(received), true, "what a tester receives from a bot is set apart as test data");
  const tester = events.filter((e) => e.user_id === "t-2");
  assert.ok(tester.some((e) => e.name === "interest_sent" && !isSyntheticEvent(e)), "the tester's own action is still a real event");
});
