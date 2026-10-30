// Demo Stage D1: new analytics events (docs/demo/EVENTS.md).
// Pure helpers plus recordOnce on a fresh in-memory PGLite.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { changedCriteria, filteredOutCounts, listKey } from "../src/lib/intents-analytics.ts";
import { recordOnce } from "../src/lib/intents-events.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const viewer = { intent: "dating", deal: null, showMe: "women", gender: "man" };
const base = { has_photo: true, age_ok: true, distance_ok: true, intent: "dating", other_deal: null, other_show_me: "men", other_gender: "woman" };

test("filtered-out counts use the first rule that hides each person; shown people are not counted", () => {
  const candidates = [
    { ...base, user_id: "shown" },
    { ...base, user_id: "p", has_photo: false, age_ok: false },
    { ...base, user_id: "a", age_ok: false, distance_ok: false },
    { ...base, user_id: "d", distance_ok: false },
    { ...base, user_id: "i", intent: "nsa", other_deal: "nsa" },
    { ...base, user_id: "g", other_gender: "man" },
    { ...base, user_id: "o" },
  ];
  assert.deepEqual(filteredOutCounts(candidates, viewer, new Set(["shown"])), {
    photo: 1, age: 1, distance: 1, intent: 1, gender: 1, other: 1,
  });
});

test("changed criteria lists field names only, and nothing when unchanged", () => {
  const before = { ageMin: 25, ageMax: 40, maxDistanceKm: 50, intent: "dating", intentDealbreaker: null, showMe: "everyone" };
  assert.deepEqual(changedCriteria(before, { ...before }), []);
  assert.deepEqual(changedCriteria(before, { ...before, ageMax: 45, showMe: "women" }), ["ageMax", "showMe"]);
});

test("list key changes with the list and is stable for the same list", () => {
  assert.equal(listKey(["a", "b"]), listKey(["a", "b"]));
  assert.notEqual(listKey(["a", "b"]), listKey(["b", "a"]));
  assert.notEqual(listKey(["a"]), listKey(["a", "b"]));
});

test("recordOnce writes one row per key, so a refresh doesn't double-count", async () => {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  const query = async (text, params) => (await db.query(text, params)).rows;
  assert.equal(await recordOnce(query, "profile_viewed", "k1", { user_id: "u1", profile_id: "demo-1" }), true);
  assert.equal(await recordOnce(query, "profile_viewed", "k1", { user_id: "u1", profile_id: "demo-1" }), false);
  assert.equal(await recordOnce(query, "profile_viewed", "k2", { user_id: "u1", profile_id: "demo-2" }), true);
  const rows = await query(`select user_id, props from events where name = 'profile_viewed' order by props->>'dedupe_key'`);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].user_id, "u1");
  assert.equal(rows[0].props.profile_id, "demo-1");
  await db.close();
});
