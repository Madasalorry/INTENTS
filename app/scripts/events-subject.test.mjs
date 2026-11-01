// events.subject_id (migration 0018): who an event is about. Pure helpers plus an in-memory PGLite.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { RECIPIENT_SIDE_EVENTS, record, subjectOf, subjectOfRow } from "../src/lib/intents-events.ts";
import { eventsCsv } from "../src/lib/intents-dashboard.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrations = readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const apply = async (db, files) => {
  for (const file of files) await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
};
const asQuery = (db) => async (text, params) => (await db.query(text, params)).rows;

const RECIPIENT_PROPS = { recipient_id: "rec", sender_id: "snd", interest_id: "int-1", level: "standard" };

test("the recipient-side events are the six in docs/09 section C", () => {
  assert.deepEqual(
    [...RECIPIENT_SIDE_EVENTS].sort(),
    ["interest_blocked", "interest_dismissed", "interest_opened", "interest_received", "interest_reciprocated", "interest_reported"],
  );
});

test("subjectOf: recipient for recipient-side events, the user for everything else", () => {
  for (const name of RECIPIENT_SIDE_EVENTS) assert.equal(subjectOf(name, "snd", RECIPIENT_PROPS), "rec", name);
  assert.equal(subjectOf("interest_sent", "snd", { user_id: "snd", profile_id: "rec" }), "snd");
  assert.equal(subjectOf("tokens_spent", "snd", { user_id: "snd" }), "snd");
  assert.equal(subjectOf("sign_in_failed", null, {}), null);
  // A recipient-side event with no recipient_id falls back to the user.
  assert.equal(subjectOf("interest_opened", "snd", {}), "snd");
});

test("subjectOfRow: stored subject_id wins, older rows are derived, nothing is rewritten", () => {
  assert.equal(subjectOfRow({ name: "interest_opened", user_id: "snd", subject_id: "stored", props: RECIPIENT_PROPS }), "stored");
  assert.equal(subjectOfRow({ name: "interest_opened", user_id: "snd", subject_id: null, props: RECIPIENT_PROPS }), "rec");
  assert.equal(subjectOfRow({ name: "interest_sent", user_id: "snd", props: {} }), "snd");
});

test("record writes subject_id and leaves user_id as it was", async () => {
  const db = new PGlite();
  await apply(db, migrations);
  const query = asQuery(db);
  await record(query, "interest_received", RECIPIENT_PROPS);
  await record(query, "interest_opened", RECIPIENT_PROPS);
  await record(query, "interest_sent", { user_id: "snd", interest_id: "int-1", profile_id: "rec", level: "standard", cost: 1 });
  const rows = await query(`select name, user_id, subject_id from events order by name`);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(by.interest_received.user_id, "snd");
  assert.equal(by.interest_received.subject_id, "rec");
  assert.equal(by.interest_opened.user_id, "snd");
  assert.equal(by.interest_opened.subject_id, "rec");
  assert.equal(by.interest_sent.user_id, "snd");
  assert.equal(by.interest_sent.subject_id, "snd");
  await db.close();
});

test("migration 0018 adds a nullable column and does not touch existing rows", async () => {
  const db = new PGlite();
  const index = migrations.indexOf("0018_events_subject.sql");
  assert.ok(index > 0, "0018_events_subject.sql exists");
  await apply(db, migrations.slice(0, index));
  await db.query(`insert into events (id, name, user_id, props) values ('old-1', 'interest_opened', 'snd', $1::jsonb)`, [JSON.stringify(RECIPIENT_PROPS)]);
  await apply(db, migrations.slice(index));
  await apply(db, [migrations[index]]); // idempotent: running it again is harmless
  const rows = (await db.query(`select id, user_id, subject_id, props from events where id = 'old-1'`)).rows;
  assert.equal(rows[0].user_id, "snd");
  assert.equal(rows[0].subject_id, null);
  assert.equal(subjectOfRow({ name: "interest_opened", ...rows[0] }), "rec");
  await db.close();
});

test("the CSV has a subject_id column, filled for older rows too", () => {
  const csv = eventsCsv([
    { id: "old", name: "interest_opened", user_id: "snd", subject_id: null, created_at: "2026-10-31T00:00:00Z", props: RECIPIENT_PROPS },
    { id: "new", name: "interest_sent", user_id: "snd", subject_id: "snd", created_at: "2026-10-31T00:00:01Z", props: {} },
  ]).split("\n");
  assert.equal(csv[0], "id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type");
  assert.ok(csv[1].startsWith("old,2026-10-31T00:00:00Z,interest_opened,snd,rec,"));
  assert.ok(csv[2].startsWith("new,2026-10-31T00:00:01Z,interest_sent,snd,snd,"));
});
