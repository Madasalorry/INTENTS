// DISC-01 (D1 hide incoming, D2 pairwise distance, D3 last active, D6 list position).
// Pure helpers plus an in-memory PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { discoverRows, inboxRows, touchLastActive } from "../src/lib/intents-discover.ts";
import { listPosition, MAX_LIST_POSITION } from "../src/lib/intents-events.ts";
import { DIST_ME_TO_P, ensureCoordinates, haversineKm, lookupPlace, normalizePlace } from "../src/lib/intents-geo.ts";
import { buildDemoRows } from "./seed-demo-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed/demo.config.json"), "utf8"));
const TODAY = new Date().toISOString().slice(0, 10);

async function freshDb() {
  const db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  const query = async (text, params) => (await db.query(text, params)).rows;
  // allocateInterest needs query + transaction; the others only query.
  const sql = {
    query,
    transaction: (fn) => db.transaction(async (tx) => fn({ query: async (t, p) => (await tx.query(t, p)).rows })),
  };
  return { db, query, sql };
}

async function addProfile(query, id, over = {}) {
  const p = {
    city: "London", distance_km: 5, intent: "dating", age: 30, age_min: 20, age_max: 45, max_distance_km: 50,
    latitude: null, longitude: null, ...over,
  };
  await query(
    `insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo, age_min, age_max, max_distance_km, latitude, longitude)
     values ($1,$1,$2,$3,$4,$5,'["x"]'::jsonb,'has',$6,$7,$8,$9,$10)`,
    [id, p.age, p.city, p.distance_km, p.intent, p.age_min, p.age_max, p.max_distance_km, p.latitude, p.longitude],
  );
  await query(
    `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,10,0,$2) on conflict (user_id) do nothing`,
    [id, TODAY],
  );
}
// The migrations seed four sample-* profiles; the tests only look at the people they add.
const ids = (rows) => rows.map((r) => r.user_id).filter((id) => !id.startsWith("sample-")).sort();

test("place lookup: names, punctuation, parts of an address, unknown and country words", () => {
  assert.equal(normalizePlace("Southend-on-Sea"), "southend on sea");
  assert.deepEqual(lookupPlace("  CROYDON "), lookupPlace("Croydon"));
  assert.deepEqual(lookupPlace("Hackney, London, UK"), lookupPlace("Hackney"));
  assert.deepEqual(lookupPlace("Brighton & Hove"), lookupPlace("Brighton and Hove"));
  assert.equal(lookupPlace("Nowhereville"), null);
  assert.equal(lookupPlace("UK"), null);
  assert.equal(lookupPlace(""), null);
  assert.equal(lookupPlace(null), null);
});

test("every demo town has coordinates, and its distance from London is close to its km", () => {
  const london = lookupPlace("London");
  const rows = buildDemoRows(config);
  assert.equal(rows.length, config.profiles.length);
  for (const row of rows) {
    assert.ok(row.latitude != null && row.longitude != null, `${row.city} has coordinates`);
    const km = haversineKm(london, { latitude: row.latitude, longitude: row.longitude });
    assert.ok(Math.abs(km - row.distance_km) <= Math.max(7, row.distance_km * 0.2), `${row.city}: ${km.toFixed(0)} km vs ${row.distance_km}`);
  }
});

test("the SQL distance matches haversineKm, and falls back to distance_km without coordinates", async () => {
  const { db, query } = await freshDb();
  const a = lookupPlace("London");
  const b = lookupPlace("Manchester");
  await addProfile(query, "me", { latitude: a.latitude, longitude: a.longitude, distance_km: 0 });
  await addProfile(query, "p", { latitude: b.latitude, longitude: b.longitude, distance_km: 123 });
  await addProfile(query, "q", { distance_km: 77 });
  const rows = await query(
    `select p.user_id, ${DIST_ME_TO_P} as d from profiles p join profiles me on me.user_id = 'me' where p.user_id <> 'me' order by p.user_id`,
  );
  assert.ok(Math.abs(Number(rows[0].d) - haversineKm(a, b)) < 0.01);
  assert.equal(Number(rows[1].d), 77);
  await db.close();
});

test("D2: two people in the same far-from-London town are close to each other", async () => {
  const { db, query, sql } = await freshDb();
  const brighton = lookupPlace("Brighton");
  // Both are 80 km from the old centre, so the old proxy would hide them from each other (max 50).
  await addProfile(query, "me", { city: "Brighton", latitude: brighton.latitude, longitude: brighton.longitude, distance_km: 80 });
  await addProfile(query, "near", { city: "Brighton", latitude: brighton.latitude, longitude: brighton.longitude, distance_km: 80 });
  const manchester = lookupPlace("Manchester");
  await addProfile(query, "far", { city: "Manchester", latitude: manchester.latitude, longitude: manchester.longitude, distance_km: 260 });
  // No coordinates: the old rule applies (each person's number is their distance from the centre).
  await addProfile(query, "legacy_far", { distance_km: 90 });
  await addProfile(query, "legacy_near", { distance_km: 10 });
  const rows = await discoverRows(sql, "me");
  // The legacy pair fails on the viewer's own proxy number (80 km against their 50 km limit).
  assert.deepEqual(ids(rows), ["near"]);
  assert.ok(Number(rows[0].dist_km) < 1);
  // A viewer without coordinates keeps the old behaviour exactly.
  await addProfile(query, "old_me", { distance_km: 10 });
  assert.deepEqual(ids(await discoverRows(sql, "old_me")), ["legacy_near"]);
  await db.close();
});

test("D1: a person with a pending interest to you is not in Discover, but is in your Inbox", async () => {
  const { db, query, sql } = await freshDb();
  for (const id of ["me", "a", "b", "c"]) await addProfile(query, id);
  assert.deepEqual(ids(await discoverRows(sql, "me")), ["a", "b", "c"]);
  assert.equal((await allocateInterest(sql, "a", "me", "standard")).ok, true);
  assert.deepEqual(ids(await discoverRows(sql, "me")), ["b", "c"]);
  assert.deepEqual((await inboxRows(sql, "me")).map((r) => r.sender_id), ["a"]);
  // Once their interest is dismissed or gone, nothing else changes for the others.
  assert.equal((await allocateInterest(sql, "me", "b", "standard")).ok, true);
  assert.deepEqual(ids(await discoverRows(sql, "me")), ["c"]);
  await db.close();
});

test("D1: sending to someone who already sent you an interest is refused, and reciprocating still works", async () => {
  const { db, query, sql } = await freshDb();
  await addProfile(query, "a");
  await addProfile(query, "b");
  assert.equal((await allocateInterest(sql, "b", "a", "standard")).ok, true);
  const refused = await allocateInterest(sql, "a", "b", "standard");
  assert.equal(refused.ok, false);
  assert.equal(refused.code, 409);
  assert.equal(refused.error, "incoming_interest_exists");
  const balance = (await query(`select balance from token_accounts where user_id = 'a'`))[0].balance;
  assert.equal(Number(balance), 10, "nothing was spent");
  assert.equal((await query(`select count(*)::int as n from interests`))[0].n, 1);
  // The intended path (reciprocate) passes allowIncoming.
  const back = await allocateInterest(sql, "a", "b", "standard", new Date(), { allowIncoming: true });
  assert.equal(back.ok, true);
  await db.close();
});

test("D3: activity uses last_active_at, falling back to updated_at; touchLastActive writes at most hourly", async () => {
  const { db, query, sql } = await freshDb();
  await addProfile(query, "me");
  await addProfile(query, "active");
  await addProfile(query, "edited");
  await query(`update profiles set updated_at = now() - interval '30 days' where user_id in ('active', 'edited')`);
  await query(`update profiles set last_active_at = now() where user_id = 'active'`);
  const rows = Object.fromEntries((await discoverRows(sql, "me")).map((r) => [r.user_id, r]));
  const age = (r) => Date.now() - new Date(r.active_at).getTime();
  assert.ok(age(rows.active) < 60_000, "recent activity counts");
  assert.ok(age(rows.edited) > 29 * 86_400_000, "no last_active_at: falls back to updated_at");

  await touchLastActive(sql, "me");
  const first = (await query(`select last_active_at, updated_at from profiles where user_id = 'me'`))[0];
  assert.ok(first.last_active_at, "set on first use");
  await query(`update profiles set last_active_at = now() - interval '10 minutes' where user_id = 'me'`);
  await touchLastActive(sql, "me");
  const within = (await query(`select (now() - last_active_at) > interval '5 minutes' as stale from profiles where user_id = 'me'`))[0];
  assert.equal(within.stale, true, "not rewritten inside the hour");
  await query(`update profiles set last_active_at = now() - interval '2 hours' where user_id = 'me'`);
  await touchLastActive(sql, "me");
  const after = (await query(`select (now() - last_active_at) < interval '1 minute' as fresh, updated_at = $1::timestamptz as same_updated from profiles where user_id = 'me'`, [first.updated_at]))[0];
  assert.equal(after.fresh, true, "rewritten after an hour");
  assert.equal(after.same_updated, true, "updated_at is not touched");
  await db.close();
});

test("D6: interest_sent records the list position; bad values record nothing", async () => {
  assert.deepEqual(listPosition({ position: 3, list: "discover" }), { position: 3, list: "discover" });
  assert.deepEqual(listPosition({ position: 1, list: "inbox" }), { position: 1, list: "inbox" });
  assert.deepEqual(listPosition({ position: 0 }), {});
  assert.deepEqual(listPosition({ position: 1.5 }), {});
  assert.deepEqual(listPosition({ position: MAX_LIST_POSITION + 1 }), {});
  assert.deepEqual(listPosition({ position: "2", list: "elsewhere" }), {});
  assert.deepEqual(listPosition({}), {});

  const { db, query, sql } = await freshDb();
  await addProfile(query, "a");
  await addProfile(query, "b");
  await addProfile(query, "c");
  await allocateInterest(sql, "a", "b", "standard", new Date(), { position: 4, list: "discover" });
  await allocateInterest(sql, "a", "c", "standard");
  const events = await query(`select props->>'profile_id' as profile, props->>'position' as position, props->>'list' as list from events where name = 'interest_sent' order by profile`);
  assert.deepEqual(events, [
    { profile: "b", position: "4", list: "discover" },
    { profile: "c", position: null, list: null },
  ]);
  await db.close();
});

test("ensureCoordinates fills known cities only, and is safe to repeat", async () => {
  const { db, query } = await freshDb();
  await addProfile(query, "known", { city: "Leeds" });
  await addProfile(query, "address", { city: "Hackney, London" });
  await addProfile(query, "unknown", { city: "Nowhereville" });
  const mine = `select user_id, latitude, longitude from profiles where user_id in ('known', 'address', 'unknown')`;
  await ensureCoordinates(query);
  const rows = Object.fromEntries((await query(mine)).map((r) => [r.user_id, r]));
  assert.ok(rows.known.latitude != null && rows.known.longitude != null);
  assert.ok(rows.address.latitude != null && rows.address.longitude != null);
  assert.equal(rows.unknown.latitude, null);
  const before = JSON.stringify(await query(mine + " order by user_id"));
  await ensureCoordinates(query);
  assert.equal(JSON.stringify(await query(mine + " order by user_id")), before, "a second run changes nothing");
  // The built-in samples keep their old distance numbers (their cities do not match them).
  const samples = await query(`select count(*)::int as n from profiles where user_id like 'sample-%' and latitude is not null`);
  assert.equal(samples[0].n, 0);
  await db.close();
});

test("migration 0019: columns are nullable, and a lone latitude is rejected", async () => {
  const { db, query } = await freshDb();
  await addProfile(query, "p");
  const row = (await query(`select latitude, longitude, last_active_at from profiles where user_id = 'p'`))[0];
  assert.deepEqual(row, { latitude: null, longitude: null, last_active_at: null });
  await assert.rejects(query(`update profiles set latitude = 51.5 where user_id = 'p'`));
  await assert.rejects(query(`update profiles set latitude = 95, longitude = 0 where user_id = 'p'`));
  await query(`update profiles set latitude = 51.5, longitude = -0.1 where user_id = 'p'`);
  await db.close();
});
