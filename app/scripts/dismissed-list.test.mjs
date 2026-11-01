// The recipient's own list of dismissed people (owner decision 2026-11-01, docs/13 Dismiss).
// Uses the real query (src/lib/intents-discover.ts) on an in-memory PGLite with every migration.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { dismissedRows, inboxRows } from "../src/lib/intents-discover.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let db;
const query = async (text, params) => (await db.query(text, params)).rows;
const sql = { query };

before(async () => {
  db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  for (const id of ["me", "sam", "kim"]) {
    await query(
      `insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo, age_min, age_max, max_distance_km)
       values ($1,$1,30,'London',5,'dating','["x"]'::jsonb,'has',20,45,50)`,
      [id],
    );
  }
});
after(async () => db.close());

async function reset() {
  for (const table of ["interests", "blocks", "reports"]) await query(`delete from ${table}`);
}
const interest = (id, sender, recipient, status) =>
  query(
    `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
     values ($1,$2,$3,'standard',1,$4, now() + interval '7 days')`,
    [id, sender, recipient, status],
  );

test("the recipient sees who they dismissed, and it is gone from the pending Inbox", async () => {
  await reset();
  await interest("i1", "sam", "me", "dismissed");
  await interest("i2", "kim", "me", "pending");
  const dismissed = await dismissedRows(sql, "me");
  assert.deepEqual(dismissed.map((r) => r.sender_id), ["sam"]);
  assert.equal(dismissed[0].display_name, "sam");
  assert.deepEqual((await inboxRows(sql, "me")).map((r) => r.sender_id), ["kim"]);
});

test("the sender never sees the dismissal: it is only listed for the recipient", async () => {
  await reset();
  await interest("i1", "sam", "me", "dismissed");
  assert.deepEqual(await dismissedRows(sql, "sam"), []);
});

test("only dismissed interests are listed; blocked or reported people drop out", async () => {
  await reset();
  await interest("i1", "sam", "me", "dismissed");
  await interest("i2", "kim", "me", "expired");
  assert.deepEqual((await dismissedRows(sql, "me")).map((r) => r.sender_id), ["sam"]);
  await query(`insert into blocks (blocker_id, blocked_id) values ('me','sam')`);
  assert.deepEqual(await dismissedRows(sql, "me"), []);
});
