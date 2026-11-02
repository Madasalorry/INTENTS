// Demo Stage C2: the demo seed (seed/demo.config.json, scripts/seed-demo-lib.mjs).
// Checks the population rules from STAGE_B_PLAN.md, then seeds a fresh in-memory
// PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { ResetRefused, buildDemoRows, configVersion, realUserImpact, resetDemo, seedDemo } from "./seed-demo-lib.mjs";
import { cleanDetails, cleanPreferences } from "../src/lib/intents-profile.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed", "demo.config.json"), "utf8"));
const rows = buildDemoRows(config);

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  return { db, query: async (text, params) => (await db.query(text, params)).rows };
}

test("population: 40 profiles, at least 10 men and 10 women, London, all within the radius", () => {
  assert.equal(config.centre, "London");
  assert.equal(rows.length, 40);
  assert.ok(rows.filter((r) => r.gender === "man").length >= 10);
  assert.ok(rows.filter((r) => r.gender === "woman").length >= 10);
  assert.ok(rows.every((r) => r.distance_km <= config.radiusKm));
  assert.equal(new Set(rows.map((r) => r.city)).size, rows.length, "no duplicate towns");
  assert.ok(rows.every((r) => /^demo-\d+$/.test(r.user_id)));
});

test("population: about 70% nsa, about half of those casual, every style, every intent", () => {
  const nsa = rows.filter((r) => r.intent === "nsa");
  const share = nsa.length / rows.length;
  assert.ok(share >= 0.65 && share <= 0.75, `nsa share ${share}`);
  const casual = nsa.filter((r) => r.copy_mode === "casual");
  assert.ok(Math.abs(casual.length - nsa.length / 2) <= 1, `casual ${casual.length} of ${nsa.length}`);
  for (const style of ["fun", "fwb", "consistent", "exploring", "chat_first", "dtf"]) {
    assert.ok(casual.some((r) => r.casual_style === style), `style ${style}`);
  }
  for (const intent of ["relationship", "dating", "drinks", "not_sure", "explore", "nsa"]) {
    assert.ok(rows.some((r) => r.intent === intent), `intent ${intent}`);
  }
  assert.ok(rows.every((r) => r.copy_mode === "standard" || r.intent === "nsa"));
});

test("population: varied ages 18–60, varied interests, every row passes the app's own checks", () => {
  const ages = rows.map((r) => r.age);
  assert.equal(Math.min(...ages), 18);
  assert.equal(Math.max(...ages), 60);
  assert.ok(new Set(rows.flatMap((r) => r.interests)).size >= 30);
  for (const r of rows) {
    const details = cleanDetails({ bio: r.bio, heightCm: null, kids: r.kids, smoking: r.smoking, drinking: r.drinking, prompts: r.prompts, gender: r.gender, interests: r.interests });
    assert.equal(details.ok, true, `${r.user_id} details: ${details.error}`);
    const prefs = cleanPreferences({ ageMin: r.age_min, ageMax: r.age_max, maxDistanceKm: r.max_distance_km, intent: r.intent, intentDealbreaker: null, showMe: r.show_me });
    assert.equal(prefs.ok, true, `${r.user_id} prefs: ${prefs.error}`);
  }
});

test("bad config is rejected before anything is written", () => {
  const one = (p) => ({ ...config, profiles: [{ ...config.profiles[0], ...p }] });
  assert.throws(() => buildDemoRows(one({ km: 101 })), /km/);
  assert.throws(() => buildDemoRows(one({ age: 17 })), /age/);
  assert.throws(() => buildDemoRows(one({ intent: "dating", style: "fun" })), /casual/);
  assert.throws(() => buildDemoRows({ ...config, profiles: [config.profiles[0], config.profiles[0]] }), /unique/);
});

test("seeding is idempotent and the database accepts every row", async () => {
  const { db, query } = await freshDb();
  await seedDemo(query, config);
  await seedDemo(query, config);
  const count = (await query(`select count(*)::int as n from profiles where user_id like 'demo-%' and is_sample`))[0].n;
  assert.equal(count, rows.length);
  const tokens = (await query(`select count(*)::int as n from token_accounts where user_id like 'demo-%' and balance = 10`))[0].n;
  assert.equal(tokens, rows.length);
  const dtf = (await query(`select count(*)::int as n from profiles where casual_style = 'dtf'`))[0].n;
  assert.ok(dtf >= 1);
  await db.close();
});

test("reset removes only demo-* rows and keeps events", async () => {
  const { db, query } = await freshDb();
  await seedDemo(query, config);
  await query(`insert into profiles (user_id, display_name, age, city, intent) values ('real-1', 'Real', 30, 'London', 'nsa')`);
  await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ('real-1', 10, 0, 'x')`);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('i1', 'real-1', 'demo-1', 'standard', 1, 'pending', now() + interval '7 days')`);
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ('i2', 'real-1', 'sample-jordan', 'standard', 1, 'pending', now() + interval '7 days')`);
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m1', 'real-1', 'demo-2', 'standard', 'standard')`);
  await query(`insert into messages (id, match_id, sender_id, body) values ('msg1', 'm1', 'demo-2', 'Hi')`);
  await query(`insert into events (id, name, user_id, props) values ('e1', 'interest_sent', 'demo-1', '{}')`);

  // A real tester has rows pointing at demo profiles, so this needs the testing-build override.
  await resetDemo(query, { force: true, demoMode: true });

  const left = (sql) => query(sql).then((r) => r[0].n);
  assert.equal(await left(`select count(*)::int as n from profiles where user_id like 'demo-%'`), 0);
  assert.equal(await left(`select count(*)::int as n from profiles where user_id in ('real-1', 'sample-jordan', 'sample-casey', 'sample-morgan', 'sample-sam')`), 5);
  assert.equal(await left(`select count(*)::int as n from token_accounts where user_id = 'real-1'`), 1);
  assert.deepEqual((await query(`select id from interests`)).map((r) => r.id), ["i2"]);
  assert.equal(await left(`select count(*)::int as n from matches`), 0);
  assert.equal(await left(`select count(*)::int as n from events where id = 'e1'`), 1, "events are append-only");
  await db.close();
});

const TODAY = new Date().toISOString().slice(0, 10);

async function withTesters() {
  const { db, query } = await freshDb();
  await seedDemo(query, config);
  for (const id of ["real-1", "real-2", "real-3", "real-4"]) {
    await query(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'nsa')`, [id]);
  }
  await query(
    `insert into token_accounts (user_id, balance, daily_spend, day_key) values
       ('real-1', 4, 9, $1), ('real-2', 12, 0, 'yesterday'), ('real-3', 3, 7, $1), ('real-4', 6, 4, $1)`,
    [TODAY],
  );
  const add = (id, sender, recipient, level, cost, status) =>
    query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ($1,$2,$3,$4,$5,$6, now() + interval '7 days')`, [id, sender, recipient, level, cost, status]);
  await add("i-a", "real-1", "demo-1", "standard", 1, "pending"); // real-1 and real-2: an interest to a demo profile
  await add("i-b", "real-1", "demo-2", "high", 3, "pending");
  await add("i-c", "real-1", "demo-3", "strong", 5, "expired");
  await add("i-d", "real-2", "demo-1", "high", 3, "pending");
  await query(`insert into passes (user_id, passed_id) values ('real-3', 'demo-4')`); // real-3: only a pass
  await add("i-e", "real-4", "sample-jordan", "standard", 1, "pending"); // real-4: nothing on a demo profile
  return { db, query };
}

const account = async (query, id) => {
  const row = (await query(`select balance, daily_spend, day_key from token_accounts where user_id = $1`, [id]))[0];
  return { balance: Number(row.balance), daily_spend: Number(row.daily_spend), day_key: row.day_key };
};

test("reset refuses while real testers have rows pointing at demo profiles, and changes nothing", async () => {
  const { db, query } = await withTesters();
  const before = await realUserImpact(query);
  assert.deepEqual(before, { interests: 4, passes: 1 });
  await assert.rejects(() => resetDemo(query), (err) => err instanceof ResetRefused && /--force-real-users/.test(err.message) && err.impact.interests === 4);
  assert.equal((await query(`select count(*)::int as n from profiles where user_id like 'demo-%'`))[0].n, rows.length);
  assert.equal((await query(`select count(*)::int as n from interests`))[0].n, 5);
  assert.deepEqual(await account(query, "real-1"), { balance: 4, daily_spend: 9, day_key: TODAY });
  assert.equal((await query(`select count(*)::int as n from events where name = 'demo_reset'`))[0].n, 0);
  await db.close();
});

test("forcing a reset needs a testing build (DEMO_MODE=true)", async () => {
  const { db, query } = await withTesters();
  await assert.rejects(() => resetDemo(query, { force: true }), (err) => err instanceof ResetRefused && /DEMO_MODE=true/.test(err.message));
  assert.equal((await query(`select count(*)::int as n from profiles where user_id like 'demo-%'`))[0].n, rows.length);
  assert.deepEqual(await account(query, "real-1"), { balance: 4, daily_spend: 9, day_key: TODAY });
  await db.close();
});

test("forced reset on a testing build gives every affected tester a fresh 10 / 0 and leaves the others alone", async () => {
  const { db, query } = await withTesters();
  const result = await resetDemo(query, { force: true, demoMode: true });
  assert.deepEqual(result.reset.map((r) => r.user_id), ["real-1", "real-2", "real-3"]);
  const fresh = { balance: 10, daily_spend: 0, day_key: TODAY };
  assert.deepEqual(await account(query, "real-1"), fresh, "had spent 9 today");
  assert.deepEqual(await account(query, "real-2"), fresh, "a stale day and a surplus above 10 are reset too");
  assert.deepEqual(await account(query, "real-3"), fresh, "affected by a pass alone");
  assert.deepEqual(await account(query, "real-4"), { balance: 6, daily_spend: 4, day_key: TODAY }, "nothing of theirs pointed at a demo profile");
  assert.deepEqual((await query(`select id from interests order by id`)).map((r) => r.id), ["i-e"], "only the sample-jordan interest is left");
  assert.equal((await query(`select count(*)::int as n from profiles where user_id in ('real-1','real-2','real-3','real-4','sample-jordan')`))[0].n, 5);

  const event = (await query(`select props, user_id from events where name = 'demo_reset'`))[0];
  assert.equal(event.user_id, null);
  assert.equal(event.props.forced, true);
  assert.equal(event.props.profiles_removed, rows.length);
  assert.deepEqual(event.props.real_user_rows_removed, { interests: 4, passes: 1 });
  assert.deepEqual(event.props.tokens_reset, [
    { user_id: "real-1", balance_before: 4, daily_spend_before: 9 },
    { user_id: "real-2", balance_before: 12, daily_spend_before: 0 },
    { user_id: "real-3", balance_before: 3, daily_spend_before: 7 },
  ]);
  assert.equal((await query(`select count(*)::int as n from events where name in ('tokens_refunded', 'tokens_granted')`))[0].n, 0, "not recorded as ordinary refunds or grants");

  // After the reset nothing points at a demo profile, so a second reset needs no override and resets no one.
  await query(`update token_accounts set balance = 2, daily_spend = 8 where user_id = 'real-1'`);
  await seedDemo(query, config);
  const again = await resetDemo(query);
  assert.deepEqual(again.reset, []);
  assert.deepEqual(await account(query, "real-1"), { balance: 2, daily_spend: 8, day_key: TODAY });
  await db.close();
});

test("reset with no real rows needs no override and resets no one's tokens", async () => {
  const { db, query } = await freshDb();
  await seedDemo(query, config);
  await query(`insert into profiles (user_id, display_name, age, city, intent) values ('real-1', 'R', 30, 'London', 'nsa')`);
  await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ('real-1', 4, 6, $1)`, [TODAY]);
  const result = await resetDemo(query);
  assert.equal(result.removed, rows.length);
  assert.deepEqual(result.impact, {});
  assert.deepEqual(result.reset, []);
  assert.deepEqual(await account(query, "real-1"), { balance: 4, daily_spend: 6, day_key: TODAY });
  const event = (await query(`select props from events where name = 'demo_reset'`))[0];
  assert.equal(event.props.forced, false);
  assert.deepEqual(event.props.tokens_reset, []);
  await db.close();
});

test("seeding leaves a demo_seeded event with a version that changes with the config", async () => {
  const { db, query } = await freshDb();
  await seedDemo(query, config);
  const event = (await query(`select props from events where name = 'demo_seeded'`))[0];
  assert.equal(event.props.profiles, rows.length);
  assert.equal(event.props.config_version, configVersion(config));
  const edited = { ...config, profiles: config.profiles.map((p, i) => (i === 0 ? { ...p, age: p.age + 1 } : p)) };
  assert.notEqual(configVersion(edited), configVersion(config));
  await db.close();
});
