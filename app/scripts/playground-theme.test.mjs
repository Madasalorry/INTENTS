// Theme logic for the design playground: palette contrast rules, hex/RGB/HSL edits,
// background helpers. Pure code only, so node loads the .ts files directly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { contrastRatio } from "../src/lib/playground/color.ts";
import { LIVE_PALETTE_ID } from "../src/lib/live-design.ts";
import { PALETTES } from "../src/lib/playground/palettes.ts";
import { COLOR_TOKENS, DEFAULT_TOKENS } from "../src/lib/playground/tokens.ts";

const get = (palette, name) => palette.colors[`--color-${name}`];

test("warm-paper (the original) is first, and the live palette equals the defaults", () => {
  assert.equal(PALETTES[0].id, "warm-paper");
  const live = PALETTES.find((p) => p.id === LIVE_PALETTE_ID);
  assert.ok(live, "the live palette is in the list");
  for (const name of COLOR_TOKENS) assert.equal(live.colors[name], DEFAULT_TOKENS[name]);
});

test("there are 5 to 6 palettes with unique ids and every colour token", () => {
  assert.ok(PALETTES.length >= 5 && PALETTES.length <= 6);
  assert.equal(new Set(PALETTES.map((p) => p.id)).size, PALETTES.length);
  for (const palette of PALETTES) {
    assert.deepEqual(Object.keys(palette.colors).sort(), [...COLOR_TOKENS].sort());
    for (const value of Object.values(palette.colors)) assert.match(value, /^#[0-9a-f]{6}$/);
  }
});

for (const palette of PALETTES) {
  test(`palette ${palette.id} passes the contrast rules`, () => {
    const rules = [
      ["ink", "bg", 4.5],
      ["ink", "surface", 4.5],
      ["muted", "bg", 4.5],
      ["muted", "surface", 4.5],
      ["accent-ink", "accent", 4.5],
      ["accent", "bg", 3],
    ];
    for (const [fg, bg, min] of rules) {
      const ratio = contrastRatio(get(palette, fg), get(palette, bg));
      assert.ok(ratio >= min, `${palette.id}: ${fg} on ${bg} is ${ratio?.toFixed(2)}, needs ${min}`);
    }
  });
}

import {
  BACKGROUND_PRESETS,
  contrastChecksFor,
  dataUrlBytes,
  fitWithin,
  normalizeHex,
  samePosition,
} from "../src/lib/playground/theme-logic.ts";

test("normalizeHex accepts #abc and #aabbcc and rejects the rest", () => {
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex("c0ffee"), "#c0ffee");
  assert.equal(normalizeHex(" #1c1915 "), "#1c1915");
  for (const bad of ["", "#", "#ab", "#abcd", "#abcde", "#gggggg", "rgb(1,2,3)"]) {
    assert.equal(normalizeHex(bad), null, bad);
  }
});

test("contrastChecksFor lists the rules that involve a colour", () => {
  const tokens = PALETTES[0].colors;
  const accent = contrastChecksFor("--color-accent", tokens);
  assert.equal(accent.length, 2);
  assert.ok(accent.every((check) => check.pass));
  assert.equal(contrastChecksFor("--color-line", tokens).length, 0);
  const failing = contrastChecksFor("--color-ink", { ...tokens, "--color-ink": "#f4efe6" });
  assert.ok(failing.every((check) => !check.pass));
});

test("image helpers", () => {
  assert.deepEqual(fitWithin(4000, 2000, 1000), { width: 1000, height: 500 });
  assert.deepEqual(fitWithin(300, 200, 1000), { width: 300, height: 200 });
  assert.equal(dataUrlBytes("data:image/jpeg;base64,AAAA"), 3);
  assert.equal(dataUrlBytes("data:image/jpeg;base64,AA=="), 1);
  assert.ok(samePosition("top left", "left top"));
  assert.ok(samePosition("center center", "center"));
  assert.ok(!samePosition("left top", "right top"));
});

test("background presets are small inline SVG data URLs", () => {
  assert.ok(BACKGROUND_PRESETS.length >= 3 && BACKGROUND_PRESETS.length <= 4);
  for (const preset of BACKGROUND_PRESETS) {
    assert.ok(preset.image.startsWith("data:image/svg+xml;utf8,"));
    assert.ok(preset.image.length < 5000, preset.id);
  }
});
