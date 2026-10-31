// Theme logic for the design playground: palette contrast rules, hex/RGB/HSL edits,
// background helpers. Pure code only, so node loads the .ts files directly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { contrastRatio } from "../src/lib/playground/color.ts";
import { PALETTES } from "../src/lib/playground/palettes.ts";
import { COLOR_TOKENS, DEFAULT_TOKENS } from "../src/lib/playground/tokens.ts";

const get = (palette, name) => palette.colors[`--color-${name}`];

test("warm-paper is first and equals the live defaults", () => {
  assert.equal(PALETTES[0].id, "warm-paper");
  for (const name of COLOR_TOKENS) assert.equal(PALETTES[0].colors[name], DEFAULT_TOKENS[name]);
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
