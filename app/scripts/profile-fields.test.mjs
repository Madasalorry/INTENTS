// Demo Stage C1: gender, "show me" and interests (migration 0017).
// Unit checks for the rules in intents-profile.ts plus the database constraints on
// a fresh in-memory PGLite with every migration applied.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import {
  cleanDetails,
  cleanInterests,
  cleanPreferences,
  genderCompatible,
  showMeMatches,
} from "../src/lib/intents-profile.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

test("show me: everyone matches any gender; specific choices match only that gender", () => {
  for (const gender of ["man", "woman", "non_binary", "prefer_not", "", null]) {
    assert.equal(showMeMatches("everyone", gender), true, `everyone vs ${gender}`);
  }
  assert.equal(showMeMatches("men", "man"), true);
  assert.equal(showMeMatches("men", "woman"), false);
  assert.equal(showMeMatches("women", "woman"), true);
  assert.equal(showMeMatches("non_binary", "non_binary"), true);
  // Unset and prefer_not match only "everyone" (owner-approved, F-16).
  for (const showMe of ["men", "women", "non_binary"]) {
    assert.equal(showMeMatches(showMe, "prefer_not"), false);
    assert.equal(showMeMatches(showMe, null), false);
    assert.equal(showMeMatches(showMe, ""), false);
  }
});

test("gender filter works both ways, like age", () => {
  // A man who wants women, and a woman who wants men: both see each other.
  assert.equal(genderCompatible("women", "man", "men", "woman"), true);
  assert.equal(genderCompatible("men", "woman", "women", "man"), true);
  // He wants women, but she wants women only: neither side sees the other.
  assert.equal(genderCompatible("women", "man", "women", "woman"), false);
  assert.equal(genderCompatible("women", "woman", "women", "man"), false);
  // Existing users: no gender, "everyone" (the defaults) — nothing changes for them.
  assert.equal(genderCompatible("everyone", null, "everyone", null), true);
  // A specific choice hides someone who hasn't set a gender.
  assert.equal(genderCompatible("men", "woman", "everyone", null), false);
});

test("interests: trimmed, de-duplicated, at most 8 of 30 characters", () => {
  assert.deepEqual(cleanInterests(["  Hiking ", "hiking", "Cooking", "", "  "]), { ok: true, data: ["Hiking", "Cooking"] });
  assert.deepEqual(cleanInterests(undefined), { ok: true, data: [] });
  assert.equal(cleanInterests("Hiking").ok, false, "must be a list");
  assert.equal(cleanInterests(["x".repeat(31)]).ok, false);
  assert.equal(cleanInterests(Array.from({ length: 9 }, (_, i) => `I${i}`)).ok, false);
  assert.equal(cleanInterests(Array.from({ length: 8 }, (_, i) => `I${i}`)).ok, true);
});

test("details accept gender and interests; preferences default show me to everyone", () => {
  const base = { bio: "", heightCm: null, kids: "", smoking: "", drinking: "", prompts: [] };
  const ok = cleanDetails({ ...base, gender: "woman", interests: ["Climbing"] });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.gender, "woman");
  assert.deepEqual(ok.data.interests, ["Climbing"]);
  assert.equal(cleanDetails({ ...base, gender: "robot" }).error, "gender");
  assert.equal(cleanDetails({ ...base }).data.gender, "", "gender is optional");

  const prefs = { ageMin: 25, ageMax: 40, maxDistanceKm: 50, intent: "dating", intentDealbreaker: null };
  assert.equal(cleanPreferences(prefs).data.showMe, "everyone");
  assert.equal(cleanPreferences({ ...prefs, showMe: "men" }).data.showMe, "men");
  assert.equal(cleanPreferences({ ...prefs, showMe: "aliens" }).error, "show_me");
});

test("migration 0017: defaults keep existing users unchanged; the database rejects bad values", async () => {
  const db = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  await db.query(`insert into profiles (user_id, display_name, age, city, intent) values ('u1', 'U', 30, 'London', 'dating')`);
  const row = (await db.query(`select gender, show_me, interests from profiles where user_id = 'u1'`)).rows[0];
  assert.deepEqual(row, { gender: null, show_me: "everyone", interests: [] });

  const sample = (await db.query(`select count(*)::int as n from profiles where is_sample and show_me = 'everyone' and gender is null`)).rows[0];
  assert.equal(sample.n, 4, "the 4 sample profiles are unaffected");

  await assert.rejects(db.query(`update profiles set gender = 'robot' where user_id = 'u1'`), { code: "23514" });
  await assert.rejects(db.query(`update profiles set show_me = 'nobody' where user_id = 'u1'`), { code: "23514" });
  await assert.rejects(
    db.query(`update profiles set interests = $1::jsonb where user_id = 'u1'`, [JSON.stringify(Array.from({ length: 9 }, (_, i) => `i${i}`))]),
    { code: "23514" },
  );
  await db.query(`update profiles set gender = 'non_binary', show_me = 'women', interests = '["Films"]' where user_id = 'u1'`);
});
