// The Chat match view (owner decision 2026-11-09, docs/12, 13, 15): each person sees only their own level,
// as Low / Medium / High, and the other person's level never reaches the browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LEVEL_TIER, matchItem } from "../src/lib/intents-match-view.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("Low = Interested, Medium = Highly interested, High = Strong interest", () => {
  assert.deepEqual(LEVEL_TIER, { standard: "low", high: "medium", strong: "high" });
});

test("the match item carries your own tier and nothing about the other person's level", () => {
  for (const [level, tier] of [["standard", "low"], ["high", "medium"], ["strong", "high"]]) {
    // Even if a row somehow carried the other person's level, it does not come through.
    const item = matchItem({ id: "m1", other_id: "u2", display_name: "Sam", my_level: level, their_level: "strong", their_badge: "Strong interest" });
    assert.deepEqual(item, { id: "m1", other_id: "u2", display_name: "Sam", photo: null, my_tier: tier });
    assert.ok(Object.keys(item).every((k) => !k.startsWith("their") && !k.includes("badge")), "no other-person field");
  }
  assert.deepEqual(Object.keys(matchItem({ id: "a", other_id: "b", display_name: "c", my_level: "high" })).sort(), ["display_name", "id", "my_tier", "other_id", "photo"]);
  // The other person's photo (Chat redesign, 2026-11-10) comes through; their level never does.
  assert.equal(matchItem({ id: "a", other_id: "b", display_name: "c", photo: "/photos/x.jpg", my_level: "high" }).photo, "/photos/x.jpg");
});

test("the server does not even select the other person's level, and returns the tier view", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  const start = fns.indexOf("export const listMatches");
  const body = fns.slice(start, fns.indexOf("export const listMessages", start));
  assert.doesNotMatch(body, /their_level|level_b end as their|their_badge|badgeWord/, "no other-person level in listMatches");
  assert.match(body, /rows\.map\(matchItem\)/);
  assert.match(body, /sql<MatchRow>/);
});

test("the live Chat card shows your tier through copy keys, and has no other-person level", () => {
  const chat = strip(read("components/screens/chat.tsx"));
  assert.doesNotMatch(chat, /their_badge|my_badge/);
  assert.match(chat, /my_tier/);
  assert.match(chat, /tierLow/);
  assert.match(chat, /tierMedium/);
  assert.match(chat, /tierHigh/);
  const copy = read("lib/copy.ts");
  assert.match(copy, /tierLow: "Low"/);
  assert.match(copy, /tierMedium: "Medium"/);
  assert.match(copy, /tierHigh: "High"/);
});

test("the Inbox is unchanged: recipients still see the locked badge words", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  assert.match(fns, /badge: badgeWord\(row\.level, viewerMode\)/, "the Inbox list still uses the badge word");
  const copy = read("lib/copy.ts");
  assert.match(copy, /levelStandard: "Interested"/);
  assert.match(copy, /levelStrong: "Strong interest"/);
});
