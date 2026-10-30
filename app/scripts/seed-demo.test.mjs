// Demo Stage C2: the demo seed (seed/demo.config.json, scripts/seed-demo-lib.mjs).
// Checks the population rules from STAGE_B_PLAN.md, then seeds a fresh in-memory
// PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { buildDemoRows, resetDemo, seedDemo } from "./seed-demo-lib.mjs";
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

test("population: 24 profiles, at least 10 men and 10 women, London, all within the radius", () => {
  assert.equal(config.centre, "London");
  assert.equal(rows.length, 24);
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
  assert.equal(count, 24);
  const tokens = (await query(`select count(*)::int as n from token_accounts where user_id like 'demo-%' and balance = 10`))[0].n;
  assert.equal(tokens, 24);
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

  await resetDemo(query);

  const left = (sql) => query(sql).then((r) => r[0].n);
  assert.equal(await left(`select count(*)::int as n from profiles where user_id like 'demo-%'`), 0);
  assert.equal(await left(`select count(*)::int as n from profiles where user_id in ('real-1', 'sample-jordan', 'sample-casey', 'sample-morgan', 'sample-sam')`), 5);
  assert.equal(await left(`select count(*)::int as n from token_accounts where user_id = 'real-1'`), 1);
  assert.deepEqual((await query(`select id from interests`)).map((r) => r.id), ["i2"]);
  assert.equal(await left(`select count(*)::int as n from matches`), 0);
  assert.equal(await left(`select count(*)::int as n from events where id = 'e1'`), 1, "events are append-only");
  await db.close();
});
