// The live Discover ring (owner decision 2026-11-10; docs/15 A8 revision, docs/16 approval for motion on
// Discover only): four segments sized by the score's parts, never a number; the score and order unchanged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compatibility, compatibilityParts, ringParts } from "../src/lib/intents-score.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const NOW = new Date("2026-11-10T12:00:00Z");
const viewer = {
  age: 0,
  distanceKm: 0,
  intent: "dating",
  activeAt: NOW,
  ageMin: 25,
  ageMax: 35,
  maxDistanceKm: 50,
};
const other = (o) => ({
  age: 30,
  distanceKm: 10,
  intent: "dating",
  activeAt: NOW,
  ageMin: 0,
  ageMax: 0,
  maxDistanceKm: 0,
  ...o,
});

test("the score is unchanged: compatibility is the rounded sum of its parts", () => {
  for (const o of [
    {},
    { distanceKm: 49, age: 26 },
    { intent: "nsa", activeAt: new Date("2026-11-01T00:00:00Z") },
  ]) {
    const p = compatibilityParts(viewer, other(o), NOW);
    assert.equal(
      compatibility(viewer, other(o), NOW),
      Math.min(100, Math.round(p.distance + p.age + p.intent + p.activity)),
    );
  }
});

test("ring parts are each part's share of its maximum, in tenths, between 0 and 1", () => {
  const r = ringParts(compatibilityParts(viewer, other({}), NOW));
  assert.deepEqual(r, { distance: 0.8, age: 1, intent: 1, active: 1 });
  const far = ringParts(
    compatibilityParts(
      viewer,
      other({ distanceKm: 80, age: 25, intent: "nsa", activeAt: new Date("2026-10-01T00:00:00Z") }),
      NOW,
    ),
  );
  assert.deepEqual(far, { distance: 0, age: 0, intent: 0, active: 0 });
  for (const v of Object.values(r)) assert.ok(v >= 0 && v <= 1 && Math.round(v * 10) === v * 10);
});

test("listDiscover sends the ring and the first photo, and still sorts by the same score", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  const body = fns.slice(
    fns.indexOf("export const listDiscover"),
    fns.indexOf("export const", fns.indexOf("export const listDiscover") + 10),
  );
  assert.match(body, /ring: ringParts\(parts\)/);
  assert.match(body, /photo: typeof row\.photo === "string"/);
  assert.match(body, /\.sort\(\(a, b\) => b\.sort - a\.sort \|\| newestFirst/);
  assert.match(
    body,
    /\.map\(\(\{ sort: _sort, updated_at: _updated, \.\.\.item \}\) => item\)/,
    "the score itself is not sent",
  );
});

test("the live ring shows names only: no number, no percentage, labels and aria via copy keys", () => {
  const ring = strip(read("components/screens/discover-ring.tsx"));
  const visual = strip(read("lib/ring-visual.ts"));
  assert.doesNotMatch(ring, /\{parts\[[^\]]+\]\}|\}%|toFixed\(0\)|Math\.round\(parts/);
  assert.doesNotMatch(visual, /\{parts\[[^\]]+\]\}|\}%|toFixed\(0\)|Math\.round\(parts/);
  for (const k of ["ringDistance", "ringAge", "ringIntent", "ringActive"]) {
    assert.match(visual, new RegExp(`"${k}"`));
    assert.match(read("lib/copy.ts"), new RegExp(`${k}: "`));
  }
  assert.match(ring, /"ringAria"/);
  // The text may sit on the line after the key (long strings are wrapped), so allow whitespace in between.
  assert.match(read("lib/copy.ts"), /ringAria:\s*"/);
  assert.doesNotMatch(read("lib/copy.ts").match(/ringAria:\s*"[^"]*"/)[0], /\d/);
  assert.match(ring, /useReducedMotion/);
  assert.match(ring, /--motion-duration/);
  assert.match(ring, /from "motion\/react"/);
});

test("motion in the live app is used only by the Discover ring", () => {
  const route = read("routes/index.tsx");
  assert.match(route, /<DiscoverRing[\s/>]/);
  assert.doesNotMatch(route, /motion\/react/);
});

test("live ring pills are centred on their slots whatever their share (Distance at 12 o'clock)", async () => {
  const { centredSpan } = await import("../src/lib/ring-span.ts");
  for (let slot = 0; slot < 4; slot += 1) {
    for (const share of [0.02, 0.3, 0.5, 1]) {
      const { from, to } = centredSpan(slot * 90, 82 * share);
      assert.equal((from + to) / 2, slot * 90);
    }
  }
  const top = centredSpan(0, 82 * 0.6);
  assert.equal(-top.from, top.to, "the top pill extends equally left and right of 12 o'clock");
  const src = readFileSync(
    new URL("../src/components/screens/discover-ring.tsx", import.meta.url),
    "utf8",
  );
  const visual = readFileSync(new URL("../src/lib/ring-visual.ts", import.meta.url), "utf8");
  // The centring lives in the shared ring-visual module now (also used by the static version
  // outside Discover); the ring component calls it rather than computing spans itself.
  assert.match(visual, /centredSpan\(index \* SLOT,/);
  assert.doesNotMatch(src, /START \+ i \* SLOT/);
  assert.doesNotMatch(visual, /START \+ i \* SLOT/);
});

test("the ring's four fixed pastel colours sit at top/right/bottom/left, one per position, never configurable per call", () => {
  const visual = strip(read("lib/ring-visual.ts"));
  assert.match(visual, /RING_PASTELS: \{ from: string; to: string \}\[\] = \[/);
  // Four entries, no parameter threading a colour in from a caller.
  const defs = visual.slice(
    visual.indexOf("RING_PASTELS"),
    visual.indexOf("];", visual.indexOf("RING_PASTELS")),
  );
  assert.equal((defs.match(/\{ from: "#/g) ?? []).length, 4);
});

test("getPerson computes the same ring shares as Discover for the viewed person, never a number sent raw, null when the viewer has no profile", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  const body = fns.slice(
    fns.indexOf("export const getPerson"),
    fns.indexOf("export const setMode"),
  );
  assert.match(body, /ringParts\(\s*compatibilityParts\(/);
  assert.match(body, /viewer_age_min == null/);
  assert.match(body, /ring,\s*\n\s*\},/);
});

test("StaticProfileRing (outside Discover) never imports motion, and the live route uses it only outside Discover", () => {
  const staticRing = strip(read("components/screens/profile-ring.tsx"));
  assert.doesNotMatch(staticRing, /motion\/react|framer-motion/);
  assert.match(staticRing, /data-testid="static-profile-ring"/);
  const route = read("routes/index.tsx");
  assert.match(route, /list !== "discover" && person\.ring/);
});
