#!/usr/bin/env node
/**
 * Repeatable 30-day INTENTS simulation.
 *
 * Safety: only TEST_DATABASE_URL is accepted, and its database name must contain
 * "test". This script never reads DATABASE_URL. It resets only sim-* accounts.
 *
 * Run: TEST_DATABASE_URL=postgres://.../intents_test npm run sim:monthly
 * Options: --days=30 --seed=20261107 --users=12 --start=2026-11-07 --keep-profiles
 *
 * --keep-profiles: run against a copy of production (a disposable Neon branch). Only this run's own
 * testers (sim-run-<seed>-NNN) are reset and the demo population is NOT reseeded, so the existing
 * profiles (the AI-photo sim-* / sim-g* / sample-* / demo-* rows, SIM-01) are left exactly as they are.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { runAutopilot } from "../src/lib/intents-autopilot.ts";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { discoverRows } from "../src/lib/intents-discover.ts";
import { record } from "../src/lib/intents-events.ts";
import { seedDemo } from "./seed-demo-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed/demo.config.json"), "utf8"));
const DAY = 86_400_000;

function arg(name, fallback) {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}
function intArg(name, fallback, min, max) {
  const value = Number(arg(name, fallback));
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`--${name} must be an integer from ${min} to ${max}`);
  }
  return value;
}
function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(random, values) {
  return values[Math.floor(random() * values.length)];
}
function shuffled(random, values) {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function scenario(index) {
  return ["active", "casual", "disengaging"][index % 3];
}
function makeDb(pool) {
  const query = async (sql, params = []) => (await pool.query(sql, params)).rows;
  return {
    query,
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const tx = { query: async (sql, params = []) => (await client.query(sql, params)).rows };
        const result = await fn(tx);
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
function assertTestDatabase(url) {
  if (!url) throw new Error("TEST_DATABASE_URL is required; refusing to use DATABASE_URL.");
  const parsed = new URL(url);
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (!dbName.toLowerCase().includes("test") && !process.env.SIM_FORCE) {
    throw new Error(
      `The TEST_DATABASE_URL database name ("${dbName}") must contain 'test'. ` +
      "Set SIM_FORCE=1 to override (use only against a disposable database).",
    );
  }
  if (process.env.SIM_FORCE) {
    console.warn(`[monthly-sim] WARNING: SIM_FORCE=1 — running against "${dbName}" without name check.`);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("NODE_ENV=production is not allowed for this simulation.");
  }
}
async function seedTester(db, id, index, start) {
  const gender = index % 2 === 0 ? "man" : "woman";
  await db.query(
    `insert into profiles
      (user_id, display_name, age, city, distance_km, latitude, longitude, intent,
       intent_dealbreaker, gender, show_me, photos, photo, age_min, age_max,
       max_distance_km, is_sample, created_at)
     values ($1, $2, $3, 'London', 0, 51.5072, -0.1276, $4, null, $5, 'everyone',
       '["/uploads/sample.svg"]'::jsonb, 'has', 18, 60, 100, false, $6)
     on conflict (user_id) do nothing`,
    [id, `Sim Tester ${index + 1}`, 21 + ((index * 7) % 35), pickIntent(index), gender, start.toISOString()],
  );
  await db.query(
    `insert into token_accounts (user_id, balance, daily_spend, day_key)
     values ($1, 10, 0, $2)
     on conflict (user_id) do update set balance = 10, daily_spend = 0, day_key = $2`,
    [id, start.toISOString().slice(0, 10)],
  );
}
function pickIntent(index) {
  return ["nsa", "dating", "drinks", "explore", "not_sure"][index % 5];
}
async function resetSimulation(db, pattern = "sim-%") {
  const ids = await db.query("select user_id from profiles where user_id like $1", [pattern]);
  const users = ids.map((row) => row.user_id);
  if (!users.length) return 0;
  await db.query(
    "delete from matches where user_a_id = any($1::text[]) or user_b_id = any($1::text[])", [users],
  );
  await db.query(
    "delete from interests where sender_id = any($1::text[]) or recipient_id = any($1::text[])", [users],
  );
  await db.query(
    `delete from events where user_id = any($1::text[]) or subject_id = any($1::text[])
      or props->>'sender_id' = any($1::text[]) or props->>'recipient_id' = any($1::text[])
      or props->>'user_a_id' = any($1::text[]) or props->>'user_b_id' = any($1::text[])`, [users],
  );
  await db.query("delete from token_accounts where user_id = any($1::text[])", [users]);
  await db.query("delete from profiles where user_id = any($1::text[])", [users]);
  return users.length;
}
async function main() {
  const url = process.env.TEST_DATABASE_URL;
  assertTestDatabase(url);
  const days = intArg("days", "30", 1, 90);
  const users = intArg("users", "12", 2, 100);
  const seed = intArg("seed", "20261107", 1, 2_147_483_647);
  const startText = arg("start", new Date().toISOString().slice(0, 10));
  const start = new Date(`${startText}T12:00:00.000Z`);
  if (Number.isNaN(start.getTime())) throw new Error("--start must be YYYY-MM-DD");
  const random = makeRandom(seed);
  const pool = new pg.Pool({ connectionString: url, max: 4 });
  const db = makeDb(pool);
  const totals = { viewed: 0, sent: 0, opened: 0, matched: 0, dismissed: 0, expired: 0, refunded: 0 };
  try {
    const keepProfiles = process.argv.includes("--keep-profiles");
    // On a copy of production the photo sims are sim-20261107-NNN, so this run's testers get their
    // own prefix and can never collide with (or reset) an existing profile.
    const prefix = keepProfiles ? `sim-run-${seed}` : `sim-${seed}`;
    const removed = await resetSimulation(db, keepProfiles ? `${prefix}-%` : "sim-%");
    // Seed the existing 40 fictional demo profiles; this is the app's normal seed path.
    // --keep-profiles leaves the copied production population untouched instead.
    if (!keepProfiles) await seedDemo(db.query, config);
    for (let i = 0; i < users; i++) {
      await seedTester(db, `${prefix}-${String(i + 1).padStart(3, "0")}`, i, start);
    }
    console.log(`Monthly simulation: ${days} days, ${users} synthetic testers, seed ${seed}`);
    console.log(`Test DB only. Reset ${removed} prior ${keepProfiles ? `${prefix}-*` : "sim-*"} accounts.${keepProfiles ? " Existing profiles kept; demo population not reseeded." : ""}`);

    for (let day = 0; day < days; day++) {
      const now = new Date(start.getTime() + day * DAY + 12 * 60 * 60 * 1000);
      const seqRow = (await db.query("select coalesce(max(seq), 0)::bigint as seq from events"))[0];
      const firstSeq = Number(seqRow.seq);

      // Synthetic testers browse and occasionally send through the real allocation function.
      for (let i = 0; i < users; i++) {
        const testerId = `${prefix}-${String(i + 1).padStart(3, "0")}`;
        const rows = await discoverRows(db, testerId);
        const count = Math.min(rows.length, 1 + Math.floor(random() * 4));
        const viewed = shuffled(random, rows).slice(0, count);
        for (const profile of viewed) {
          await record(db.query, "profile_viewed", {
            user_id: testerId, profile_id: profile.user_id, session_id: `sim-${seed}-day-${day}-user-${i}`,
            list: "discover", synthetic: true,
          });
          totals.viewed++;
          const behaviour = scenario(i);
          const hasDisengaged = behaviour === "disengaging" && day >= Math.floor(days * 0.55);
          const sendChance = behaviour === "active" ? 0.28 : behaviour === "casual" ? 0.12 : 0.06;
          if (!hasDisengaged && random() < sendChance) {
            const level = pick(random, ["standard", "standard", "high", "strong"]);
            const result = await allocateInterest(
              db, testerId, profile.user_id, level, now, { sessionId: `sim-${seed}-day-${day}-user-${i}`, list: "discover" },
            );
            if (result.ok) totals.sent++;
          }
        }
      }

      const botResult = await runAutopilot(db, { now });
      totals.opened += botResult.opened;
      totals.matched += botResult.matched;
      totals.dismissed += botResult.dismissed;

      const expired = await expireDue(db, now);
      totals.expired += expired.length;
      totals.refunded += expired.reduce((sum, row) => sum + row.refunded, 0);

      // Move this day's event timestamps onto the simulated clock for meaningful dashboard dates.
      await db.query(
        "update events set created_at = $1 where seq > $2",
        [now.toISOString(), firstSeq],
      );
      console.log(
        `Day ${String(day + 1).padStart(2, "0")}/${days}: viewed +${totals.viewed}, sent +${totals.sent}, bot opens +${totals.opened}, matches +${totals.matched}, expired +${totals.expired}`,
      );
    }

    // Synthetic testers have sim-* ids; explicitly mark every event touching them as synthetic.
    // Bot-side events are also marked when they relate to a simulated tester.
    await db.query(
      `update events set props = coalesce(props, '{}'::jsonb) || '{"synthetic":true}'::jsonb
       where user_id like 'sim-%' or subject_id like 'sim-%'
          or props->>'sender_id' like 'sim-%' or props->>'recipient_id' like 'sim-%'
          or props->>'user_id' like 'sim-%'
          or props->>'user_a_id' like 'sim-%' or props->>'user_b_id' like 'sim-%'`,
    );
    const summary = (await db.query(
      `select name, count(*)::int as count from events
       where props->>'synthetic' = 'true' group by name order by name`,
    ));
    console.log("\nSimulation complete.");
    console.log(JSON.stringify({ days, users, seed, scenarios: { active: Math.ceil(users / 3), casual: Math.floor(users / 3), disengaging: Math.floor(users / 3) }, totals, syntheticEventCounts: summary }, null, 2));
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  console.error("[monthly-sim] failed:", error);
  process.exitCode = 1;
});
