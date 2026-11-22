// The Discovery playground ring (owner decision 2026-11-10): each segment fills its quarter of the ring in
// proportion to a hidden value, and no number is ever shown (ring labels, legend, screen-reader text).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const code = readFileSync(join(SRC, "components/playground/DiscoveryPlayground.tsx"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");
const geometry = readFileSync(join(SRC, "components/playground/ring-geometry.ts"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");
const ringAndLegend = code.slice(code.indexOf("function Ring("), code.indexOf("export const CARD_CLASS"));

test("the values are the approved ones: 92 / 60 / 35 / 78", () => {
  for (const [id, v] of [["compat", 92], ["lifestyle", 60], ["interests", 35], ["values", 78]]) {
    assert.match(geometry, new RegExp(`id: "${id}",[^}]*value: ${v}\\b`), id);
  }
});

test("each segment's arc is its value's share of a quarter", () => {
  assert.match(geometry, /const SLOT = 90;/);
  // The length is the value's share of the room in the quarter; the pill is centred on its slot (see
  // playground-ring-centred.test.mjs for the centring).
  assert.match(geometry, /\(SLOT - GAP\) \* Math\.min\(100, Math\.max\(2, values\[s\.id\]\)\)\) \/ 100/);
  assert.match(geometry, /centredSpan\(i \* SLOT, length\)/);
});

test("no number is displayed: ring labels, legend and aria label carry names only", () => {
  assert.doesNotMatch(ringAndLegend, /s\.value|value\}%|\{s\.value\}/, "the value is never rendered");
  assert.doesNotMatch(ringAndLegend, /COMPATIBILITY: |\}%|\d+%\s*</, "no percentage in rendered text");
  // Labels are the segment names in capitals (aligned with the live ring: Distance, Age, Intent, Active).
  assert.match(ringAndLegend, /s\.label\.toUpperCase\(\)/);
  assert.doesNotMatch(ringAndLegend, /"COMPATIBILITY"/);
});
