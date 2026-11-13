// Design Playground only: every ring pill is centred on its slot, whatever its length, and the
// labels share that centre. Compatibility sits exactly at 12 o'clock.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  centredSpan,
  spanMiddle,
  ringSegments,
  DEFAULT_SEGMENT_VALUES,
} from "../src/components/playground/ring-geometry.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");

test("a pill's middle is its centre angle for any length", () => {
  for (const centre of [0, 90, 180, 270]) {
    for (const length of [2, 10, 41, 82]) {
      const span = centredSpan(centre, length);
      assert.equal(spanMiddle(span), centre);
      assert.ok(Math.abs(span.to - span.from - length) < 1e-9);
    }
  }
});

test("fixed order and slots: Compatibility at 12 o'clock, Lifestyle right, Interests bottom, Values left", () => {
  const segments = ringSegments();
  assert.deepEqual(
    segments.map((s) => [s.id, s.centre]),
    [
      ["compat", 0],
      ["lifestyle", 90],
      ["interests", 180],
      ["values", 270],
    ],
  );
  const compat = segments[0];
  assert.equal(spanMiddle(compat), 0, "the middle of the top pill is exactly 12 o'clock");
  assert.ok(compat.from < 0 && compat.to > 0, "it extends left and right of 12 o'clock");
  assert.equal(-compat.from, compat.to, "equally");
});

test("changing the lengths moves no pill's middle; extreme values are kept inside the quarter", () => {
  const long = ringSegments({ compat: 100, lifestyle: 100, interests: 100, values: 100 });
  const short = ringSegments({ compat: 1, lifestyle: 1, interests: 1, values: 1 });
  for (const set of [long, short, ringSegments(DEFAULT_SEGMENT_VALUES)]) {
    for (const s of set) assert.equal(spanMiddle(s), s.centre);
  }
  for (const s of long)
    assert.ok(s.to - s.from <= 82 + 1e-9, "never longer than the room in its quarter");
});

test("the ring and the labels use it; the sliders only change length and show no values on the chart", () => {
  const src = read("components/playground/DiscoveryPlayground.tsx");
  assert.match(src, /ringSegments\(values\)/);
  assert.match(src, /startOffset="50%"/, "labels are centred on their quarter, the pill's middle");
  assert.match(src, /Slider\.Root/);
  assert.match(src, /Reset ring lengths/);
  assert.doesNotMatch(
    src,
    /\{s\.value\}%|toFixed\(0\)|Math\.round\(s\.value/,
    "no number on the chart",
  );
});
