// "Recent intent allocations" on You (docs/15 A10, docs/12; owner decision 2026-11-09): your own tokens
// per UTC day for the last 7 days, 0 to 10. Runs on in-memory PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";
import { fillDays, recentAllocations, recentDates } from "../src/lib/intents-recent-allocations.ts";
import { seedDemo } from "./seed-demo-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed", "demo.config.json"), "utf8"));
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

async function seeded() {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  await seedDemo(query, config);
  await query(`update profiles set autopilot = null`);
  return { db, query, sql };
}

test("the last 7 UTC days, oldest first, ending today, across a month boundary", () => {
  assert.deepEqual(recentDates(new Date("2026-11-03T00:30:00Z")), [
    "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03",
  ]);
  // Just before UTC midnight it is still the same day.
  assert.equal(recentDates(new Date("2026-11-03T23:59:59Z")).at(-1), "2026-11-03");
});

test("days with nothing are 0, and only the 7 days in the window appear", () => {
  const now = new Date("2026-11-09T12:00:00Z");
  const days = fillDays([{ day: "2026-11-09", tokens: 4 }, { day: "2026-11-05", tokens: 10 }, { day: "2026-11-01", tokens: 3 }], now);
  assert.equal(days.length, 7);
  assert.deepEqual(days.map((d) => d.tokens), [0, 0, 10, 0, 0, 0, 4]);
});

test("counts every spend you made (sends and interest back), never anyone else's, and a refund does not lower it", async () => {
  const { db, query, sql } = await seeded();
  const now = new Date();
  assert.equal((await allocateInterest(sql, "demo-1", "demo-2", "standard", now)).ok, true); // 1
  assert.equal((await allocateInterest(sql, "demo-1", "demo-3", "high", now)).ok, true); // 3
  // Someone else's spending, including to demo-1, is not demo-1's.
  const incoming = await allocateInterest(sql, "demo-4", "demo-1", "strong", now);
  assert.equal(incoming.ok, true);
  assert.equal((await allocateInterest(sql, "demo-5", "demo-6", "strong", now)).ok, true);
  // demo-1 answers with interest back (High = 3): a spend too.
  assert.equal((await reciprocateInterest(sql, "demo-1", incoming.interest_id, "high", now)).ok, true);

  let days = await recentAllocations(query, "demo-1", now);
  assert.equal(days.at(-1).tokens, 7, "1 + 3 + 3 today");
  assert.deepEqual(days.slice(0, 6).map((d) => d.tokens), [0, 0, 0, 0, 0, 0]);
  assert.equal((await recentAllocations(query, "demo-4", now)).at(-1).tokens, 5);

  // An interest sent 3 days ago lands on that day; one sent 8 days ago is outside the window.
  // (demo-9, because demo-1 has already used 7 of today's 10.)
  const old = await allocateInterest(sql, "demo-9", "demo-7", "strong", now);
  const older = await allocateInterest(sql, "demo-9", "demo-8", "standard", now);
  const today = await allocateInterest(sql, "demo-9", "demo-10", "high", now);
  assert.ok(old.ok && older.ok && today.ok);
  await query(`update interests set created_at = now() - interval '3 days' where id = $1`, [old.interest_id]);
  await query(`update interests set created_at = now() - interval '8 days' where id = $1`, [older.interest_id]);
  days = await recentAllocations(query, "demo-9", now);
  assert.deepEqual(days.map((d) => d.tokens), [0, 0, 0, 5, 0, 0, 3], "the 8-day-old one is not shown");

  // Expiry refunds the cost, but what you allocated that day stays (daily_spend is unchanged too).
  await query(`update interests set expires_at = now() - interval '1 minute' where id = $1`, [old.interest_id]);
  await expireDue(sql, new Date());
  assert.equal((await query(`select status from interests where id = $1`, [old.interest_id]))[0].status, "expired");
  assert.equal((await recentAllocations(query, "demo-9", now))[3].tokens, 5);

  for (const d of days) assert.ok(d.tokens >= 0 && d.tokens <= 10, "0 to the daily limit");
  await db.close();
});

test("the server only ever reads the signed-in person's own rows", () => {
  const fns = strip(read("src/lib/intents.functions.ts"));
  const start = fns.indexOf("export const getRecentAllocations");
  const body = fns.slice(start, fns.indexOf("export const", start + 10));
  assert.match(body, /\.middleware\(\[authMiddleware\]\)/);
  assert.match(body, /recentAllocations\(sql\.query\.bind\(sql\), context\.userId\)/);
  assert.doesNotMatch(body, /data\b/, "takes no user id from the request");
  assert.match(read("src/lib/intents-recent-allocations.ts"), /where sender_id = \$1/);
});

test("wording follows docs/12 and docs/15 A10, and the graph is only on You", () => {
  const copy = read("src/lib/copy.ts");
  assert.match(copy, /recentAllocTitle: "Recent intent allocations"/);
  assert.match(copy, /recentAllocSub: "Last 7 days\. Only you see this\."/);
  const graph = strip(read("src/components/screens/recent-allocations.tsx"));
  for (const banned of [/spent/i, /total/i, /progress/i, /meter/i, /<Progress|Slider/]) assert.doesNotMatch(graph, banned);
  for (const key of ["recentAllocTitle", "recentAllocSub", "recentAllocAria"]) {
    assert.doesNotMatch(copy.match(new RegExp(`${key}: "[^"]*"`))[0], /spent/i);
  }
  assert.match(read("src/components/screens/you.tsx"), /<RecentAllocations/);
  for (const other of ["inbox.tsx", "chat.tsx", "profile.tsx", "shell.tsx"]) {
    assert.doesNotMatch(read(`src/components/screens/${other}`), /RecentAllocations|recentAlloc/, `${other} has no graph`);
  }
});
