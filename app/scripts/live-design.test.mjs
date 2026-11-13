// The live design (reverted back to the "midnight" design of 2026-11-10, after a brief
// warm-paper revert on 2026-11-13) is defined in three places: the saved JSON, styles.css, and
// the code defaults. These tests keep them in step and check the colours still pass the contrast
// rules.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DEFAULT_MODULES, MODULE_IDS } from "../src/components/screens/modules.ts";
import { LIVE_ICONS, LIVE_PALETTE_ID } from "../src/lib/live-design.ts";
import { contrastRatio } from "../src/lib/playground/color.ts";
import { PALETTES } from "../src/lib/playground/palettes.ts";
import { COLOR_TOKENS, DEFAULT_TOKENS, TOKEN_DEFS } from "../src/lib/playground/tokens.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const design = JSON.parse(read("docs/playground/designs/midnight-2026-11-10.json"));
const original = JSON.parse(read("docs/playground/designs/original-warm-paper.json"));
const css = read("src/styles.css");

/** `--name: value;` pairs inside the first block that starts with `header {`. */
function cssBlock(header) {
  const start = css.indexOf(header);
  assert.ok(start >= 0, `${header} block exists in styles.css`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("\n}", start));
  const vars = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

test("the saved design's tokens are the code defaults, one for one", () => {
  assert.deepEqual(design.theme.tokens, DEFAULT_TOKENS);
  assert.equal(design.theme.paletteId, LIVE_PALETTE_ID);
  assert.equal(design.theme.basePaletteId, LIVE_PALETTE_ID);
});

test("styles.css carries the same tokens (@theme for colours and fonts, :root for the rest)", () => {
  const theme = cssBlock("@theme");
  const root = cssBlock(":root");
  for (const def of TOKEN_DEFS) {
    const inTheme = def.group === "colour" || def.kind === "font";
    const found = (inTheme ? theme : root)[def.name];
    assert.equal(found, def.default, `${def.name} in ${inTheme ? "@theme" : ":root"}`);
  }
});

test("the saved design's layout and icons are what the live app uses", () => {
  assert.deepEqual(design.layout.modules, DEFAULT_MODULES);
  assert.deepEqual(design.icons, { setId: LIVE_ICONS.setId, overrides: LIVE_ICONS.overrides, size: LIVE_ICONS.size, strokeWidth: LIVE_ICONS.strokeWidth });
  assert.deepEqual([...DEFAULT_MODULES.map((m) => m.id)].sort(), [...MODULE_IDS].sort(), "every module once");
});

test("the live palette is in the palette list and matches the live colours", () => {
  const live = PALETTES.find((p) => p.id === LIVE_PALETTE_ID);
  assert.ok(live);
  for (const name of COLOR_TOKENS) assert.equal(live.colors[name], DEFAULT_TOKENS[name], name);
});

test("the live colours pass the contrast rules (WCAG AA)", () => {
  const c = (name) => DEFAULT_TOKENS[`--color-${name}`];
  const ratio = (a, b) => contrastRatio(c(a), c(b));
  for (const [fg, bg] of [["ink", "bg"], ["ink", "surface"], ["muted", "bg"], ["muted", "surface"], ["accent-ink", "accent"]]) {
    assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`);
  }
  assert.ok(ratio("accent", "bg") >= 3, "accent against the background is at least 3:1");
});

test("the live icons keep to the no-bid rule: calm shapes on the interest and intent badges", () => {
  const banned = /star|flame|fire|crown|trophy|medal|award|gauge|meter|bar/i;
  assert.ok(!banned.test(LIVE_ICONS.overrides.interest));
  assert.ok(!banned.test(LIVE_ICONS.overrides.intent));
});

test("the original design is kept so the change can be compared or undone", () => {
  assert.equal(original.theme.paletteId, "warm-paper");
  assert.equal(original.theme.tokens["--color-bg"], "#f4efe6");
  assert.equal(original.icons.setId, "none");
  assert.equal(original.layout.modules[0].id, "photo");
  assert.equal(original.layout.modules.length, MODULE_IDS.length);
});
