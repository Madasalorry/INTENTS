// Live Chat redesign (owner 2026-11-10): the other person's photo in the header, your own tier as a pill,
// safety actions as pills that still confirm, bubbles aligned by sender; never the other person's level.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("listMatches adds only the other person's first photo, never their level", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  const start = fns.indexOf("export const listMatches");
  const body = fns.slice(start, fns.indexOf("export const listMessages", start));
  assert.match(body, /then pb\.photos->>0 else pa\.photos->>0 end as photo/);
  assert.doesNotMatch(body, /their_level|level_b end as their|badgeWord/);
});

test("the card: photo header, tier pill via youBadgeLine, confirmed safety pills, sender-aligned bubbles", () => {
  const card = strip(read("components/screens/chat.tsx"));
  assert.match(card, /current\?\.photo &&/);
  assert.match(card, /<T k="youBadgeLine" vars=\{\{ badge: current \? t\(TIER_KEY\[current\.my_tier\]\) : "" \}\} \/>/);
  assert.match(card, /onClick=\{\(\) => setConfirmBlock\(true\)\}/);
  assert.match(card, /onClick=\{\(\) => setConfirmUnmatch\(true\)\}/);
  assert.match(card, /message\.sender_id === current\.other_id/);
  assert.match(card, /theirs \? "mr-auto bg-bg" : "ml-auto bg-accent text-accent-ink"/);
  assert.doesNotMatch(card, /their_badge|my_badge|motion\/react/);
});
