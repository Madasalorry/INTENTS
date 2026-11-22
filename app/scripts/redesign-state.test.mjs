// Playground redesign state: old saves and exports still load, and the live Discover viewer
// opens every photo. Guards two defects found when reviewing the zen-noether branch.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");

test("a save or export from before the redesign state existed still loads, with defaults", () => {
  // zod 4 rejects a missing object key unless the object itself has a default (found 2026-11-20).
  const types = read("src/lib/playground/types.ts");
  assert.match(types, /redesign: redesignSchema\.default\(/);
  assert.match(types, /redesign: redesignSchema\.parse\(\{\}\)/);
});

test("the live Inbox ring is tinted by level with one solid colour: no arc, no meter, no cost", () => {
  // Owner decision 2026-11-22. An earlier branch drew a partial arc, which could read as a meter.
  const inbox = read("src/components/screens/inbox.tsx");
  assert.doesNotMatch(inbox, /ringArc|<svg|strokeDasharray/);
  assert.match(inbox, /borderColor: LEVEL_RING\[item\.level\]/);
  assert.doesNotMatch(read("src/lib/intents.functions.ts"), /^\s*cost: row\.cost/m);
});

test("the Discover ring's viewer opens every photo of the person, not only the first", () => {
  const route = read("src/routes/index.tsx");
  assert.match(route, /onPhotos=\{\(photos\) => setGalleryOf\(\{ id: person\.user_id, photos \}\)\}/);
  assert.match(route, /photos=\{discoverPhotos\}/);
  assert.match(route, /onIndexChange=\{setDiscoverGallery\}/);
});
